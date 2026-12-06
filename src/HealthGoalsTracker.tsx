
import { useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase'
import './HealthGoalsTracker.css'

type WellnessEntry = {
  entry_date: string
  water_ml: number | null
  sleep_hours: number | null
  activity_minutes: number | null
  water_goal_ml: number | null
  sleep_goal_hours: number | null
  activity_goal_minutes: number | null
}

type Goals = {
  water: number
  sleep: number
  activity: number
}

const DEFAULT_GOALS: Goals = {
  water: 2000,
  sleep: 8,
  activity: 30
}

export default function HealthGoalsTracker() {
  const [entries, setEntries] = useState<WellnessEntry[]>([])
  const [goals, setGoals] = useState<Goals>(DEFAULT_GOALS)
  const [draft, setDraft] = useState<Goals>(DEFAULT_GOALS)
  const [editing, setEditing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true

    async function loadData() {
      setLoading(true)
      setError('')

      const { data: authData, error: authError } =
        await supabase.auth.getUser()

      if (authError || !authData.user) {
        if (active) {
          setError('Please sign in to manage your health goals.')
          setLoading(false)
        }
        return
      }

      const fromDate = new Date()
      fromDate.setDate(fromDate.getDate() - 6)
      const from = fromDate.toISOString().slice(0, 10)

      const { data, error: queryError } = await supabase
        .from('ydhya_wellness_entries')
        .select(
          'entry_date, water_ml, sleep_hours, activity_minutes, water_goal_ml, sleep_goal_hours, activity_goal_minutes'
        )
        .eq('user_id', authData.user.id)
        .gte('entry_date', from)
        .order('entry_date', { ascending: true })

      if (!active) return

      if (queryError) {
        setError(queryError.message)
      } else {
        const rows = data || []
        setEntries(rows)

        const latest = rows[rows.length - 1]

        if (latest) {
          const savedGoals = {
            water: latest.water_goal_ml || DEFAULT_GOALS.water,
            sleep: latest.sleep_goal_hours || DEFAULT_GOALS.sleep,
            activity:
              latest.activity_goal_minutes || DEFAULT_GOALS.activity
          }

          setGoals(savedGoals)
          setDraft(savedGoals)
        }
      }

      setLoading(false)
    }

    loadData()

    return () => {
      active = false
    }
  }, [])

  const today = new Date().toISOString().slice(0, 10)
  const todayEntry = entries.find(entry => entry.entry_date === today)

  const progress = useMemo(() => {
    const calculate = (value: number, goal: number) =>
      goal > 0 ? Math.min(100, Math.round((value / goal) * 100)) : 0

    return {
      water: calculate(todayEntry?.water_ml || 0, goals.water),
      sleep: calculate(todayEntry?.sleep_hours || 0, goals.sleep),
      activity: calculate(
        todayEntry?.activity_minutes || 0,
        goals.activity
      )
    }
  }, [todayEntry, goals])

  const weeklyProgress = useMemo(() => {
    if (entries.length === 0) return 0

    let completed = 0
    let possible = 0

    entries.forEach(entry => {
      const waterGoal = entry.water_goal_ml || goals.water
      const sleepGoal = entry.sleep_goal_hours || goals.sleep
      const activityGoal =
        entry.activity_goal_minutes || goals.activity

      if (entry.water_ml != null) {
        possible++
        if (entry.water_ml >= waterGoal) completed++
      }

      if (entry.sleep_hours != null) {
        possible++
        if (entry.sleep_hours >= sleepGoal) completed++
      }

      if (entry.activity_minutes != null) {
        possible++
        if (entry.activity_minutes >= activityGoal) completed++
      }
    })

    return possible ? Math.round((completed / possible) * 100) : 0
  }, [entries, goals])

  async function saveGoals() {
    setMessage('')
    setError('')

    if (
      draft.water <= 0 ||
      draft.sleep <= 0 ||
      draft.activity <= 0
    ) {
      setError('Please enter goals greater than zero.')
      return
    }

    setSaving(true)

    const { data: authData, error: authError } =
      await supabase.auth.getUser()

    if (authError || !authData.user) {
      setError('Your session could not be verified. Please sign in again.')
      setSaving(false)
      return
    }

    const payload = {
      user_id: authData.user.id,
      entry_date: today,
      water_goal_ml: draft.water,
      sleep_goal_hours: draft.sleep,
      activity_goal_minutes: draft.activity
    }

    const { data: existing, error: lookupError } = await supabase
      .from('ydhya_wellness_entries')
      .select('entry_date')
      .eq('user_id', authData.user.id)
      .eq('entry_date', today)
      .maybeSingle()

    if (lookupError) {
      setError(lookupError.message)
      setSaving(false)
      return
    }

    const result = existing
      ? await supabase
          .from('ydhya_wellness_entries')
          .update({
            water_goal_ml: draft.water,
            sleep_goal_hours: draft.sleep,
            activity_goal_minutes: draft.activity
          })
          .eq('user_id', authData.user.id)
          .eq('entry_date', today)
      : await supabase
          .from('ydhya_wellness_entries')
          .insert(payload)

    if (result.error) {
      setError(result.error.message)
    } else {
      setGoals({ ...draft })
      setMessage('Your health goals have been saved.')
      setEditing(false)

      const { data } = await supabase
        .from('ydhya_wellness_entries')
        .select(
          'entry_date, water_ml, sleep_hours, activity_minutes, water_goal_ml, sleep_goal_hours, activity_goal_minutes'
        )
        .eq('user_id', authData.user.id)
        .gte(
          'entry_date',
          (() => {
            const date = new Date()
            date.setDate(date.getDate() - 6)
            return date.toISOString().slice(0, 10)
          })()
        )
        .order('entry_date', { ascending: true })

      if (data) setEntries(data)
    }

    setSaving(false)
  }

  if (loading) {
    return <div className="hgt-loading">Loading your health goals...</div>
  }

  if (error && entries.length === 0) {
    return <div className="hgt-error">{error}</div>
  }

  const goalCards = [
    {
      key: 'water' as const,
      title: 'Water intake',
      value: todayEntry?.water_ml || 0,
      goal: goals.water,
      unit: 'ml',
      progress: progress.water
    },
    {
      key: 'sleep' as const,
      title: 'Sleep',
      value: todayEntry?.sleep_hours || 0,
      goal: goals.sleep,
      unit: 'hours',
      progress: progress.sleep
    },
    {
      key: 'activity' as const,
      title: 'Physical activity',
      value: todayEntry?.activity_minutes || 0,
      goal: goals.activity,
      unit: 'minutes',
      progress: progress.activity
    }
  ]

  return (
    <main className="hgt-dashboard">
      <header className="hgt-header">
        <div>
          <span className="hgt-eyebrow">YDHYA WELLNESS</span>
          <h1>Health Goals</h1>
          <p>Build healthy habits through consistent progress.</p>
        </div>

        <button
          className="hgt-edit-btn"
          onClick={() => {
            setDraft({ ...goals })
            setEditing(!editing)
            setMessage('')
            setError('')
          }}
        >
          {editing ? 'Cancel' : 'Edit goals'}
        </button>
      </header>

      {error && <p className="hgt-error">{error}</p>}
      {message && <p className="hgt-success">{message}</p>}

      <section className="hgt-weekly">
        <div>
          <span>Weekly goal completion</span>
          <strong>{weeklyProgress}%</strong>
        </div>
        <div className="hgt-progress-track">
          <div
            className="hgt-progress-fill"
            style={{ width: `${weeklyProgress}%` }}
          />
        </div>
        <small>
          Based on wellness values recorded during the last 7 days.
        </small>
      </section>

      {editing && (
        <section className="hgt-editor">
          <h2>Update your daily goals</h2>

          <label>
            Water intake goal (ml)
            <input
              type="number"
              min="1"
              value={draft.water}
              onChange={event =>
                setDraft({
                  ...draft,
                  water: Number(event.target.value)
                })
              }
            />
          </label>

          <label>
            Sleep goal (hours)
            <input
              type="number"
              min="0.5"
              step="0.5"
              value={draft.sleep}
              onChange={event =>
                setDraft({
                  ...draft,
                  sleep: Number(event.target.value)
                })
              }
            />
          </label>

          <label>
            Activity goal (minutes)
            <input
              type="number"
              min="1"
              value={draft.activity}
              onChange={event =>
                setDraft({
                  ...draft,
                  activity: Number(event.target.value)
                })
              }
            />
          </label>

          <button
            className="hgt-save-btn"
            onClick={saveGoals}
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save goals'}
          </button>
        </section>
      )}

      <section className="hgt-goal-grid">
        {goalCards.map(card => (
          <article className="hgt-goal-card" key={card.key}>
            <div className="hgt-card-heading">
              <h2>{card.title}</h2>
              <span>{card.progress}%</span>
            </div>

            <div className="hgt-progress-track">
              <div
                className="hgt-progress-fill"
                style={{ width: `${card.progress}%` }}
              />
            </div>

            <p>
              <strong>{card.value}</strong> / {card.goal} {card.unit}
            </p>

            <small>
              {card.progress >= 100
                ? 'Daily goal reached'
                : 'Keep logging your progress'}
            </small>
          </article>
        ))}
      </section>

      <section className="hgt-history">
        <h2>Last 7 days</h2>

        {entries.length === 0 ? (
          <p className="hgt-empty">
            No wellness entries yet. Add your daily activity in the
            Health & Wellness Tracker to see your progress here.
          </p>
        ) : (
          <div className="hgt-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Water</th>
                  <th>Sleep</th>
                  <th>Activity</th>
                </tr>
              </thead>
              <tbody>
                {entries.map(entry => (
                  <tr key={entry.entry_date}>
                    <td>{entry.entry_date}</td>
                    <td>{entry.water_ml ?? '—'} ml</td>
                    <td>{entry.sleep_hours ?? '—'} hrs</td>
                    <td>{entry.activity_minutes ?? '—'} min</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="hgt-disclaimer">
        Goals are personal tracking targets, not medical prescriptions.
        Choose targets appropriate for your age and health with guidance
        from a qualified healthcare professional.
      </p>
    </main>
  )
}
