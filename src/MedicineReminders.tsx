
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  BellRing, Check, Clock, Edit2, History, Loader2,
  Plus, Trash2, X, Pill, CalendarDays, AlertCircle
} from 'lucide-react'
import { supabase } from './lib/supabase'
import './MedicineReminders.css'

type Reminder = {
  id: string
  user_id: string
  medicine_name: string
  dosage: string | null
  instructions: string | null
  reminder_time: string
  frequency: 'DAILY' | 'WEEKLY'
  reminder_days: number[] | null
  is_active: boolean
  created_at: string
}

type Log = {
  id: string
  reminder_id: string
  scheduled_for: string
  completed_at: string
  status: 'COMPLETED' | 'SKIPPED'
}

type Props = { userId: string }

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const dateKey = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const showTime = (value: string) => {
  const [h, m] = value.slice(0, 5).split(':').map(Number)
  const d = new Date()
  d.setHours(h, m, 0, 0)
  return d.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })
}

export default function MedicineReminders({ userId }: Props) {
  const [items, setItems] = useState<Reminder[]>([])
  const [logs, setLogs] = useState<Log[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [editing, setEditing] = useState<Reminder | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)

  const [permission, setPermission] =
    useState<NotificationPermission>(
      typeof window !== 'undefined' &&
      'Notification' in window
        ? Notification.permission
        : 'denied'
    )

  const [form, setForm] = useState({
    medicine_name: '',
    dosage: '',
    instructions: '',
    reminder_time: '08:00',
    frequency: 'DAILY' as 'DAILY' | 'WEEKLY',
    reminder_days: [0, 1, 2, 3, 4, 5, 6],
  })

  const today = dateKey()

  const load = useCallback(async () => {
    setLoading(true)
    setError('')

    const [r, l] = await Promise.all([
      supabase
        .from('ydhya_medicine_reminders')
        .select('*')
        .eq('user_id', userId)
        .order('reminder_time'),

      supabase
        .from('ydhya_medicine_reminder_logs')
        .select('*')
        .eq('user_id', userId)
        .order('completed_at', { ascending: false })
        .limit(100),
    ])

    if (r.error) {
      setError(r.error.message)
    } else {
      setItems((r.data || []) as Reminder[])
    }

    if (l.error) {
      setError(value => value || l.error!.message)
    } else {
      setLogs((l.data || []) as Log[])
    }

    setLoading(false)
  }, [userId])

  useEffect(() => {
    void load()
  }, [load])

  const due = useMemo(
    () =>
      items.filter(
        r =>
          r.is_active &&
          (r.frequency === 'DAILY' ||
            (r.reminder_days || []).includes(
              new Date().getDay()
            ))
      ),
    [items]
  )

  const todayLogs = logs.filter(
    l => l.scheduled_for === today
  )

  const reset = () => {
    setForm({
      medicine_name: '',
      dosage: '',
      instructions: '',
      reminder_time: '08:00',
      frequency: 'DAILY',
      reminder_days: [0, 1, 2, 3, 4, 5, 6],
    })

    setEditing(null)
    setFormOpen(false)
  }

  const edit = (r: Reminder) => {
    setEditing(r)

    setForm({
      medicine_name: r.medicine_name,
      dosage: r.dosage || '',
      instructions: r.instructions || '',
      reminder_time: r.reminder_time.slice(0, 5),
      frequency: r.frequency,
      reminder_days: r.reminder_days || [],
    })

    setFormOpen(true)
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!form.medicine_name.trim()) {
      setError('Enter a medicine name.')
      return
    }

    if (
      form.frequency === 'WEEKLY' &&
      !form.reminder_days.length
    ) {
      setError('Choose at least one weekday.')
      return
    }

    setSaving(true)
    setError('')

    const payload = {
      user_id: userId,
      medicine_name: form.medicine_name.trim(),
      dosage: form.dosage.trim() || null,
      instructions: form.instructions.trim() || null,
      reminder_time: form.reminder_time,
      frequency: form.frequency,
      reminder_days:
        form.frequency === 'WEEKLY'
          ? form.reminder_days
          : null,
    }

    const result = editing
      ? await supabase
          .from('ydhya_medicine_reminders')
          .update(payload)
          .eq('id', editing.id)
          .eq('user_id', userId)
      : await supabase
          .from('ydhya_medicine_reminders')
          .insert(payload)

    if (result.error) {
      setError(result.error.message)
    } else {
      reset()
      setMessage(
        editing ? 'Reminder updated.' : 'Reminder added.'
      )
      await load()
    }

    setSaving(false)
  }

  const logStatus = async (
    r: Reminder,
    status: 'COMPLETED' | 'SKIPPED'
  ) => {
    if (
      logs.some(
        l =>
          l.reminder_id === r.id &&
          l.scheduled_for === today
      )
    ) return

    const { error: insertError } = await supabase
      .from('ydhya_medicine_reminder_logs')
      .insert({
        reminder_id: r.id,
        user_id: userId,
        scheduled_for: today,
        status,
      })

    if (insertError) {
      setError(
        insertError.code === '23505'
          ? 'Already recorded today.'
          : insertError.message
      )
    } else {
      setMessage(
        status === 'COMPLETED'
          ? 'Marked completed.'
          : 'Marked skipped.'
      )
      await load()
    }
  }

  const notify = async () => {
    if (!('Notification' in window)) {
      setError('Notifications are not supported by this browser.')
      return
    }

    const p = await Notification.requestPermission()
    setPermission(p)

    if (p === 'granted') {
      setMessage('Notifications enabled while this page is open.')
    } else {
      setError('Notification permission was not granted.')
    }
  }

  useEffect(() => {
    if (permission !== 'granted') return

    const check = () => {
      const d = new Date()
      const time =
        `${String(d.getHours()).padStart(2, '0')}:` +
        `${String(d.getMinutes()).padStart(2, '0')}`

      const day = d.getDay()

      due.forEach(r => {
        if (
          r.reminder_time.slice(0, 5) !== time ||
          (r.frequency === 'WEEKLY' &&
            !(r.reminder_days || []).includes(day)) ||
          logs.some(
            l =>
              l.reminder_id === r.id &&
              l.scheduled_for === dateKey()
          )
        ) return

        const key = `ydhya-${r.id}-${dateKey()}`

        if (sessionStorage.getItem(key)) return

        new Notification(
          `YDHYA reminder: ${r.medicine_name}`,
          {
            body:
              [r.dosage, r.instructions]
                .filter(Boolean)
                .join(' • ') ||
              'Please review your prescribed schedule.',
            tag: key,
          }
        )

        sessionStorage.setItem(key, 'sent')
      })
    }

    check()

    const id = window.setInterval(check, 30000)

    return () => window.clearInterval(id)
  }, [permission, due, logs])

  return (
    <main className="med-reminders">
      <header className="med-hero">
        <div className="med-hero-icon">
          <Pill size={27} />
        </div>

        <div>
          <span className="med-eyebrow">PERSONAL CARE</span>
          <h1>Medicine Reminders</h1>
          <p>
            Organize your schedule and record daily check-ins.
          </p>
        </div>

        <button
          className="med-notify-btn"
          onClick={notify}
        >
          <BellRing size={17} />
          {permission === 'granted'
            ? 'Notifications enabled'
            : 'Enable notifications'}
        </button>
      </header>

      {error && (
        <div className="med-alert error">
          <AlertCircle size={17} />
          {error}
          <button onClick={() => setError('')}>
            <X size={16} />
          </button>
        </div>
      )}

      {message && (
        <div className="med-alert success">
          <Check size={17} />
          {message}
          <button onClick={() => setMessage('')}>
            <X size={16} />
          </button>
        </div>
      )}

      <section className="med-stats">
        <div>
          <span>Active reminders</span>
          <strong>
            {items.filter(x => x.is_active).length}
          </strong>
        </div>

        <div>
          <span>Scheduled today</span>
          <strong>{due.length}</strong>
        </div>

        <div>
          <span>Completed today</span>
          <strong>
            {todayLogs.filter(
              x => x.status === 'COMPLETED'
            ).length}
          </strong>
        </div>
      </section>

      <div className="med-section-head">
        <div>
          <h2>Today's schedule</h2>
          <p>
            {new Date().toLocaleDateString('en-IN', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            })}
          </p>
        </div>

        <button
          className="med-primary-btn"
          onClick={() => {
            setEditing(null)
            setFormOpen(true)
          }}
        >
          <Plus size={17} /> Add medicine
        </button>
      </div>

      {formOpen && (
        <form className="med-form" onSubmit={save}>
          <div className="med-form-head">
            <h2>
              {editing
                ? 'Edit reminder'
                : 'Add medicine reminder'}
            </h2>
            <button type="button" onClick={reset}>
              <X />
            </button>
          </div>

          <label>
            Medicine name
            <input
              required
              maxLength={120}
              value={form.medicine_name}
              onChange={e =>
                setForm({
                  ...form,
                  medicine_name: e.target.value,
                })
              }
              placeholder="Medicine name"
            />
          </label>

          <div className="med-form-grid">
            <label>
              Dosage instructions
              <input
                value={form.dosage}
                maxLength={120}
                onChange={e =>
                  setForm({
                    ...form,
                    dosage: e.target.value,
                  })
                }
                placeholder="As prescribed"
              />
            </label>

            <label>
              Reminder time
              <input
                type="time"
                required
                value={form.reminder_time}
                onChange={e =>
                  setForm({
                    ...form,
                    reminder_time: e.target.value,
                  })
                }
              />
            </label>
          </div>

          <label>
            Additional notes
            <textarea
              value={form.instructions}
              maxLength={500}
              onChange={e =>
                setForm({
                  ...form,
                  instructions: e.target.value,
                })
              }
              placeholder="Optional clinician instructions"
            />
          </label>

          <label>
            Frequency
            <select
              value={form.frequency}
              onChange={e =>
                setForm({
                  ...form,
                  frequency: e.target.value as
                    | 'DAILY'
                    | 'WEEKLY',
                })
              }
            >
              <option value="DAILY">Every day</option>
              <option value="WEEKLY">Selected weekdays</option>
            </select>
          </label>

          {form.frequency === 'WEEKLY' && (
            <div className="med-days">
              <span>Repeat on</span>

              {DAYS.map((day, index) => (
                <button
                  type="button"
                  key={day}
                  className={
                    form.reminder_days.includes(index)
                      ? 'selected'
                      : ''
                  }
                  onClick={() =>
                    setForm({
                      ...form,
                      reminder_days:
                        form.reminder_days.includes(index)
                          ? form.reminder_days.filter(
                              x => x !== index
                            )
                          : [...form.reminder_days, index],
                    })
                  }
                >
                  {day}
                </button>
              ))}
            </div>
          )}

          <div className="med-form-actions">
            <button
              type="button"
              className="med-secondary-btn"
              onClick={reset}
            >
              Cancel
            </button>

            <button
              className="med-primary-btn"
              disabled={saving}
            >
              {saving ? (
                <Loader2 className="med-spin" />
              ) : (
                <Check />
              )}
              Save reminder
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="med-loading">
          <Loader2 className="med-spin" />
          Loading reminders…
        </div>
      ) : due.length === 0 ? (
        <div className="med-empty">
          <CalendarDays size={30} />
          <h3>No reminders scheduled today</h3>
          <p>
            Add a medicine to create a schedule. Follow
            the dosage and timing given by your clinician.
          </p>
        </div>
      ) : (
        <div className="med-list">
          {due.map(r => {
            const log = todayLogs.find(
              l => l.reminder_id === r.id
            )

            return (
              <article className="med-card" key={r.id}>
                <div className="med-card-icon">
                  <Pill />
                </div>

                <div className="med-card-main">
                  <h3>{r.medicine_name}</h3>
                  <p>
                    {r.dosage || 'Dosage not specified'} ·
                    <Clock size={13} />{' '}
                    {showTime(r.reminder_time)}
                  </p>

                  {r.instructions && (
                    <small>{r.instructions}</small>
                  )}

                  <span
                    className={`med-status ${
                      log
                        ? log.status.toLowerCase()
                        : 'pending'
                    }`}
                  >
                    {log
                      ? log.status === 'COMPLETED'
                        ? 'Completed'
                        : 'Skipped'
                      : 'Pending'}
                  </span>
                </div>

                <div className="med-card-actions">
                  {!log && (
                    <>
                      <button
                        title="Mark completed"
                        onClick={() =>
                          logStatus(r, 'COMPLETED')
                        }
                      >
                        <Check size={17} />
                      </button>

                      <button
                        onClick={() =>
                          logStatus(r, 'SKIPPED')
                        }
                      >
                        Skip
                      </button>
                    </>
                  )}

                  <button
                    title="Edit"
                    onClick={() => edit(r)}
                  >
                    <Edit2 size={16} />
                  </button>

                  <button
                    onClick={async () => {
                      const { error: e } = await supabase
                        .from('ydhya_medicine_reminders')
                        .update({ is_active: !r.is_active })
                        .eq('id', r.id)
                        .eq('user_id', userId)

                      if (e) setError(e.message)
                      else await load()
                    }}
                  >
                    {r.is_active ? 'Pause' : 'Resume'}
                  </button>

                  <button
                    title="Delete"
                    onClick={async () => {
                      if (
                        !window.confirm(
                          `Delete ${r.medicine_name} and its history?`
                        )
                      ) return

                      const { error: e } = await supabase
                        .from('ydhya_medicine_reminders')
                        .delete()
                        .eq('id', r.id)
                        .eq('user_id', userId)

                      if (e) setError(e.message)
                      else await load()
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <section className="med-history">
        <button
          className="med-history-toggle"
          onClick={() => setHistoryOpen(!historyOpen)}
        >
          <span>
            <History size={18} /> Reminder history
          </span>
          <span>{historyOpen ? 'Hide' : 'Show'}</span>
        </button>

        {historyOpen &&
          (logs.length === 0 ? (
            <p className="med-history-empty">
              No reminder activity recorded yet.
            </p>
          ) : (
            <div className="med-history-list">
              {logs.map(l => (
                <div key={l.id}>
                  <span>
                    <strong>
                      {items.find(
                        r => r.id === l.reminder_id
                      )?.medicine_name || 'Medicine reminder'}
                    </strong>
                    <small>
                      {l.scheduled_for} ·{' '}
                      {new Date(
                        l.completed_at
                      ).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </small>
                  </span>

                  <span
                    className={`med-status ${l.status.toLowerCase()}`}
                  >
                    {l.status === 'COMPLETED'
                      ? 'Completed'
                      : 'Skipped'}
                  </span>
                </div>
              ))}
            </div>
          ))}
      </section>

      <p className="med-disclaimer">
        Reminders are organizational prompts, not medical
        advice. Follow your clinician's prescription.
        Browser notifications work only while this page is open.
      </p>
    </main>
  )
}
