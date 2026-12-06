
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  Activity, ArrowRight, BedDouble, Building2, CalendarDays, CheckCircle2,
  Clock3, FileText, MapPin, RefreshCw, Search, ShieldCheck, Wallet,
} from 'lucide-react'
import './BedBookingPage.css'

type Hospital = {
  id: string
  name: string
  city: string
  state: string
  address: string
  hospital_type: string
}

type Room = {
  id: string
  hospital_id: string
  room_number: string
  room_name: string | null
  room_type: string
  daily_charge: number
  price_per_day: number
  admission_charge: number
  bed_capacity: number
  is_active: boolean
  room_status: string
}

type Bed = {
  id: string
  hospital_id: string
  room_number: string
  bed_number: string
  bed_type: string
  availability_status: string
}

type Booking = {
  id: string
  booking_number: string | null
  receipt_number: string | null
  hospital_id: string
  room_number: string
  bed_number: string
  admission_date: string
  duration_days: number
  daily_charge: number
  total_amount: number
  booking_status: string
  payment_method: string
  payment_status: string
  created_at: string
}

const money = (value: number) =>
  `₹${Number(value || 0).toLocaleString('en-IN')}`

const localToday = () => {
  const now = new Date()
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 10)
}

const safeText = (value: unknown) =>
  String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] as string)

