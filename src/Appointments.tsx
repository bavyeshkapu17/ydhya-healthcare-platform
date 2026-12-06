
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CalendarDays,
  Clock,
  Stethoscope,
  Video,
  MapPin,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Search,
  ClipboardList,
  UserRound,
  ShieldCheck,
  ArrowRight,
  CalendarCheck,
  Sparkles,
  Languages,
  Building2,
  IndianRupee,
} from 'lucide-react'

import { supabase } from './lib/supabase'
import './Appointments.css'

type Doctor = {
  id: string
  full_name: string
  department: string
  qualification: string | null
  experience_years: number | null
  hospital_name: string | null
  consultation_mode: string[]
  consultation_fee: number | null
  profile_image_url: string | null
  bio: string | null
  languages: string[] | null
  city: string | null
  state: string | null
}

type Availability = {
  id: string
  doctor_id: string
  day_of_week: string
  start_time: string
  end_time: string
  break_start: string | null
  break_end: string | null
  is_available: boolean
}

type Appointment = {
  id: string
  patient_id: string
  doctor_id: string
  appointment_date: string
  start_time: string
  end_time: string
  reason: string | null
  status: string
  consultation_mode: string
  created_at: string
}

type Slot = {
  start: string
  end: string
  available: boolean
}

const DAY_NAMES = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday',
  'Thursday', 'Friday', 'Saturday',
]

function toTimeMinutes(value: string): number {
  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}

