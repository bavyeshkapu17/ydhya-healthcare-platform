
import { useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase'
import {
  Activity, CalendarDays, FileText, Pill, Search,
  Clock, LoaderCircle, HeartPulse
} from 'lucide-react'
import './FamilyHealthTimeline.css'

type FamilyMember = {
  id: string
  full_name: string
  relationship: string
}

type TimelineEvent = {
  id: string
  title: string
  description: string
  date: string
  category: string
  member: string
}

const eventTypes = [
  'All',
  'Medical Records',
  'Appointments',
  'Consultations',
  'Medicine',
  'Wellness',
]

export default function FamilyHealthTimeline() {
  const [members, setMembers] = useState<FamilyMember[]>([])
  const [selectedMember, setSelectedMember] = useState('all')
  const [events, setEvents] = useState<TimelineEvent[]>([])
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    loadTimeline()
  }, [])

  async function loadTimeline() {
    setLoading(true)
    setError('')

    try {
      const { data: auth, error: authError } =
        await supabase.auth.getUser()

      if (authError || !auth.user) {
        throw new Error('Please sign in to view your health timeline.')
      }

      const userId = auth.user.id

      const [memberResult, recordResult, appointmentResult,
        consultationResult, reminderResult, logResult, wellnessResult] =
        await Promise.all([
          supabase.from('ydhya_family_members')
            .select('id, full_name, relationship')
            .eq('owner_user_id', userId),

          supabase.from('ydhya_family_medical_records')
            .select('id, title, category, description, record_date, created_at, family_member_id')
            .eq('owner_user_id', userId),

          supabase.from('appointments')
            .select('id, appointment_date, start_time, reason, status')
            .eq('patient_id', userId),

          supabase.from('consultations')
            .select('id, status, consultation_mode, started_at, completed_at, created_at')
            .eq('patient_id', userId),

          supabase.from('ydhya_medicine_reminders')
            .select('id, medicine_name, dosage, reminder_time, frequency, is_active')
            .eq('user_id', userId),

          supabase.from('ydhya_medicine_reminder_logs')
            .select('id, reminder_id, scheduled_for, completed_at, status')
            .eq('user_id', userId),

          supabase.from('ydhya_wellness_entries')
            .select('id, entry_date, water_ml, sleep_hours, activity_minutes, notes')
            .eq('user_id', userId),
        ])

      const results = [
        memberResult, recordResult, appointmentResult,
        consultationResult, reminderResult, logResult, wellnessResult
      ]

      const failed = results.find(result => result.error)
      if (failed?.error) throw failed.error

      const family = memberResult.data || []
      setMembers(family)

      const familyNames = new Map(
        family.map(member => [member.id, member.full_name])
      )

      const timeline: TimelineEvent[] = []

      for (const record of recordResult.data || []) {
        timeline.push({
          id: `record-${record.id}`,
          title: record.title,
          description: `${record.category}${record.description ? ` · ${record.description}` : ''}`,
          date: record.record_date || record.created_at,
          category: 'Medical Records',
          member: familyNames.get(record.family_member_id) || 'Family member',
        })
      }

      for (const appointment of appointmentResult.data || []) {
        timeline.push({
          id: `appointment-${appointment.id}`,
          title: 'Doctor Appointment',
          description: `${appointment.reason || 'General consultation'} · ${appointment.status}`,
          date: appointment.appointment_date,
          category: 'Appointments',
          member: 'Account holder',
        })
      }

      for (const consultation of consultationResult.data || []) {
        timeline.push({
          id: `consultation-${consultation.id}`,
          title: 'Doctor Consultation',
          description: `${consultation.consultation_mode} · ${consultation.status}`,
          date: consultation.completed_at || consultation.started_at || consultation.created_at || '',
          category: 'Consultations',
          member: 'Account holder',
        })
      }

      const reminderNames = new Map(
        (reminderResult.data || []).map(reminder => [
          reminder.id,
          reminder.medicine_name,
        ])
      )

      for (const log of logResult.data || []) {
        timeline.push({
          id: `medicine-${log.id}`,
          title: reminderNames.get(log.reminder_id) || 'Medicine reminder',
          description: `Reminder status: ${log.status}`,
          date: log.completed_at || log.scheduled_for,
          category: 'Medicine',
          member: 'Account holder',
        })
      }

      for (const reminder of reminderResult.data || []) {
        timeline.push({
          id: `reminder-${reminder.id}`,
          title: reminder.medicine_name,
          description: `${reminder.dosage || 'Dosage not specified'} · ${reminder.frequency} · ${reminder.is_active ? 'Active' : 'Paused'}`,
          date: reminder.reminder_time ? new Date().toISOString().slice(0, 10) : '',
          category: 'Medicine',
          member: 'Account holder',
        })
      }

      for (const wellness of wellnessResult.data || []) {
        timeline.push({
          id: `wellness-${wellness.id}`,
          title: 'Wellness Activity',
          description: `Water: ${wellness.water_ml} ml · Sleep: ${wellness.sleep_hours} hours · Activity: ${wellness.activity_minutes} minutes${wellness.notes ? ` · ${wellness.notes}` : ''}`,
          date: wellness.entry_date,
          category: 'Wellness',
          member: 'Account holder',
        })
      }

      setEvents(timeline.sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      ))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load timeline.')
    } finally {
      setLoading(false)
    }
  }

  const filteredEvents = useMemo(() => {
    return events.filter(event => {
      const matchesMember =
        selectedMember === 'all' ||
        event.member === 'Account holder' ||
        members.find(member => member.id === selectedMember)?.full_name === event.member

      const matchesType = filter === 'All' || event.category === filter

      const query = search.toLowerCase()
      const matchesSearch =
        `${event.title} ${event.description} ${event.member}`
          .toLowerCase().includes(query)

      const eventDate = event.date.slice(0, 10)
      const matchesFrom = !fromDate || eventDate >= fromDate
      const matchesTo = !toDate || eventDate <= toDate

      return matchesMember && matchesType && matchesSearch &&
        matchesFrom && matchesTo
    })
  }, [events, selectedMember, filter, search, fromDate, toDate, members])

  const iconFor = (category: string) => {
    switch (category) {
      case 'Medical Records': return <FileText size={19} />
      case 'Appointments': return <CalendarDays size={19} />
      case 'Consultations': return <HeartPulse size={19} />
      case 'Medicine': return <Pill size={19} />
      default: return <Activity size={19} />
    }
  }

  return (
    <main className="fht-page">
      <header className="fht-header">
        <div>
          <span className="fht-eyebrow">YDHYA CARE</span>
          <h1>Family Health Timeline</h1>
          <p>Your family's health history, organized in one place.</p>
        </div>
        <div className="fht-total">
          <strong>{filteredEvents.length}</strong>
          <span>Health events</span>
        </div>
      </header>

      {error && <div className="fht-error">{error}</div>}

      <section className="fht-filters">
        <div className="fht-search">
          <Search size={18} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search health history..."
          />
        </div>

        <select
          value={selectedMember}
          onChange={e => setSelectedMember(e.target.value)}
        >
          <option value="all">All family and account events</option>
          {members.map(member => (
            <option key={member.id} value={member.id}>
              {member.full_name}
            </option>
          ))}
        </select>

        <select value={filter} onChange={e => setFilter(e.target.value)}>
          {eventTypes.map(type => (
            <option key={type}>{type}</option>
          ))}
        </select>

        <input
          aria-label="From date"
          type="date"
          value={fromDate}
          onChange={e => setFromDate(e.target.value)}
        />

        <input
          aria-label="To date"
          type="date"
          value={toDate}
          onChange={e => setToDate(e.target.value)}
        />
      </section>

      <section className="fht-timeline">
        {loading ? (
          <div className="fht-empty">
            <LoaderCircle className="fht-spinner" size={30} />
            <p>Loading health timeline...</p>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="fht-empty">
            <Activity size={35} />
            <h3>No health events found</h3>
            <p>Try changing your filters or add health records.</p>
          </div>
        ) : (
          filteredEvents.map(event => (
            <article className="fht-event" key={event.id}>
              <div className="fht-event-icon">
                {iconFor(event.category)}
              </div>
              <div className="fht-event-content">
                <div className="fht-event-top">
                  <span className="fht-category">{event.category}</span>
                  <time>
                    <Clock size={13} />
                    {new Date(event.date).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </time>
                </div>
                <h3>{event.title}</h3>
                <p>{event.description}</p>
                <span className="fht-member">{event.member}</span>
              </div>
            </article>
          ))
        )}
      </section>
    </main>
  )
}
