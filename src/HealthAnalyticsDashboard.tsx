
import { useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase'
import './HealthAnalyticsDashboard.css'

type WellnessEntry = {
  entry_date: string
  water_ml: number | null
  sleep_hours: number | null
  activity_minutes: number | null
}

type ReminderLog = {
  status: string
  scheduled_for: string
}

type AnalyticsEvent = {
  id: string
  appointment_date: string
  status: string
}

type RecordItem = {
  id: string
}

type Period = '7' | '30'

export default function HealthAnalyticsDashboard() {
  const [period, setPeriod] = useState<Period>('7')
  const [wellness, setWellness] = useState<WellnessEntry[]>([])
  const [logs, setLogs] = useState<ReminderLog[]>([])
  const [appointments, setAppointments] = useState<AnalyticsEvent[]>([])
  const [records, setRecords] = useState<RecordItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadAnalytics() {
      setLoading(true)
      setError('')

      const { data: authData, error: authError } =
        await supabase.auth.getUser()

      if (authError || !authData.user) {
        if (active) {
          setError('Please sign in to view your health analytics.')
          setLoading(false)
        }
        return
      }

      const userId = authData.user.id
      const fromDate = new Date()
      fromDate.setDate(fromDate.getDate() - 29)
      const from = fromDate.toISOString().slice(0, 10)

      const results = await Promise.all([
        supabase
          .from('ydhya_wellness_entries')
          .select('entry_date, water_ml, sleep_hours, activity_minutes')
          .eq('user_id', userId)
          .gte('entry_date', from)
          .order('entry_date', { ascending: true }),

        supabase
          .from('ydhya_medicine_reminder_logs')
          .select('status, scheduled_for')
          .eq('user_id', userId)
          .gte('scheduled_for', from),

        supabase
          .from('appointments')
          .select('id, appointment_date, status')
          .eq('patient_id', userId),

        supabase
          .from('health_records')
          .select('id')
          .eq('user_id', userId)
      ])

      if (!active) return

      const failed = results.find(result => result.error)

      if (failed?.error) {
        setError(failed.error.message)
      } else {
        setWellness(results[0].data || [])
        setLogs(results[1].data || [])
        setAppointments(results[2].data || [])
        setRecords(results[3].data || [])
      }

      setLoading(false)
    }

    loadAnalytics()

    return () => {
      active = false
    }
  }, [])

  const visibleWellness = useMemo(() => {
    const days = Number(period)
    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() - (days - 1))
    const date = cutoff.toISOString().slice(0, 10)

    return wellness.filter(entry => entry.entry_date >= date)
  }, [wellness, period])

  const totals = useMemo(() => {
    const count = visibleWellness.length || 1

    const water = visibleWellness.reduce(
      (sum, entry) => sum + (entry.water_ml || 0), 0
    )

    const sleep = visibleWellness.reduce(
      (sum, entry) => sum + (entry.sleep_hours || 0), 0
    )

    const activity = visibleWellness.reduce(
      (sum, entry) => sum + (entry.activity_minutes || 0), 0
    )

    return {
      averageWater: Math.round(water / count),
      averageSleep: Number((sleep / count).toFixed(1)),
      totalActivity: activity
    }
  }, [visibleWellness])

  const medicine = useMemo(() => {
    const completed = logs.filter(
      log => log.status?.toLowerCase() === 'completed'
    ).length

    const skipped = logs.filter(
      log => log.status?.toLowerCase() === 'skipped'
    ).length

    return { completed, skipped, total: logs.length }
  }, [logs])

  const upcomingAppointments = appointments.filter(
    appointment =>
      new Date(appointment.appointment_date) >= new Date() &&
      !['cancelled', 'rejected'].includes(
        appointment.status?.toLowerCase()
      )
  ).length

  const completedAppointments = appointments.filter(
    appointment =>
      appointment.status?.toLowerCase() === 'completed'
  ).length

  if (loading) {
    return <div className="ha-loading">Loading health analytics...</div>
  }

  if (error) {
    return <div className="ha-error">{error}</div>
  }

  return (
    <main className="ha-dashboard">
      <header className="ha-header">
        <div>
          <span className="ha-eyebrow">YDHYA HEALTHCARE</span>
          <h1>Health Analytics</h1>
          <p>Your health activity and progress at a glance.</p>
        </div>

        <select
          value={period}
          onChange={event => setPeriod(event.target.value as Period)}
          aria-label="Analytics date range"
        >
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
        </select>
      </header>

      <section className="ha-grid">
        <article className="ha-card">
          <span>Average water intake</span>
          <strong>{totals.averageWater.toLocaleString()} ml</strong>
          <small>Per recorded day</small>
        </article>

        <article className="ha-card">
          <span>Average sleep</span>
          <strong>{totals.averageSleep} hrs</strong>
          <small>Per recorded day</small>
        </article>

        <article className="ha-card">
          <span>Total activity</span>
          <strong>{totals.totalActivity} min</strong>
          <small>Recorded minutes</small>
        </article>

        <article className="ha-card">
          <span>Medical records</span>
          <strong>{records.length}</strong>
          <small>Uploaded records</small>
        </article>
      </section>

      <section className="ha-section">
        <h2>Wellness trends</h2>
        {visibleWellness.length === 0 ? (
          <p className="ha-empty">
            No wellness entries found for this period. Start logging your
            daily wellness activity to see trends here.
          </p>
        ) : (
          <div className="ha-table-wrap">
            <table className="ha-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Water (ml)</th>
                  <th>Sleep (hrs)</th>
                  <th>Activity (min)</th>
                </tr>
              </thead>
              <tbody>
                {visibleWellness.map(entry => (
                  <tr key={entry.entry_date}>
                    <td>{entry.entry_date}</td>
                    <td>{entry.water_ml ?? 0}</td>
                    <td>{entry.sleep_hours ?? 0}</td>
                    <td>{entry.activity_minutes ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="ha-section">
        <h2>Medicine adherence</h2>
        <div className="ha-summary-row">
          <div className="ha-summary-item">
            <strong>{medicine.completed}</strong>
            <span>Completed</span>
          </div>
          <div className="ha-summary-item">
            <strong>{medicine.skipped}</strong>
            <span>Skipped</span>
          </div>
          <div className="ha-summary-item">
            <strong>{medicine.total}</strong>
            <span>Total logged</span>
          </div>
        </div>
        <p className="ha-note">
          These figures reflect reminder logs available in your account.
          They do not verify whether medication was actually taken.
        </p>
      </section>

      <section className="ha-section">
        <h2>Appointments</h2>
        <div className="ha-summary-row">
          <div className="ha-summary-item">
            <strong>{upcomingAppointments}</strong>
            <span>Upcoming</span>
          </div>
          <div className="ha-summary-item">
            <strong>{completedAppointments}</strong>
            <span>Completed</span>
          </div>
        </div>
      </section>

      <p className="ha-disclaimer">
        Health analytics are summaries of information recorded in YDHYA.
        They are not a medical diagnosis or a substitute for professional
        medical advice.
      </p>
    </main>
  )
}