function toTimeString(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00`
}

function formatTime(value: string): string {
  const [hours, minutes] = value.split(':').map(Number)
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(
    'en-IN',
    { hour: '2-digit', minute: '2-digit', hour12: true }
  )
}

function formatDate(value: string): string {
  if (!value) return 'Select a date'
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function getLocalDateString(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getDayName(dateString: string): string {
  return DAY_NAMES[new Date(`${dateString}T00:00:00`).getDay()]
}

function generateSlots(
  availability: Availability,
  appointments: Appointment[],
  selectedDate: string,
  doctorId: string
): Slot[] {
  const slots: Slot[] = []
  const start = toTimeMinutes(availability.start_time)
  const end = toTimeMinutes(availability.end_time)

  const breakStart = availability.break_start
    ? toTimeMinutes(availability.break_start) : null

  const breakEnd = availability.break_end
    ? toTimeMinutes(availability.break_end) : null

  const now = new Date()
  const today = getLocalDateString(now)
  const currentMinutes = now.getHours() * 60 + now.getMinutes()

  for (let minute = start; minute + 10 <= end; minute += 10) {
    const slotStart = toTimeString(minute)
    const slotEnd = toTimeString(minute + 10)

    const overlapsBreak =
      breakStart !== null &&
      breakEnd !== null &&
      minute < breakEnd &&
      minute + 10 > breakStart

    const overlapsAppointment = appointments.some(appointment => {
      if (
        appointment.doctor_id !== doctorId ||
        appointment.appointment_date !== selectedDate ||
        !['pending', 'confirmed'].includes(appointment.status)
      ) return false

      const existingStart = toTimeMinutes(appointment.start_time)
      const existingEnd = toTimeMinutes(appointment.end_time)

      return minute < existingEnd && minute + 10 > existingStart
    })

    const isPast =
      selectedDate < today ||
      (selectedDate === today && minute <= currentMinutes)

    slots.push({
      start: slotStart,
      end: slotEnd,
      available:
        availability.is_available &&
        !overlapsBreak &&
        !overlapsAppointment &&
        !isPast,
    })
  }

  return slots
}

export default function Appointments() {
  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [availability, setAvailability] = useState<Availability[]>([])

  const [selectedDoctor, setSelectedDoctor] = useState('')
  const [selectedDate, setSelectedDate] = useState(getLocalDateString(new Date()))
  const [selectedMode, setSelectedMode] = useState('Online')
  const [selectedSlot, setSelectedSlot] = useState('')
  const [reason, setReason] = useState('')
  const [search, setSearch] = useState('')

  const [loading, setLoading] = useState(true)
  const [booking, setBooking] = useState(false)
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const today = getLocalDateString(new Date())

  const loadDoctors = useCallback(async () => {
    const { data, error: queryError } = await supabase
      .from('doctors')
      .select(`
        id, full_name, department, qualification,
        experience_years, hospital_name, consultation_mode,
        consultation_fee, profile_image_url, bio, languages,
        city, state
      `)
      .eq('is_verified', true)
      .eq('is_active', true)
      .eq('review_status', 'approved')
      .order('full_name')

    if (queryError) throw queryError

    const loadedDoctors = (data ?? []) as Doctor[]
    setDoctors(loadedDoctors)

    if (loadedDoctors.length && !loadedDoctors.some(d => d.id === selectedDoctor)) {
      setSelectedDoctor(loadedDoctors[0].id)
    }
  }, [selectedDoctor])

  const loadAppointments = useCallback(async () => {
    const { data: userData, error: userError } =
      await supabase.auth.getUser()

    if (userError) throw userError
    if (!userData.user) throw new Error('Please sign in to view appointments.')

    const { data, error: queryError } = await supabase
      .from('appointments')
      .select(`
        id, patient_id, doctor_id, appointment_date,
        start_time, end_time, reason, status,
        consultation_mode, created_at
      `)
      .eq('patient_id', userData.user.id)
      .order('appointment_date', { ascending: true })
      .order('start_time', { ascending: true })

    if (queryError) throw queryError
    setAppointments((data ?? []) as Appointment[])
  }, [])

  const loadAvailability = useCallback(async () => {
    if (!selectedDoctor) {
      setAvailability([])
      return
    }

    const { data, error: queryError } = await supabase
      .from('doctor_availability')
      .select(`
        id, doctor_id, day_of_week, start_time, end_time,
        break_start, break_end, is_available
      `)
      .eq('doctor_id', selectedDoctor)

    if (queryError) throw queryError
    setAvailability((data ?? []) as Availability[])
  }, [selectedDoctor])

  const refreshData = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      await Promise.all([
        loadDoctors(),
        loadAppointments(),
        loadAvailability(),
      ])
    } catch (err) {
      console.error('Appointment loading failed:', err)
      setError(err instanceof Error ? err.message : 'Unable to load appointments.')
    } finally {
      setLoading(false)
    }
  }, [loadDoctors, loadAppointments, loadAvailability])

  useEffect(() => {
    void refreshData()
  }, [refreshData])

  useEffect(() => {
    setSelectedSlot('')
    setError('')

    void loadAvailability().catch(err => {
      console.error('Availability loading failed:', err)
      setError('Unable to load doctor availability.')
    })
  }, [selectedDoctor, loadAvailability])

  const doctor = doctors.find(item => item.id === selectedDoctor)

  const selectedAvailability = availability.find(
    item =>
      item.is_available &&
      item.day_of_week.trim().toLowerCase() ===
        getDayName(selectedDate).toLowerCase()
  )

  const slots = useMemo(() => {
    if (!selectedAvailability || !selectedDoctor) return []

    return generateSlots(
      selectedAvailability,
      appointments,
      selectedDate,
      selectedDoctor
    )
  }, [selectedAvailability, appointments, selectedDate, selectedDoctor])

  const filteredAppointments = appointments.filter(appointment => {
    const doctorName =
      doctors.find(item => item.id === appointment.doctor_id)?.full_name || ''
    return doctorName.toLowerCase().includes(search.toLowerCase())
  })

  const handleBooking = async () => {
    setError('')
    setMessage('')

    if (!selectedDoctor || !selectedSlot || !doctor) {
      setError('Please select a doctor and an available time slot.')
      return
    }

    if (!doctor.consultation_mode?.includes(selectedMode)) {
      setError('This doctor does not support the selected consultation mode.')
      return
    }

    if (!reason.trim()) {
      setError('Please enter the reason for your appointment.')
      return
    }

    if (reason.trim().length > 1000) {
      setError('Appointment reason must be 1000 characters or fewer.')
      return
    }

    const slot = slots.find(item => item.start === selectedSlot)

    if (!slot?.available) {
      setError('This slot is no longer available. Please refresh and choose another.')
      return
    }

    setBooking(true)

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser()

      if (userError) throw userError
      if (!userData.user) {
        throw new Error('Your session has expired. Please sign in again.')
      }

      const { error: insertError } = await supabase
        .from('appointments')
        .insert({
          patient_id: userData.user.id,
          doctor_id: selectedDoctor,
          appointment_date: selectedDate,
          start_time: slot.start,
          end_time: slot.end,
          consultation_mode: selectedMode,
          reason: reason.trim(),
          status: 'pending',
        })

      if (insertError) throw insertError

      setMessage('Appointment request submitted successfully. The doctor must confirm it.')
      setSelectedSlot('')
      setReason('')

      await Promise.all([loadAppointments(), loadAvailability()])
    } catch (err) {
      console.error('Appointment booking failed:', err)
      setError(err instanceof Error ? err.message : 'Booking failed. Please try another slot.')

      await Promise.all([
        loadAppointments(),
        loadAvailability(),
      ]).catch(() => undefined)
    } finally {
      setBooking(false)
    }
  }

  const handleCancel = async (appointment: Appointment) => {
    if (!window.confirm('Are you sure you want to cancel this appointment?')) return

    setError('')
    setMessage('')
    setCancellingId(appointment.id)

    try {
      const { error: updateError } = await supabase
        .from('appointments')
        .update({ status: 'cancelled' })
        .eq('id', appointment.id)
        .eq('patient_id', appointment.patient_id)
        .in('status', ['pending', 'confirmed'])

      if (updateError) throw updateError

      setMessage('Appointment cancellation request processed.')
      await Promise.all([loadAppointments(), loadAvailability()])
    } catch (err) {
      console.error('Appointment cancellation failed:', err)
      setError(err instanceof Error ? err.message : 'Unable to cancel this appointment.')
    } finally {
      setCancellingId(null)
    }
  }

  const getDoctorName = (doctorId: string) =>
    doctors.find(item => item.id === doctorId)?.full_name || 'Doctor'

  const availableCount = slots.filter(slot => slot.available).length

  const activeCount = appointments.filter(a =>
    ['pending', 'confirmed'].includes(a.status)
  ).length

  if (loading) {
    return (
      <div className="appointment-loading">
        <div className="loading-logo"><Stethoscope size={28} /></div>
        <RefreshCw className="spin" size={20} />
        <p>Preparing your YDHYA appointment workspace...</p>
      </div>
    )
  }

  return (
    <div className="appointments-page">
      <header className="appointment-hero">
        <div className="hero-copy">
          <div className="hero-eyebrow">
            <span className="eyebrow-dot" />
            YDHYA CARE
            <span className="eyebrow-divider">/</span>
            PATIENT SERVICES
          </div>
          <h1>Your health deserves<br /><span>the right care.</span></h1>
          <p>Discover verified doctors and request a consultation with confidence.</p>

          <div className="hero-trust">
            <span><ShieldCheck size={16} /> Verified doctors</span>
            <span><CalendarCheck size={16} /> Easy scheduling</span>
          </div>
        </div>

        <div className="hero-art">
          <div className="hero-circle hero-circle-one" />
          <div className="hero-circle hero-circle-two" />
          <div className="hero-medical-icon"><Stethoscope size={76} strokeWidth={1.2} /></div>
          <div className="hero-floating-card">
            <span className="floating-icon"><CheckCircle2 size={19} /></span>
            <div><strong>Care, made simpler</strong><small>Your appointment journey starts here</small></div>
          </div>
          <Sparkles className="hero-sparkle" size={24} />
        </div>
      </header>

      <div className="appointment-stats">
        <div className="stat-card">
          <span className="stat-icon teal"><Stethoscope size={20} /></span>
          <div><strong>{doctors.length}</strong><small>Verified doctors</small></div>
        </div>
        <div className="stat-card">
          <span className="stat-icon blue"><CalendarDays size={20} /></span>
          <div><strong>{appointments.length}</strong><small>Total appointments</small></div>
        </div>
        <div className="stat-card">
          <span className="stat-icon green"><CheckCircle2 size={20} /></span>
          <div><strong>{activeCount}</strong><small>Active requests</small></div>
        </div>
        <button type="button" className="refresh-modern" onClick={() => void refreshData()}>
          <RefreshCw size={17} /> Refresh data
        </button>
      </div>

      {error && (
        <div className="appointment-alert error" role="alert">
          <XCircle size={19} /><span>{error}</span>
        </div>
      )}

      {message && (
        <div className="appointment-alert success" role="status">
          <CheckCircle2 size={19} /><span>{message}</span>
        </div>
      )}

      <div className="appointment-content-grid">
        <main className="booking-main">
          <section className="booking-card">
            <div className="card-heading">
              <div className="heading-icon"><CalendarCheck size={22} /></div>
              <div>
                <span className="card-kicker">GET STARTED</span>
                <h2>Book your appointment</h2>
                <p>Choose a specialist and find a time that works for you.</p>
              </div>
            </div>

            <div className="form-section">
              <div className="section-heading">
                <span className="step-number">01</span>
                <div><h3>Choose your doctor</h3><p>Select from our approved specialists.</p></div>
              </div>

              <label className="modern-label" htmlFor="doctor-select">Available specialists</label>
              <select
                id="doctor-select"
                className="modern-select"
                value={selectedDoctor}
                onChange={event => {
                  setSelectedDoctor(event.target.value)
                  setSelectedSlot('')
                }}
              >
                {doctors.length === 0 && <option value="">No approved doctors available</option>}
                {doctors.map(item => (
                  <option key={item.id} value={item.id}>
                    Dr. {item.full_name} — {item.department}
                  </option>
                ))}
              </select>

              {doctor && (
                <div className="doctor-profile-card">
                  <div className="doctor-profile-top">
                    <div className="doctor-photo">
                      {doctor.profile_image_url
                        ? <img src={doctor.profile_image_url} alt={doctor.full_name} />
                        : <UserRound size={34} />}
                      <span className="verified-mark"><CheckCircle2 size={14} /></span>
                    </div>
                    <div className="doctor-main-info">
                      <span className="doctor-verified"><ShieldCheck size={13} /> VERIFIED SPECIALIST</span>
                      <h3>Dr. {doctor.full_name}</h3>
                      <p>{doctor.department}</p>
                    </div>
                    <div className="doctor-fee">
                      <small>CONSULTATION</small>
                      <strong>{doctor.consultation_fee !== null
                        ? `₹${Number(doctor.consultation_fee).toLocaleString('en-IN')}`
                        : 'Not listed'}</strong>
                    </div>
                  </div>

                  <div className="doctor-meta">
                    {doctor.qualification && <span><Stethoscope size={14} /> {doctor.qualification}</span>}
                    {doctor.experience_years !== null && <span><Sparkles size={14} /> {doctor.experience_years} years experience</span>}
                    {doctor.hospital_name && <span><Building2 size={14} /> {doctor.hospital_name}</span>}
                    {(doctor.city || doctor.state) && <span><MapPin size={14} /> {[doctor.city, doctor.state].filter(Boolean).join(', ')}</span>}
                    {!!doctor.languages?.length && <span><Languages size={14} /> {doctor.languages.join(', ')}</span>}
                  </div>

                  {doctor.bio && <p className="doctor-bio">{doctor.bio}</p>}
                </div>
              )}
            </div>

            <div className="form-section">
              <div className="section-heading">
                <span className="step-number">02</span>
                <div><h3>Consultation preference</h3><p>Choose how you'd like to meet your doctor.</p></div>
              </div>

              <div className="mode-cards">
                {[
                  { name: 'Online', icon: Video, description: 'Consult remotely' },
                  { name: 'In-person', icon: MapPin, description: 'Visit the clinic' },
                ].filter(item => doctor?.consultation_mode?.includes(item.name)).map(item => {
                  const Icon = item.icon
                  const active = selectedMode === item.name

                  return (
                    <button
                      type="button"
                      key={item.name}
                      className={`mode-card ${active ? 'active' : ''}`}
                      onClick={() => setSelectedMode(item.name)}
                    >
                      <span className="mode-icon"><Icon size={22} /></span>
                      <span className="mode-copy"><strong>{item.name}</strong><small>{item.description}</small></span>
                      <span className="mode-radio">{active && <span />}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="form-section">
              <div className="section-heading">
                <span className="step-number">03</span>
                <div><h3>Select date and time</h3><p>Choose an available appointment slot.</p></div>
              </div>

              <label className="modern-label" htmlFor="appointment-date">Appointment date</label>
              <div className="date-field">
                <CalendarDays size={19} />
                <input
                  id="appointment-date"
                  type="date"
                  min={today}
                  value={selectedDate}
                  onChange={event => {
                    setSelectedDate(event.target.value)
                    setSelectedSlot('')
                  }}
                />
              </div>

              <div className="slot-header">
                <div><strong>Available time slots</strong><span>{formatDate(selectedDate)}</span></div>
                <span className="slots-count">{availableCount} available</span>
              </div>

              {!selectedAvailability ? (
                <div className="no-slots">
                  <CalendarDays size={30} />
                  <strong>No availability on this day</strong>
                  <span>Please choose another date.</span>
                </div>
              ) : (
                <>
                  <div className="slot-legend">
                    <span><i className="legend-available" /> Available</span>
                    <span><i className="legend-booked" /> Unavailable</span>
                    <span><i className="legend-selected" /> Selected</span>
                  </div>

                  {slots.length === 0 ? (
                    <div className="no-slots">No time slots configured for this day.</div>
                  ) : (
                    <div className="slot-grid">
                      {slots.map(slot => (
                        <button
                          type="button"
                          key={slot.start}
                          disabled={!slot.available}
                          className={[
                            'time-slot',
                            !slot.available ? 'slot-disabled' : '',
                            selectedSlot === slot.start ? 'slot-selected' : '',
                          ].join(' ')}
                          onClick={() => setSelectedSlot(slot.start)}
                        >
                          {formatTime(slot.start)}
                        </button>
                      ))}
                    </div>
                  )}
                  <p className="slot-note">Each appointment is 10 minutes. Breaks and existing bookings are excluded.</p>
                </>
              )}
            </div>

            <div className="form-section reason-section">
              <div className="section-heading">
                <span className="step-number">04</span>
                <div><h3>Reason for consultation</h3><p>Share a brief note to help the doctor prepare.</p></div>
              </div>
              <label className="modern-label" htmlFor="appointment-reason">Your message</label>
              <textarea
                id="appointment-reason"
                rows={4}
                maxLength={1000}
                placeholder="Briefly describe the reason for your visit..."
                value={reason}
                onChange={event => setReason(event.target.value)}
              />
              <div className="reason-count">{reason.length}/1000 characters</div>
            </div>
          </section>

          <section className="history-section">
            <div className="history-heading">
              <div>
                <span className="card-kicker">YOUR ACTIVITY</span>
                <h2>My appointments</h2>
                <p>Track your requests and consultation history.</p>
              </div>
              <div className="history-search">
                <Search size={17} />
                <input
                  aria-label="Search appointments by doctor"
                  placeholder="Search doctor..."
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                />
              </div>
            </div>

            {filteredAppointments.length === 0 ? (
              <div className="appointment-empty">
                <CalendarDays size={34} />
                <h3>No appointments found</h3>
                <p>Your appointment history will appear here.</p>
              </div>
            ) : (
              <div className="appointment-history-list">
                {filteredAppointments.map(appointment => (
                  <article className="appointment-history-card" key={appointment.id}>
                    <div className="history-doctor-icon"><Stethoscope size={22} /></div>
                    <div className="history-details">
                      <h3>Dr. {getDoctorName(appointment.doctor_id)}</h3>
                      <div className="history-meta">
                        <span><CalendarDays size={14} /> {formatDate(appointment.appointment_date)}</span>
                        <span><Clock size={14} /> {formatTime(appointment.start_time)} – {formatTime(appointment.end_time)}</span>
                        <span>{appointment.consultation_mode === 'Online' ? <Video size={14} /> : <MapPin size={14} />}{appointment.consultation_mode}</span>
                      </div>
                      {appointment.reason && <p className="history-reason">Reason: {appointment.reason}</p>}
                    </div>
                    <div className="history-actions">
                      <span className={`appointment-status status-${appointment.status}`}>
                        {appointment.status}
                      </span>
                      {['pending', 'confirmed'].includes(appointment.status) && (
                        <button
                          type="button"
                          className="cancel-appointment-button"
                          disabled={cancellingId === appointment.id}
                          onClick={() => void handleCancel(appointment)}
                        >
                          {cancellingId === appointment.id ? 'Cancelling...' : 'Cancel'}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </main>

        <aside className="booking-sidebar">
          <div className="summary-card">
            <div className="summary-top">
              <span className="summary-icon"><ClipboardList size={22} /></span>
              <div><span>BOOKING OVERVIEW</span><h3>Your summary</h3></div>
            </div>

            <div className="summary-doctor">
              <div className="summary-avatar">
                {doctor?.profile_image_url
                  ? <img src={doctor.profile_image_url} alt="" />
                  : <UserRound size={25} />}
              </div>
              <div><strong>{doctor ? `Dr. ${doctor.full_name}` : 'Choose a doctor'}</strong><small>{doctor?.department || 'Specialist'}</small></div>
            </div>

            <div className="summary-divider" />
            <div className="summary-row"><span><CalendarDays size={16} /> Date</span><strong>{formatDate(selectedDate)}</strong></div>
            <div className="summary-row"><span><Clock size={16} /> Time</span><strong>{selectedSlot ? formatTime(selectedSlot) : 'Not selected'}</strong></div>
            <div className="summary-row"><span>{selectedMode === 'Online' ? <Video size={16} /> : <MapPin size={16} />} Mode</span><strong>{selectedMode}</strong></div>
            <div className="summary-row"><span><IndianRupee size={16} /> Consultation fee</span><strong>{doctor?.consultation_fee !== null && doctor?.consultation_fee !== undefined ? `₹${Number(doctor.consultation_fee).toLocaleString('en-IN')}` : 'Not listed'}</strong></div>

            <div className="summary-divider" />
            <button
              type="button"
              className="book-appointment-button"
              disabled={booking || !doctor || !selectedSlot || !reason.trim()}
              onClick={() => void handleBooking()}
            >
              {booking ? <><RefreshCw className="spin" size={18} /> Submitting...</> : <>Request appointment <ArrowRight size={18} /></>}
            </button>
            <p className="summary-footnote"><ShieldCheck size={14} /> Secure appointment request</p>
          </div>

          <div className="sidebar-info-card">
            <div className="sidebar-info-icon"><ShieldCheck size={22} /></div>
            <h3>Care you can trust</h3>
            <p>Your request is sent securely. Your appointment remains pending until the doctor confirms it.</p>
            <div className="sidebar-info-line"><CheckCircle2 size={16} /> Verified specialists</div>
            <div className="sidebar-info-line"><CheckCircle2 size={16} /> Availability-based booking</div>
            <div className="sidebar-info-line"><CheckCircle2 size={16} /> Secure patient account</div>
          </div>

          <div className="sidebar-help">
            <Sparkles size={18} />
            <div><strong>Need assistance?</strong><p>Contact YDHYA support if you need help with your appointment.</p></div>
          </div>
        </aside>
      </div>
    </div>
  )
}