export default function BedBookingPage() {
  const [userId, setUserId] = useState('')
  const [hospitals, setHospitals] = useState<Hospital[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [beds, setBeds] = useState<Bed[]>([])
  const [bookings, setBookings] = useState<Booking[]>([])

  const [selectedHospital, setSelectedHospital] = useState('')
  const [selectedRoom, setSelectedRoom] = useState('')
  const [selectedBed, setSelectedBed] = useState('')

  const [admissionDate, setAdmissionDate] = useState('')
  const [duration, setDuration] = useState(1)

  const [hospitalSearch, setHospitalSearch] = useState('')
  const [roomSearch, setRoomSearch] = useState('')

  const [authChecking, setAuthChecking] = useState(true)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [authMessage, setAuthMessage] = useState('')

  const [loading, setLoading] = useState(false)
  const [bookingsLoading, setBookingsLoading] = useState(false)

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [activeTab, setActiveTab] =
    useState<'hospitals' | 'bookings'>('hospitals')

  const selectedHospitalData =
    hospitals.find(item => item.id === selectedHospital)

  const selectedRoomData =
    rooms.find(item => item.id === selectedRoom)

  const selectedBedData =
    beds.find(item => item.id === selectedBed)

  const today = localToday()

  // Match the server-side pricing calculation.
  const dailyPrice = selectedRoomData
    ? (
        Number(selectedRoomData.price_per_day) > 0
          ? Number(selectedRoomData.price_per_day)
          : Number(selectedRoomData.daily_charge ?? 0)
      )
    : 0

  const admissionCharge =
    Number(selectedRoomData?.admission_charge ?? 0)

  const totalAmount =
    dailyPrice * duration + admissionCharge

  const filteredHospitals = useMemo(() => {
    const query = hospitalSearch.trim().toLowerCase()

    if (!query) return hospitals

    return hospitals.filter(hospital =>
      [
        hospital.name,
        hospital.city,
        hospital.state,
        hospital.address,
        hospital.hospital_type,
      ].some(value =>
        String(value ?? '').toLowerCase().includes(query)
      )
    )
  }, [hospitals, hospitalSearch])

  const filteredRooms = useMemo(() => {
    const query = roomSearch.trim().toLowerCase()

    if (!query) return rooms

    return rooms.filter(room =>
      [
        room.room_name,
        room.room_number,
        room.room_type,
      ].some(value =>
        String(value ?? '').toLowerCase().includes(query)
      )
    )
  }, [rooms, roomSearch])

  // Verify that the patient is signed in.
  useEffect(() => {
    let cancelled = false

    const checkAuthentication = async () => {
      setAuthChecking(true)
      setAuthMessage('')

      const { data: authData, error: authError } =
        await supabase.auth.getUser()

      if (cancelled) return

      if (authError || !authData.user) {
        setIsAuthenticated(false)
        setAuthMessage('Please sign in to access hospital room booking.')
        setAuthChecking(false)
        return
      }

      setUserId(authData.user.id)
      setIsAuthenticated(true)
      setAuthChecking(false)
    }

    void checkAuthentication()

    return () => {
      cancelled = true
    }
  }, [])

  // Load approved hospitals after authentication.
  useEffect(() => {
    if (!isAuthenticated) return

    let cancelled = false

    const loadHospitals = async () => {
      setLoading(true)
      setError('')

      const { data, error: queryError } = await supabase
        .from('ydhya_hospitals')
        .select('id, name, city, state, address, hospital_type')
        .eq('verification_status', 'APPROVED')
        .eq('is_active', true)
        .order('name')

      if (cancelled) return

      if (queryError) {
        setError(queryError.message)
      } else {
        setHospitals(data ?? [])
      }

      setLoading(false)
    }

    void loadHospitals()

    return () => {
      cancelled = true
    }
  }, [isAuthenticated])

  // Load active rooms and available beds.
  useEffect(() => {
    if (!selectedHospital) {
      setRooms([])
      setBeds([])
      return
    }

    let cancelled = false

    const loadRoomsAndBeds = async () => {
      setLoading(true)
      setError('')
      setSelectedRoom('')
      setSelectedBed('')

      const [roomResult, bedResult] = await Promise.all([
        supabase
          .from('ydhya_hospital_rooms')
          .select('*')
          .eq('hospital_id', selectedHospital)
          .eq('is_active', true)
          .eq('room_status', 'ACTIVE')
          .order('room_number'),

        supabase
          .from('ydhya_hospital_beds')
          .select(
            'id, hospital_id, room_number, bed_number, bed_type, availability_status'
          )
          .eq('hospital_id', selectedHospital)
          .eq('availability_status', 'AVAILABLE')
          .order('room_number'),
      ])

      if (cancelled) return

      if (roomResult.error) {
        setError(roomResult.error.message)
        setRooms([])
      } else {
        setRooms(roomResult.data ?? [])
      }

      if (bedResult.error) {
        setError(bedResult.error.message)
        setBeds([])
      } else {
        setBeds(bedResult.data ?? [])
      }

      setLoading(false)
    }

    void loadRoomsAndBeds()

    return () => {
      cancelled = true
    }
  }, [selectedHospital])

  // Load patient's bookings.
  const loadBookings = async () => {
    if (!userId) return

    setBookingsLoading(true)

    const { data, error: queryError } = await supabase
      .from('ydhya_room_bookings')
      .select('*')
      .eq('patient_id', userId)
      .order('created_at', { ascending: false })

    if (queryError) {
      setError(queryError.message)
    } else {
      setBookings(data ?? [])
    }

    setBookingsLoading(false)
  }

  useEffect(() => {
    if (isAuthenticated && userId) {
      void loadBookings()
    }
  }, [isAuthenticated, userId])

  const bedsForRoom = (room: Room) =>
    beds.filter(bed => bed.room_number === room.room_number)

  const availableBeds = selectedRoomData
    ? bedsForRoom(selectedRoomData)
    : []

  // Secure server-side booking.
  const submitBooking = async () => {
    setError('')
    setMessage('')

    if (!selectedHospital || !selectedRoom || !selectedBed || !admissionDate) {
      setError(
        'Please select a hospital, room, bed and admission date.'
      )
      return
    }

    if (admissionDate < today) {
      setError('Admission date cannot be in the past.')
      return
    }

    if (duration < 1 || duration > 365) {
      setError('Duration must be between 1 and 365 days.')
      return
    }

    setLoading(true)

    try {
      const { data, error: bookingError } = await supabase.rpc(
        'create_ydhya_room_booking',
        {
          p_hospital_id: selectedHospital,
          p_bed_id: selectedBed,
          p_admission_date: admissionDate,
          p_duration_days: duration,
        }
      )

      if (bookingError) {
        throw bookingError
      }

      if (!data || data.success !== true) {
        throw new Error(
          data?.message || 'Unable to complete your booking.'
        )
      }

      const bookingNumber =
        data.booking?.booking_number || 'Created successfully'

      setMessage(
        `Your booking has been created successfully. Reference: ${bookingNumber}. Payment is pending at the hospital.`
      )

      setSelectedBed('')

      // Refresh available beds.
      const { data: availableBedsData, error: bedsError } =
        await supabase
          .from('ydhya_hospital_beds')
          .select(
            'id, hospital_id, room_number, bed_number, bed_type, availability_status'
          )
          .eq('hospital_id', selectedHospital)
          .eq('availability_status', 'AVAILABLE')
          .order('room_number')

      if (bedsError) {
        console.error('Bed refresh error:', bedsError.message)
      } else {
        setBeds(availableBedsData ?? [])
      }

      // Refresh booking history.
      await loadBookings()

      setActiveTab('bookings')
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : 'Unable to complete your booking.'

      setError(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  // Print booking receipt.
  const printReceipt = (booking: Booking) => {
    const hospital =
      hospitals.find(item => item.id === booking.hospital_id)

    const receiptWindow = window.open('', '_blank')

    if (!receiptWindow) {
      setError('Please allow pop-ups to print your receipt.')
      return
    }

    receiptWindow.document.write(`<!DOCTYPE html>
      <html>
      <head>
        <title>YDHYA Booking Receipt</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            max-width: 700px;
            margin: 40px auto;
            padding: 25px;
            color: #17243a;
          }
          .header {
            text-align: center;
            border-bottom: 2px solid #dce5ef;
            padding-bottom: 15px;
          }
          .row {
            display: flex;
            justify-content: space-between;
            gap: 20px;
            border-bottom: 1px solid #e5eaf0;
            padding: 11px 0;
          }
          .total {
            font-size: 20px;
            font-weight: bold;
          }
          .note {
            margin-top: 25px;
            font-size: 13px;
            color: #64748b;
          }
          @media print {
            button { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>YDHYA</h1>
          <h2>Hospital Booking Receipt</h2>
          <p>YOUR HEALTH. ONE PLATFORM.</p>
        </div>

        <div class="row">
          <span>Receipt Number</span>
          <strong>${safeText(booking.receipt_number || 'Not generated')}</strong>
        </div>

        <div class="row">
          <span>Booking Number</span>
          <strong>${safeText(booking.booking_number || 'Not generated')}</strong>
        </div>

        <div class="row">
          <span>Hospital</span>
          <strong>${safeText(hospital?.name || 'Hospital')}</strong>
        </div>

        <div class="row">
          <span>Room</span>
          <strong>${safeText(booking.room_number)}</strong>
        </div>

        <div class="row">
          <span>Bed</span>
          <strong>${safeText(booking.bed_number)}</strong>
        </div>

        <div class="row">
          <span>Admission Date</span>
          <strong>${safeText(booking.admission_date)}</strong>
        </div>

        <div class="row">
          <span>Duration</span>
          <strong>${Number(booking.duration_days)} days</strong>
        </div>

        <div class="row total">
          <span>Total Amount</span>
          <strong>${money(booking.total_amount)}</strong>
        </div>

        <div class="row">
          <span>Payment Method</span>
          <strong>Cash at Hospital</strong>
        </div>

        <div class="row">
          <span>Payment Status</span>
          <strong>${safeText(booking.payment_status)}</strong>
        </div>

        <div class="row">
          <span>Booking Status</span>
          <strong>${safeText(booking.booking_status)}</strong>
        </div>

        <div class="note">
          <p>This is a booking receipt, not proof of payment.</p>
          <p>Payment is collected at the hospital.</p>
        </div>

        <button onclick="window.print()">Print Receipt</button>
      </body>
      </html>`)

    receiptWindow.document.close()
  }

  if (authChecking) {
    return (
      <main className="bb-page bb-state-page">
        <div className="bb-state-card">
          <span className="bb-state-icon">
            <ShieldCheck size={28} />
          </span>
          <h1>Checking your account</h1>
          <p>
            Please wait while YDHYA verifies your sign-in.
          </p>
        </div>
      </main>
    )
  }

  if (!isAuthenticated) {
    return (
      <main className="bb-page bb-state-page">
        <div className="bb-state-card">
          <span className="bb-state-icon">
            <ShieldCheck size={28} />
          </span>

          <p className="bb-eyebrow">YDHYA PATIENT SERVICES</p>
          <h1>Sign in to continue</h1>
          <p>{authMessage}</p>

          <a className="bb-primary-link" href="/">
            Return to YDHYA Home
            <ArrowRight size={16} />
          </a>
        </div>
      </main>
    )
  }

  return (
    <main className="bb-page">
      <div className="bb-shell">

        {/* Hero */}
        <header className="bb-hero">
          <div className="bb-hero-content">
            <div className="bb-brand-line">
              <span className="bb-brand-mark">
                <Activity size={20} />
              </span>
              YDHYA
              <span className="bb-brand-divider" />
              PATIENT SERVICES
            </div>

            <p className="bb-eyebrow">
              HOSPITAL ROOM & BED RESERVATION
            </p>

            <h1>
              Find the right care.
              <br />
              <span>Plan your hospital stay.</span>
            </h1>

            <p className="bb-hero-description">
              Explore verified hospitals, check available rooms
              and review transparent estimated charges.
            </p>

            <div className="bb-hero-trust">
              <span>
                <ShieldCheck size={16} />
                Verified hospitals
              </span>
              <span>
                <Wallet size={16} />
                Clear pricing
              </span>
              <span>
                <Clock3 size={16} />
                Availability updates
              </span>
            </div>
          </div>

          <div className="bb-hero-art" aria-hidden="true">
            <div className="bb-art-orbit bb-orbit-one" />
            <div className="bb-art-orbit bb-orbit-two" />

            <div className="bb-art-card">
              <BedDouble size={45} />
              <strong>Care, made simpler</strong>
              <span>One place to explore hospital stays</span>
            </div>

            <span className="bb-art-dot bb-dot-one" />
            <span className="bb-art-dot bb-dot-two" />
          </div>
        </header>

        {/* Navigation tabs */}
        <nav className="bb-tabs" aria-label="Room booking sections">
          <button
            className={activeTab === 'hospitals' ? 'bb-tab active' : 'bb-tab'}
            onClick={() => setActiveTab('hospitals')}
          >
            <Building2 size={17} />
            Find a room
          </button>

          <button
            className={activeTab === 'bookings' ? 'bb-tab active' : 'bb-tab'}
            onClick={() => setActiveTab('bookings')}
          >
            <FileText size={17} />
            My bookings
            <span className="bb-tab-count">{bookings.length}</span>
          </button>
        </nav>

        {error && (
          <div className="bb-alert bb-alert-error" role="alert">
            {error}
          </div>
        )}

        {message && (
          <div className="bb-alert bb-alert-success" role="status">
            {message}
          </div>
        )}

        {/* Hospital directory */}
        {activeTab === 'hospitals' && (
          <>
            <section className="bb-section-heading">
              <div>
                <p className="bb-eyebrow">CARE NETWORK</p>
                <h2>Explore approved hospitals</h2>
                <p>
                  Choose a hospital to view its active rooms
                  and currently available beds.
                </p>
              </div>

              <span className="bb-result-count">
                {hospitals.length} hospitals
              </span>
            </section>

            <div className="bb-search-wrap">
              <Search size={18} />
              <input
                value={hospitalSearch}
                onChange={event => setHospitalSearch(event.target.value)}
                placeholder="Search by hospital, city or state..."
                aria-label="Search hospitals"
              />
            </div>

            {loading && hospitals.length === 0 ? (
              <div className="bb-loading">
                <span className="bb-spinner" />
                Loading approved hospitals...
              </div>
            ) : filteredHospitals.length === 0 ? (
              <div className="bb-empty">
                <Building2 size={30} />
                <h3>No hospitals found</h3>
                <p>Try another hospital name or location.</p>
              </div>
            ) : (
              <div className="bb-hospital-grid">
                {filteredHospitals.map(hospital => (
                  <article
                    className={
                      selectedHospital === hospital.id
                        ? 'bb-hospital-card selected'
                        : 'bb-hospital-card'
                    }
                    key={hospital.id}
                  >
                    <div className="bb-hospital-card-top">
                      <span className="bb-hospital-icon">
                        <Building2 size={22} />
                      </span>

                      <span className="bb-verified">
                        <CheckCircle2 size={14} />
                        Verified
                      </span>
                    </div>

                    <p className="bb-card-kicker">
                      {hospital.hospital_type || 'HEALTHCARE FACILITY'}
                    </p>

                    <h3>{hospital.name}</h3>

                    <p className="bb-location">
                      <MapPin size={15} />
                      {hospital.city}, {hospital.state}
                    </p>

                    <p className="bb-address">
                      {hospital.address}
                    </p>

                    <button
                      className={
                        selectedHospital === hospital.id
                          ? 'bb-outline-action selected'
                          : 'bb-outline-action'
                      }
                      onClick={() => {
                        setSelectedHospital(hospital.id)
                        setSelectedRoom('')
                        setSelectedBed('')
                        setRoomSearch('')
                        setMessage('')
                        setError('')
                      }}
                    >
                      {selectedHospital === hospital.id
                        ? 'Hospital selected'
                        : 'Explore rooms'}
                      <ArrowRight size={16} />
                    </button>
                  </article>
                ))}
              </div>
            )}

            {/* Room directory */}
            {selectedHospital && (
              <section className="bb-content-section">
                <div className="bb-section-heading bb-section-heading-inline">
                  <div>
                    <p className="bb-eyebrow">ROOM DIRECTORY</p>
                    <h2>Available rooms</h2>
                    <p>
                      {selectedHospitalData?.name} · Select a room
                      to view available beds.
                    </p>
                  </div>

                  <span className="bb-result-count">
                    {rooms.length} active rooms
                  </span>
                </div>

                <div className="bb-search-wrap bb-room-search">
                  <Search size={18} />
                  <input
                    value={roomSearch}
                    onChange={event => setRoomSearch(event.target.value)}
                    placeholder="Search room number or type..."
                    aria-label="Search rooms"
                  />
                </div>

                {loading ? (
                  <div className="bb-loading">
                    <span className="bb-spinner" />
                    Loading rooms and beds...
                  </div>
                ) : filteredRooms.length === 0 ? (
                  <div className="bb-empty">
                    <BedDouble size={30} />
                    <h3>No active rooms available</h3>
                    <p>
                      This hospital has no active rooms matching
                      your search right now.
                    </p>
                  </div>
                ) : (
                  <div className="bb-room-grid">
                    {filteredRooms.map(room => {
                      const count = bedsForRoom(room).length
                      const price =
                        Number(room.price_per_day) > 0
                          ? Number(room.price_per_day)
                          : Number(room.daily_charge ?? 0)

                      return (
                        <article
                          className={
                            selectedRoom === room.id
                              ? 'bb-room-card selected'
                              : 'bb-room-card'
                          }
                          key={room.id}
                        >
                          <div className="bb-room-card-banner">
                            <span className="bb-room-icon">
                              <BedDouble size={25} />
                            </span>

                            <span
                              className={
                                count > 0
                                  ? 'bb-availability available'
                                  : 'bb-availability unavailable'
                              }
                            >
                              {count > 0
                                ? `${count} beds available`
                                : 'Currently unavailable'}
                            </span>
                          </div>

                          <div className="bb-room-card-body">
                            <p className="bb-card-kicker">
                              {room.room_type.replaceAll('_', ' ')}
                            </p>

                            <h3>
                              {room.room_name || `Room ${room.room_number}`}
                            </h3>

                            <p className="bb-room-number">
                              Room number <strong>{room.room_number}</strong>
                            </p>

                            <div className="bb-room-meta">
                              <span>
                                <BedDouble size={15} />
                                Capacity: {room.bed_capacity || '—'}
                              </span>

                              <span>
                                <Wallet size={15} />
                                Admission: {money(room.admission_charge)}
                              </span>
                            </div>

                            <div className="bb-price-row">
                              <div>
                                <strong>{money(price)}</strong>
                                <span> per day</span>
                              </div>

                              <button
                                disabled={count === 0}
                                className="bb-primary-action"
                                onClick={() => {
                                  setSelectedRoom(room.id)
                                  setSelectedBed('')
                                  setError('')
                                  setMessage('')
                                }}
                              >
                                {selectedRoom === room.id
                                  ? 'Selected'
                                  : 'Choose room'}
                                <ArrowRight size={15} />
                              </button>
                            </div>
                          </div>
                        </article>
                      )
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Bed selection */}
            {selectedRoomData && (
              <section className="bb-content-section bb-selection-section">
                <div className="bb-section-heading">
                  <div>
                    <p className="bb-eyebrow">STEP 1 OF 2</p>
                    <h2>Choose your bed</h2>
                    <p>
                      {selectedRoomData.room_name ||
                        `Room ${selectedRoomData.room_number}`}
                      {' · '}
                      {selectedRoomData.room_type.replaceAll('_', ' ')}
                    </p>
                  </div>

                  <span className="bb-step-pill">
                    Room selected
                  </span>
                </div>

                {availableBeds.length === 0 ? (
                  <div className="bb-empty">
                    <BedDouble size={30} />
                    <h3>No available beds in this room</h3>
                    <p>Please select another room.</p>
                  </div>
                ) : (
                  <div className="bb-bed-grid">
                    {availableBeds.map(bed => (
                      <button
                        key={bed.id}
                        type="button"
                        className={
                          selectedBed === bed.id
                            ? 'bb-bed-option selected'
                            : 'bb-bed-option'
                        }
                        onClick={() => {
                          setSelectedBed(bed.id)
                          setError('')
                          setMessage('')
                        }}
                      >
                        <BedDouble size={22} />

                        <span>
                          <strong>Bed {bed.bed_number}</strong>
                          <small>
                            {bed.bed_type.replaceAll('_', ' ')}
                          </small>
                        </span>

                        <span className="bb-bed-check">
                          {selectedBed === bed.id
                            ? <CheckCircle2 size={19} />
                            : 'Select'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Admission details and cost summary */}
            {selectedBedData && selectedRoomData && (
              <section className="bb-content-section bb-booking-layout">
                <div className="bb-booking-form">
                  <div className="bb-section-heading">
                    <div>
                      <p className="bb-eyebrow">STEP 2 OF 2</p>
                      <h2>Admission details</h2>
                      <p>
                        Choose your preferred date and estimated
                        stay duration.
                      </p>
                    </div>
                  </div>

                  <label className="bb-field">
                    <span>
                      <CalendarDays size={16} />
                      Admission date
                    </span>

                    <input
                      type="date"
                      min={today}
                      value={admissionDate}
                      onChange={event =>
                        setAdmissionDate(event.target.value)
                      }
                    />
                  </label>

                  <label className="bb-field">
                    <span>
                      <Clock3 size={16} />
                      Duration of stay (days)
                    </span>

                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={duration}
                      onChange={event =>
                        setDuration(
                          Math.min(
                            365,
                            Math.max(1, Number(event.target.value) || 1)
                          )
                        )
                      }
                    />
                  </label>

                  <div className="bb-security-note">
                    <ShieldCheck size={18} />
                    <p>
                      Your sign-in, room availability and bed selection
                      are verified securely by YDHYA before booking.
                    </p>
                  </div>
                </div>

                <aside className="bb-summary-card">
                  <p className="bb-eyebrow">ESTIMATED COST</p>
                  <h3>Booking summary</h3>

                  <div className="bb-summary-detail">
                    <span>Hospital</span>
                    <strong>{selectedHospitalData?.name || '—'}</strong>
                  </div>

                  <div className="bb-summary-detail">
                    <span>Room / Bed</span>
                    <strong>
                      {selectedRoomData.room_number} / {selectedBedData.bed_number}
                    </strong>
                  </div>

                  <div className="bb-summary-detail">
                    <span>Daily room charge</span>
                    <strong>{money(dailyPrice)}</strong>
                  </div>

                  <div className="bb-summary-detail">
                    <span>Duration</span>
                    <strong>{duration} days</strong>
                  </div>

                  <div className="bb-summary-detail">
                    <span>Admission charge</span>
                    <strong>{money(admissionCharge)}</strong>
                  </div>

                  <div className="bb-summary-total">
                    <span>Estimated total</span>
                    <strong>{money(totalAmount)}</strong>
                  </div>

                  <p className="bb-payment-note">
                    <Wallet size={15} />
                    Payment is collected at the hospital.
                    This is an estimate, not a payment request.
                  </p>

                  <button
                    className="bb-primary-action bb-booking-submit"
                    type="button"
                    disabled={loading || !selectedBed || !admissionDate}
                    onClick={() => void submitBooking()}
                  >
                    {loading ? (
                      <>
                        <RefreshCw size={17} className="bb-spin" />
                        Processing booking...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={17} />
                        Confirm Bed Booking
                        <ArrowRight size={17} />
                      </>
                    )}
                  </button>

                  <p className="bb-disabled-caption">
                    Booking is subject to hospital confirmation.
                    Payment remains pending until collected at the hospital.
                  </p>
                </aside>
              </section>
            )}
          </>
        )}

        {/* Booking history */}
        {activeTab === 'bookings' && (
          <section className="bb-content-section">
            <div className="bb-section-heading bb-section-heading-inline">
              <div>
                <p className="bb-eyebrow">YOUR ACTIVITY</p>
                <h2>My room bookings</h2>
                <p>
                  Review your hospital room booking records and receipts.
                </p>
              </div>

              <button
                className="bb-refresh-button"
                onClick={() => void loadBookings()}
                disabled={bookingsLoading}
              >
                <RefreshCw
                  size={16}
                  className={bookingsLoading ? 'bb-spin' : ''}
                />
                Refresh
              </button>
            </div>

            {bookingsLoading ? (
              <div className="bb-loading">
                <span className="bb-spinner" />
                Loading your bookings...
              </div>
            ) : bookings.length === 0 ? (
              <div className="bb-empty">
                <FileText size={30} />
                <h3>No bookings yet</h3>
                <p>Your room booking records will appear here.</p>

                <button
                  className="bb-primary-action"
                  onClick={() => setActiveTab('hospitals')}
                >
                  Explore hospitals
                  <ArrowRight size={15} />
                </button>
              </div>
            ) : (
              <div className="bb-booking-list">
                {bookings.map(booking => {
                  const hospital = hospitals.find(
                    item => item.id === booking.hospital_id
                  )

                  return (
                    <article
                      className="bb-booking-card"
                      key={booking.id}
                    >
                      <div className="bb-booking-card-head">
                        <span className="bb-booking-icon">
                          <FileText size={20} />
                        </span>

                        <div>
                          <p className="bb-card-kicker">
                            BOOKING REFERENCE
                          </p>
                          <h3>
                            {booking.booking_number || 'Pending booking'}
                          </h3>
                        </div>

                        <span className="bb-status">
                          {booking.booking_status}
                        </span>
                      </div>

                      <div className="bb-booking-details">
                        <div>
                          <span>Hospital</span>
                          <strong>{hospital?.name || 'Hospital'}</strong>
                        </div>

                        <div>
                          <span>Room / Bed</span>
                          <strong>
                            {booking.room_number} / {booking.bed_number}
                          </strong>
                        </div>

                        <div>
                          <span>Admission date</span>
                          <strong>{booking.admission_date}</strong>
                        </div>

                        <div>
                          <span>Duration</span>
                          <strong>{booking.duration_days} days</strong>
                        </div>

                        <div>
                          <span>Payment status</span>
                          <strong>{booking.payment_status}</strong>
                        </div>

                        <div>
                          <span>Payment method</span>
                          <strong>Cash at hospital</strong>
                        </div>
                      </div>

                      <div className="bb-booking-card-foot">
                        <div>
                          <span>Total amount</span>
                          <strong>{money(booking.total_amount)}</strong>
                        </div>

                        {booking.receipt_number && (
                          <button
                            className="bb-outline-action"
                            onClick={() => printReceipt(booking)}
                          >
                            Print receipt
                            <FileText size={15} />
                          </button>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        )}

        <footer className="bb-footer">
          <span className="bb-footer-mark">
            <Activity size={17} />
          </span>
          <strong>YDHYA</strong>
          <span>YOUR HEALTH. ONE PLATFORM.</span>
          <small>
            Hospital room information is subject to confirmation by the hospital.
          </small>
        </footer>
      </div>
    </main>
  )
}
