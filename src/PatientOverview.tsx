
import { useCallback, useEffect, useState } from 'react'
import {
  Activity,
  CalendarDays,
  Clock3,
  ClipboardList,
  HeartPulse,
  ArrowUpRight,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
  FileHeart,
  Video,
  Sparkles,
  ChevronRight,
  Heart,
  CalendarCheck,
  UserRound,
  AlertCircle,
} from 'lucide-react'
import { supabase } from './lib/supabase'
import './PatientOverview.css'

type Props = {
  userId: string
  patientName: string
  onNavigate: (page: string) => void
}

type Appointment = {
  id: string
  appointment_date: string
  start_time: string
  status: string
  reason: string | null
  consultation_mode: string | null
}

type DashboardProfile = {
  full_name: string | null
  phone: string | null
  date_of_birth: string | null
  gender: string | null
  blood_group: string | null
  emergency_contact_name: string | null
  emergency_contact_phone: string | null
  allergies: string | null
  medical_conditions: string | null
  medical_history: string | null
  address: string | null
}

const safeString = (value: unknown): string =>
  typeof value === 'string' ? value : ''

const formatDate = (value: string | null) => {
  if (!value) return 'Not available'

  const date = new Date(`${value.slice(0, 10)}T00:00:00`)

  if (Number.isNaN(date.getTime())) return 'Not available'

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const formatTime = (value: string) => {
  if (!value) return 'Time not available'

  const parts = value.split(':')
  const hours = Number(parts[0])
  const minutes = Number(parts[1] || 0)

  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return value
  }

  const date = new Date()
  date.setHours(hours, minutes, 0, 0)

  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

const getProfileCompletion = (profile: DashboardProfile | null) => {
  if (!profile) return 0

  const fields = [
    profile.full_name,
    profile.phone,
    profile.date_of_birth,
    profile.gender,
    profile.blood_group,
    profile.emergency_contact_name,
    profile.emergency_contact_phone,
    profile.address,
    profile.allergies,
    profile.medical_conditions,
    profile.medical_history,
  ]

  const completed = fields.filter(
    value => safeString(value).trim().length > 0
  ).length

  return Math.round((completed / fields.length) * 100)
}

export default function PatientOverview({
  userId,
  patientName,
  onNavigate,
}: Props) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [appointmentCount, setAppointmentCount] = useState(0)
  const [upcomingCount, setUpcomingCount] = useState(0)
  const [upcoming, setUpcoming] = useState<Appointment[]>([])
  const [completedCount, setCompletedCount] = useState(0)
  const [healthRecordCount, setHealthRecordCount] = useState(0)
  const [profileCompletion, setProfileCompletion] = useState(0)

  const loadDashboard = useCallback(async () => {
    if (!userId) {
      setError('Patient account information is unavailable.')
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    try {
      const today = new Date()

      const localToday = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, '0'),
        String(today.getDate()).padStart(2, '0'),
      ].join('-')

      const [
        totalAppointments,
        upcomingAppointments,
        upcomingList,
        completedConsultations,
        healthRecords,
        patientProfile,
      ] = await Promise.all([
        supabase
          .from('appointments')
          .select('id', { count: 'exact', head: true })
          .eq('patient_id', userId),

        supabase
          .from('appointments')
          .select('id', { count: 'exact', head: true })
          .eq('patient_id', userId)
          .gte('appointment_date', localToday)
          .in('status', ['pending', 'confirmed']),

        supabase
          .from('appointments')
          .select(
            'id, appointment_date, start_time, status, reason, consultation_mode'
          )
          .eq('patient_id', userId)
          .gte('appointment_date', localToday)
          .in('status', ['pending', 'confirmed'])
          .order('appointment_date', { ascending: true })
          .order('start_time', { ascending: true })
          .limit(5),

        supabase
          .from('consultations')
          .select('id', { count: 'exact', head: true })
          .eq('patient_id', userId)
          .eq('status', 'completed'),

        supabase
          .from('health_records')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', userId),

        supabase
          .from('profiles')
          .select(`
            full_name,
            phone,
            date_of_birth,
            gender,
            blood_group,
            emergency_contact_name,
            emergency_contact_phone,
            allergies,
            medical_conditions,
            medical_history,
            address
          `)
          .eq('id', userId)
          .maybeSingle(),
      ])

      const results = [
        totalAppointments,
        upcomingAppointments,
        upcomingList,
        completedConsultations,
        healthRecords,
        patientProfile,
      ]

      const failed = results.find(result => result.error)

      if (failed?.error) {
        throw failed.error
      }

      setAppointmentCount(totalAppointments.count ?? 0)
      setUpcomingCount(upcomingAppointments.count ?? 0)
      setUpcoming((upcomingList.data ?? []) as Appointment[])
      setCompletedCount(completedConsultations.count ?? 0)
      setHealthRecordCount(healthRecords.count ?? 0)

      setProfileCompletion(
        getProfileCompletion(
          patientProfile.data as DashboardProfile | null
        )
      )
    } catch (err) {
      console.error('Patient dashboard error:', err)
      setError(
        'Unable to load some dashboard information. Please try refreshing.'
      )
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  const firstName =
    safeString(patientName).trim().split(/\s+/)[0] || 'Patient'

  return (
    <main className="yd-dashboard">

      {/* WELCOME HERO */}
      <section className="yd-hero">
        <div className="yd-hero-content">
          <div className="yd-welcome-tag">
            <Sparkles size={15} />
            YOUR PERSONAL HEALTH SPACE
          </div>

          <h1>
            Welcome back,<br />
            <span>{firstName}.</span>
          </h1>

          <p>
            Your health journey matters. Stay connected with your
            healthcare, appointments and wellness updates.
          </p>

          <div className="yd-hero-actions">
            <button
              className="yd-primary-btn"
              onClick={() => onNavigate('Appointments')}
            >
              <CalendarCheck size={17} />
              Book an appointment
              <ArrowUpRight size={16} />
            </button>

            <button
              className="yd-hero-secondary"
              onClick={() => onNavigate('Health Records')}
            >
              Explore health records
            </button>
          </div>

          <div className="yd-hero-trust">
            <ShieldCheck size={16} />
            Your healthcare information, in one place
          </div>
        </div>

        <div className="yd-hero-visual" aria-hidden="true">
          <div className="yd-orbit yd-orbit-one" />
          <div className="yd-orbit yd-orbit-two" />

          <div className="yd-heart-glow">
            <HeartPulse size={88} strokeWidth={1.3} />
          </div>

          <div className="yd-floating-card yd-float-top">
            <Activity size={18} />
            <span>Health first</span>
          </div>

          <div className="yd-floating-card yd-float-bottom">
            <ShieldCheck size={18} />
            <span>Care connected</span>
          </div>

          <div className="yd-visual-caption">
            SCAN. ANALYZE. HEAL.
          </div>
        </div>
      </section>

      {error && (
        <div className="yd-error" role="alert">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {/* DASHBOARD HEADER */}
      <div className="yd-section-heading">
        <div>
          <span className="yd-eyebrow">YOUR OVERVIEW</span>
          <h2>Your health at a glance</h2>
          <p>Here's what's happening with your YDHYA account.</p>
        </div>

        <button
          className="yd-refresh"
          onClick={() => void loadDashboard()}
          disabled={loading}
        >
          <RefreshCw
            size={16}
            className={loading ? 'yd-spinning' : ''}
          />
          Refresh
        </button>
      </div>

      {/* STAT CARDS */}
      <section className="yd-stats-grid">

        <article className="yd-stat-card stat-teal">
          <div className="yd-stat-top">
            <span>Total appointments</span>
            <div className="yd-stat-icon">
              <CalendarDays />
            </div>
          </div>
          <strong>{loading ? '—' : appointmentCount}</strong>
          <small>Appointments in your account</small>
          <div className="yd-stat-decoration">
            <CalendarDays />
          </div>
        </article>

        <article className="yd-stat-card stat-blue">
          <div className="yd-stat-top">
            <span>Upcoming</span>
            <div className="yd-stat-icon">
              <Clock3 />
            </div>
          </div>
          <strong>{loading ? '—' : upcomingCount}</strong>
          <small>Pending and confirmed appointments</small>
          <div className="yd-stat-decoration">
            <Clock3 />
          </div>
        </article>

        <article className="yd-stat-card stat-purple">
          <div className="yd-stat-top">
            <span>Completed care</span>
            <div className="yd-stat-icon">
              <ClipboardList />
            </div>
          </div>
          <strong>{loading ? '—' : completedCount}</strong>
          <small>Completed consultations</small>
          <div className="yd-stat-decoration">
            <ClipboardList />
          </div>
        </article>

        <article className="yd-stat-card stat-orange">
          <div className="yd-stat-top">
            <span>Health records</span>
            <div className="yd-stat-icon">
              <FileHeart />
            </div>
          </div>
          <strong>{loading ? '—' : healthRecordCount}</strong>
          <small>Your uploaded health records</small>
          <div className="yd-stat-decoration">
            <Heart />
          </div>
        </article>

      </section>

      {/* MAIN CONTENT */}
      <section className="yd-main-grid">

        {/* APPOINTMENTS */}
        <article className="yd-panel yd-appointments">
          <div className="yd-panel-heading">
            <div>
              <span className="yd-eyebrow">YOUR SCHEDULE</span>
              <h2>Upcoming appointments</h2>
              <p>Keep track of your next consultations.</p>
            </div>

            <div className="yd-panel-icon">
              <CalendarDays />
            </div>
          </div>

          {loading ? (
            <div className="yd-empty">
              Loading appointments...
            </div>
          ) : upcoming.length === 0 ? (
            <div className="yd-empty">
              <div className="yd-empty-icon">
                <CalendarDays size={27} />
              </div>

              <strong>No upcoming appointments</strong>

              <p>Your scheduled appointments will appear here.</p>

              <button
                className="yd-inline-action"
                onClick={() => onNavigate('Appointments')}
              >
                Book your first appointment
                <ChevronRight size={16} />
              </button>
            </div>
          ) : (
            <div className="yd-appointment-list">
              {upcoming.map(item => {
                const date = new Date(
                  `${item.appointment_date}T00:00:00`
                )

                return (
                  <div className="yd-appointment-item" key={item.id}>
                    <div className="yd-date-box">
                      <strong>
                        {Number.isNaN(date.getTime())
                          ? '—'
                          : date.getDate()}
                      </strong>

                      <span>
                        {Number.isNaN(date.getTime())
                          ? ''
                          : date.toLocaleDateString('en-IN', {
                              month: 'short',
                            })}
                      </span>
                    </div>

                    <div className="yd-appointment-info">
                      <strong>
                        {safeString(item.reason) || 'General consultation'}
                      </strong>

                      <span>
                        {formatDate(item.appointment_date)} ·{' '}
                        {formatTime(item.start_time)}
                      </span>

                      <small>
                        {safeString(item.consultation_mode) || 'Consultation'}
                      </small>
                    </div>

                    <span
                      className={`yd-status status-${safeString(
                        item.status
                      ).toLowerCase()}`}
                    >
                      {safeString(item.status) || 'Pending'}
                    </span>
                  </div>
                )
              })}
            </div>
          )}

          <button
            className="yd-panel-link"
            onClick={() => onNavigate('Appointments')}
          >
            View all appointments
            <ArrowUpRight size={16} />
          </button>
        </article>

      </section>

      {/* PROFILE COMPLETION */}
      <section className="yd-profile-panel">
        <div className="yd-profile-panel-icon">
          <UserRound size={25} />
        </div>

        <div className="yd-profile-panel-copy">
          <span className="yd-eyebrow">YOUR PROFILE</span>
          <h3>Profile completion</h3>
          <p>
            Keep your personal and health information up to date.
          </p>

          <div className="yd-profile-progress-track">
            <div
              className="yd-profile-progress-fill"
              style={{ width: `${profileCompletion}%` }}
            />
          </div>
        </div>

        <div className="yd-profile-percentage">
          <strong>{loading ? '—' : `${profileCompletion}%`}</strong>
          <small>COMPLETE</small>
        </div>

        <button
          className="yd-profile-action"
          onClick={() => onNavigate('Patient Profile')}
        >
          Update profile
          <ArrowUpRight size={16} />
        </button>
      </section>

      {/* QUICK ACCESS */}
      <section className="yd-quick-section">
        <div className="yd-section-heading">
          <div>
            <span className="yd-eyebrow">YDHYA SERVICES</span>
            <h2>Your healthcare, simplified</h2>
            <p>Quick access to your healthcare tools.</p>
          </div>
        </div>

        <div className="yd-services-grid">

          <button
            className="yd-service-card"
            onClick={() => onNavigate('Health Records')}
          >
            <div className="service-icon service-mint">
              <FileHeart />
            </div>
            <strong>Health records</strong>
            <span>Access your health information</span>
            <ChevronRight />
          </button>

          <button
            className="yd-service-card"
            onClick={() => onNavigate('Doctors')}
          >
            <div className="service-icon service-blue">
              <Stethoscope />
            </div>
            <strong>Find a doctor</strong>
            <span>Explore healthcare professionals</span>
            <ChevronRight />
          </button>

          <button
            className="yd-service-card"
            onClick={() => onNavigate('My Consultations')}
          >
            <div className="service-icon service-purple">
              <Video />
            </div>
            <strong>Consultations</strong>
            <span>View your consultation services</span>
            <ChevronRight />
          </button>

          <button
            className="yd-service-card"
            onClick={() => onNavigate('AI Health Assistant')}
          >
            <div className="service-icon service-orange">
              <Sparkles />
            </div>
            <strong>AI health assistant</strong>
            <span>Explore general health information</span>
            <ChevronRight />
          </button>

        </div>
      </section>

      {/* BOTTOM HEALTH BANNER */}
      <section className="yd-health-banner">
        <div className="yd-health-banner-icon">
          <HeartPulse size={32} />
        </div>

        <div>
          <span>YOUR WELLNESS MATTERS</span>
          <h2>Make your health a priority.</h2>
          <p>
            Keep your profile and health information up to date.
          </p>
        </div>

        <button onClick={() => onNavigate('Patient Profile')}>
          Update profile
          <ArrowUpRight size={16} />
        </button>
      </section>

      <footer className="yd-dashboard-footer">
        <span>YDHYA HEALTHCARE</span>
        <span>SCAN. ANALYZE. HEAL.</span>
      </footer>

    </main>
  )
}
