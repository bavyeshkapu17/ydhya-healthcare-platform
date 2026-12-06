
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Users,
  UserCheck,
  UserX,
  Search,
  RefreshCw,
  ShieldCheck,
  Ban,
  CheckCircle,
  AlertCircle,
  Stethoscope,
  Clock3,
  XCircle,
  MapPin,
  GraduationCap,
  IndianRupee,
  FlaskConical,
  UserMinus,
  TrendingUp,
  Activity,
  CalendarDays,
} from 'lucide-react'
import { supabase } from './lib/supabase'
import './AdminDashboard.css'

type Patient = {
  id: string
  full_name: string | null
  phone: string | null
  account_status: 'active' | 'suspended'
  created_at: string
  suspended_at: string | null
  suspension_reason: string | null
}

type Doctor = {
  id: string
  user_id: string | null
  full_name: string
  department: string
  qualification: string | null
  experience_years: number | null
  hospital_name: string | null
  city: string | null
  state: string | null
  consultation_fee: number | null
  consultation_mode: string[] | null
  languages: string[] | null
  bio: string | null
  review_status: 'pending' | 'approved' | 'rejected'
  is_verified: boolean
  is_active: boolean
  is_demo: boolean
  created_at: string
}

type Hospital = {
  id: string
  name: string
  email: string | null
  phone: string | null
  city: string | null
  state: string | null
  hospital_type: string | null
  verification_status: string
  is_active: boolean
  created_at: string
  doctor_count: number
  department_count: number
  bed_count: number
  document_count: number
}

type DoctorTab = 'pending' | 'approved' | 'rejected'
type DemoAction = 'add' | 'remove'

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function getDateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

export default function AdminDashboard() {
  const [patients, setPatients] = useState<Patient[]>([])
  const [doctors, setDoctors] = useState<Doctor[]>([])
  const [hospitals, setHospitals] = useState<Hospital[]>([])

  const [search, setSearch] = useState('')
  const [doctorSearch, setDoctorSearch] = useState('')
  const [hospitalSearch, setHospitalSearch] = useState('')
  const [doctorTab, setDoctorTab] = useState<DoctorTab>('pending')

  const [loading, setLoading] = useState(true)
  const [doctorLoading, setDoctorLoading] = useState(true)
  const [hospitalLoading, setHospitalLoading] = useState(true)
  const [demoLoading, setDemoLoading] = useState(false)

  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [reviewingId, setReviewingId] = useState<string | null>(null)

  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  // LOAD PATIENTS
  const loadPatients = useCallback(async () => {
    setLoading(true)

    const { data, error: fetchError } = await supabase
      .from('profiles')
      .select(
        'id, full_name, phone, account_status, created_at, suspended_at, suspension_reason'
      )
      .order('created_at', { ascending: false })

    if (fetchError) {
      console.error(fetchError)
      setError(fetchError.message)
      setPatients([])
    } else {
      setPatients((data ?? []) as Patient[])
    }

    setLoading(false)
  }, [])

  // LOAD DOCTORS
  const loadDoctors = useCallback(async () => {
    setDoctorLoading(true)

    const { data, error: fetchError } = await supabase
      .from('doctors')
      .select(
        'id, user_id, full_name, department, qualification, experience_years, hospital_name, city, state, consultation_fee, consultation_mode, languages, bio, review_status, is_verified, is_active, is_demo, created_at'
      )
      .order('created_at', { ascending: false })

    if (fetchError) {
      console.error(fetchError)
      setError(fetchError.message)
      setDoctors([])
    } else {
      setDoctors((data ?? []) as Doctor[])
    }

    setDoctorLoading(false)
  }, [])

  // LOAD HOSPITALS
  const loadHospitals = useCallback(async () => {
    setHospitalLoading(true)

    try {
      const { data, error: fetchError } = await supabase.rpc(
        'get_ydhya_admin_hospitals'
      )

      if (fetchError) throw fetchError

      setHospitals((data ?? []) as Hospital[])
    } catch (err) {
      console.error('Hospital loading error:', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load hospitals.'
      )

      setHospitals([])
    } finally {
      setHospitalLoading(false)
    }
  }, [])

  // REFRESH ALL DATA
  const refreshAll = useCallback(async () => {
    setError('')

    await Promise.all([
      loadPatients(),
      loadDoctors(),
      loadHospitals(),
    ])

    setLastUpdated(new Date())
  }, [loadPatients, loadDoctors, loadHospitals])

  useEffect(() => {
    void refreshAll()
  }, [refreshAll])

  // PATIENT COUNTS
  const activeCount = patients.filter(
    patient => patient.account_status === 'active'
  ).length

  const suspendedCount = patients.filter(
    patient => patient.account_status === 'suspended'
  ).length

  // REAL DOCTOR COUNTS
  const realDoctors = doctors.filter(doctor => !doctor.is_demo)

  const pendingCount = realDoctors.filter(
    doctor => doctor.review_status === 'pending'
  ).length

  const approvedCount = realDoctors.filter(
    doctor => doctor.review_status === 'approved'
  ).length

  const rejectedCount = realDoctors.filter(
    doctor => doctor.review_status === 'rejected'
  ).length

  const activeDoctorCount = realDoctors.filter(
    doctor =>
      doctor.review_status === 'approved' &&
      doctor.is_active
  ).length

  // DEMO DOCTOR COUNTS
  const activeDemoCount = doctors.filter(
    doctor => doctor.is_demo && doctor.is_active
  ).length

  const totalDemoCount = doctors.filter(
    doctor => doctor.is_demo
  ).length

  // HOSPITAL COUNTS
  const totalHospitalCount = hospitals.length

  const approvedHospitalCount = hospitals.filter(
    hospital =>
      hospital.verification_status?.toUpperCase() === 'APPROVED'
  ).length

  const pendingHospitalCount = hospitals.filter(
    hospital =>
      hospital.verification_status?.toUpperCase() === 'PENDING'
  ).length

  const rejectedHospitalCount = hospitals.filter(
    hospital =>
      hospital.verification_status?.toUpperCase() === 'REJECTED'
  ).length

  // ADMIN ANALYTICS
  const analytics = useMemo(() => {
    const now = new Date()

    const today = new Date(now)
    today.setHours(0, 0, 0, 0)

    const monthStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      1
    )

    const registrationsToday = patients.filter(patient => {
      const created = new Date(patient.created_at)
      return getDateKey(created) === getDateKey(now)
    }).length

    const registrationsThisMonth = patients.filter(patient => {
      const created = new Date(patient.created_at)
      return created >= monthStart && created <= now
    }).length

    const weeklyData = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today)
      date.setDate(date.getDate() - (6 - index))

      const key = getDateKey(date)

      const count = patients.filter(patient =>
        getDateKey(new Date(patient.created_at)) === key
      ).length

      return {
        date: key,
        label: date.toLocaleDateString('en-IN', {
          weekday: 'short',
        }),
        count,
      }
    })

    const monthlyData = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(
        now.getFullYear(),
        now.getMonth() - (5 - index),
        1
      )

      const count = patients.filter(patient => {
        const created = new Date(patient.created_at)

        return (
          created.getFullYear() === date.getFullYear() &&
          created.getMonth() === date.getMonth()
        )
      }).length

      return {
        label: date.toLocaleDateString('en-IN', {
          month: 'short',
          year: '2-digit',
        }),
        count,
      }
    })

    return {
      registrationsToday,
      registrationsThisMonth,
      weeklyData,
      monthlyData,
      maxWeekly: Math.max(
        ...weeklyData.map(item => item.count),
        1
      ),
      maxMonthly: Math.max(
        ...monthlyData.map(item => item.count),
        1
      ),
    }
  }, [patients])

  // FILTER PATIENTS
  const filteredPatients = useMemo(() => {
    const term = search.trim().toLowerCase()

    if (!term) return patients

    return patients.filter(patient =>
      [
        patient.full_name ?? '',
        patient.phone ?? '',
        patient.id,
      ].some(value => value.toLowerCase().includes(term))
    )
  }, [patients, search])

  // FILTER DOCTORS
  const filteredDoctors = useMemo(() => {
    const term = doctorSearch.trim().toLowerCase()

    return doctors.filter(doctor => {
      const matchesTab = doctor.review_status === doctorTab

      const matchesSearch = [
        doctor.full_name,
        doctor.department,
        doctor.qualification ?? '',
        doctor.hospital_name ?? '',
        doctor.city ?? '',
        doctor.state ?? '',
      ].some(value => value.toLowerCase().includes(term))

      return matchesTab && matchesSearch
    })
  }, [doctors, doctorTab, doctorSearch])

  // FILTER HOSPITALS
  const filteredHospitals = useMemo(() => {
    const term = hospitalSearch.trim().toLowerCase()

    if (!term) return hospitals

    return hospitals.filter(hospital =>
      [
        hospital.name,
        hospital.city ?? '',
        hospital.state ?? '',
        hospital.email ?? '',
        hospital.phone ?? '',
        hospital.hospital_type ?? '',
      ].some(value => value.toLowerCase().includes(term))
    )
  }, [hospitals, hospitalSearch])

  // ADD OR REMOVE DEMO DOCTORS
  const manageDemoDoctors = async (action: DemoAction) => {
    if (demoLoading) return

    if (action === 'remove') {
      const confirmed = window.confirm(
        'Remove all active demo doctor profiles from public listings? Real doctor profiles will not be affected.'
      )

      if (!confirmed) return
    }

    setDemoLoading(true)
    setError('')
    setNotice('')

    try {
      const { data, error: functionError } =
        await supabase.functions.invoke(
          'admin-manage-demo-doctors',
          {
            body: { action },
          }
        )

      if (functionError) {
        throw new Error(
          functionError.message || 'Demo doctor management failed.'
        )
      }

      if (!data || data.error) {
        throw new Error(
          data?.error || 'Unexpected server response.'
        )
      }

      if (action === 'add') {
        setNotice(
          data.added > 0
            ? `${data.added} fictional demo doctor profiles added.`
            : 'Active demo doctor profiles already exist.'
        )
      } else {
        setNotice(
          `${data.removed ?? 0} demo doctor profiles removed from public listings.`
        )
      }

      await loadDoctors()
    } catch (err: unknown) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to manage demo doctors.'
      )
    } finally {
      setDemoLoading(false)
    }
  }

  // UPDATE PATIENT STATUS
  const updatePatientStatus = async (
    patient: Patient,
    newStatus: 'active' | 'suspended'
  ) => {
    let reason: string | null = null

    if (newStatus === 'suspended') {
      reason = window.prompt(
        `Enter a reason for suspending ${patient.full_name || 'this patient'}:`
      )

      if (reason === null) return

      if (!reason.trim()) {
        setError('Please enter a suspension reason.')
        return
      }
    } else {
      const confirmed = window.confirm(
        `Restore access for ${patient.full_name || 'this patient'}?`
      )

      if (!confirmed) return
    }

    setUpdatingId(patient.id)
    setError('')
    setNotice('')

    try {
      const { error: updateError } = await supabase.rpc(
        'admin_update_patient_status',
        {
          p_target_user_id: patient.id,
          p_new_status: newStatus,
          p_reason: reason,
        }
      )

      if (updateError) throw updateError

      setNotice(
        newStatus === 'suspended'
          ? 'Patient account suspended.'
          : 'Patient account restored.'
      )

      await loadPatients()
    } catch (err: unknown) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update patient status.'
      )
    } finally {
      setUpdatingId(null)
    }
  }

  // REVIEW REAL DOCTOR APPLICATIONS
  const reviewDoctor = async (
    doctor: Doctor,
    decision: 'approved' | 'rejected'
  ) => {
    if (doctor.is_demo) {
      setError('Demo profiles cannot be reviewed as real applications.')
      return
    }

    const action = decision === 'approved' ? 'approve' : 'reject'

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${doctor.full_name}'s application?`
    )

    if (!confirmed) return

    setReviewingId(doctor.id)
    setError('')
    setNotice('')

    try {
      const { error: reviewError } = await supabase.rpc(
        'admin_review_doctor',
        {
          p_doctor_id: doctor.id,
          p_decision: decision,
        }
      )

      if (reviewError) throw reviewError

      setNotice(
        decision === 'approved'
          ? `${doctor.full_name}'s application approved.`
          : `${doctor.full_name}'s application rejected.`
      )

      await loadDoctors()
    } catch (err: unknown) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to review doctor application.'
      )
    } finally {
      setReviewingId(null)
    }
  }

  const isRefreshing =
    loading || doctorLoading || hospitalLoading || demoLoading

  return (
    <main className="admin-dashboard">

      {/* HEADER */}

      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">
            <ShieldCheck size={15} />
            YDHYA SUPER ADMIN
          </span>

          <h1>Admin Overview</h1>

          <p>
            Monitor your healthcare platform and manage its users.
          </p>

          {lastUpdated && (
            <small className="admin-last-updated">
              Last refreshed: {lastUpdated.toLocaleTimeString('en-IN')}
            </small>
          )}
        </div>

        <button
          className="admin-refresh"
          type="button"
          onClick={() => void refreshAll()}
          disabled={isRefreshing}
        >
          <RefreshCw
            size={16}
            className={isRefreshing ? 'admin-spinner' : ''}
          />
          {isRefreshing ? 'Refreshing...' : 'Refresh Data'}
        </button>
      </header>

      {/* NOTIFICATIONS */}

      {error && (
        <div className="admin-message error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="admin-message success" role="status">
          <CheckCircle size={18} />
          <span>{notice}</span>
        </div>
      )}

      {/* ANALYTICS */}

      <section className="admin-analytics">

        <div className="admin-analytics-heading">
          <div>
            <span className="admin-eyebrow">
              <Activity size={15} />
              PLATFORM ANALYTICS
            </span>

            <h2>YDHYA at a glance</h2>

            <p>
              Registration and account statistics from your database.
            </p>
          </div>

          <span className="admin-data-label">
            <span className="admin-live-dot" />
            DATABASE RECORDS
          </span>
        </div>

        <div className="admin-analytics-grid">

          <article className="admin-analytics-card">
            <div className="admin-analytics-card-top">
              <span>Registered Profiles</span>
              <div className="analytics-icon blue">
                <Users size={21} />
              </div>
            </div>

            <strong>{loading ? '—' : patients.length}</strong>
            <small>Profiles in the profiles table</small>
          </article>

          <article className="admin-analytics-card">
            <div className="admin-analytics-card-top">
              <span>Active Patients</span>
              <div className="analytics-icon green">
                <UserCheck size={21} />
              </div>
            </div>

            <strong>{loading ? '—' : activeCount}</strong>
            <small>Accounts marked active</small>
          </article>

          <article className="admin-analytics-card">
            <div className="admin-analytics-card-top">
              <span>Doctor Profiles</span>
              <div className="analytics-icon purple">
                <Stethoscope size={21} />
              </div>
            </div>

            <strong>{doctorLoading ? '—' : realDoctors.length}</strong>
            <small>Excluding fictional demo profiles</small>
          </article>

          <article className="admin-analytics-card">
            <div className="admin-analytics-card-top">
              <span>Active Approved Doctors</span>
              <div className="analytics-icon teal">
                <ShieldCheck size={21} />
              </div>
            </div>

            <strong>{doctorLoading ? '—' : activeDoctorCount}</strong>
            <small>Approved and active profiles</small>
          </article>

        </div>

        {/* HOSPITAL SUMMARY */}

        <div className="admin-registration-summary">

          <article>
            <div className="summary-icon">
              <Activity size={18} />
            </div>
            <span>Total Hospitals</span>
            <strong>
              {hospitalLoading ? '—' : totalHospitalCount}
            </strong>
          </article>

          <article>
            <div className="summary-icon">
              <CheckCircle size={18} />
            </div>
            <span>Approved Hospitals</span>
            <strong>
              {hospitalLoading ? '—' : approvedHospitalCount}
            </strong>
          </article>

          <article>
            <div className="summary-icon">
              <Clock3 size={18} />
            </div>
            <span>Pending Hospitals</span>
            <strong>
              {hospitalLoading ? '—' : pendingHospitalCount}
            </strong>
          </article>

          <article>
            <div className="summary-icon">
              <XCircle size={18} />
            </div>
            <span>Rejected Hospitals</span>
            <strong>
              {hospitalLoading ? '—' : rejectedHospitalCount}
            </strong>
          </article>

        </div>

        {/* REGISTRATION SUMMARY */}

        <div className="admin-registration-summary">

          <article>
            <div className="summary-icon">
              <CalendarDays size={18} />
            </div>
            <span>New registrations today</span>
            <strong>{loading ? '—' : analytics.registrationsToday}</strong>
          </article>

          <article>
            <div className="summary-icon">
              <TrendingUp size={18} />
            </div>
            <span>Registrations this month</span>
            <strong>{loading ? '—' : analytics.registrationsThisMonth}</strong>
          </article>

          <article>
            <div className="summary-icon">
              <Clock3 size={18} />
            </div>
            <span>Pending doctor applications</span>
            <strong>{doctorLoading ? '—' : pendingCount}</strong>
          </article>

          <article>
            <div className="summary-icon">
              <UserX size={18} />
            </div>
            <span>Suspended patient accounts</span>
            <strong>{loading ? '—' : suspendedCount}</strong>
          </article>

        </div>

        {/* REGISTRATION GRAPHS */}

        <div className="admin-chart-grid">

          <section className="admin-chart-card">
            <div className="admin-chart-heading">
              <div>
                <h3>Registration Activity</h3>
                <p>New patient profiles over the last 7 days</p>
              </div>

              <span className="admin-chart-period">7 DAYS</span>
            </div>

            {loading ? (
              <div className="admin-chart-loading">
                <RefreshCw size={20} className="admin-spinner" />
                Loading analytics...
              </div>
            ) : (
              <div className="admin-bar-chart">
                {analytics.weeklyData.map(item => (
                  <div className="admin-bar-item" key={item.date}>
                    <strong>{item.count}</strong>

                    <div className="admin-bar-track">
                      <div
                        className="admin-bar-fill"
                        style={{
                          height: `${
                            item.count === 0
                              ? 0
                              : Math.max(
                                  (item.count / analytics.maxWeekly) * 100,
                                  5
                                )
                          }%`,
                        }}
                      />
                    </div>

                    <span>{item.label}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="admin-chart-card">
            <div className="admin-chart-heading">
              <div>
                <h3>Monthly Registration Growth</h3>
                <p>Patient profiles registered over 6 months</p>
              </div>

              <span className="admin-chart-period">6 MONTHS</span>
            </div>

            {loading ? (
              <div className="admin-chart-loading">
                <RefreshCw size={20} className="admin-spinner" />
                Loading analytics...
              </div>
            ) : (
              <div className="admin-monthly-chart">
                {analytics.monthlyData.map((item, index) => (
                  <div
                    className="admin-month-row"
                    key={`${item.label}-${index}`}
                  >
                    <span>{item.label}</span>

                    <div className="admin-month-track">
                      <div
                        className="admin-month-fill"
                        style={{
                          width: `${
                            (item.count / analytics.maxMonthly) * 100
                          }%`,
                        }}
                      />
                    </div>

                    <strong>{item.count}</strong>
                  </div>
                ))}
              </div>
            )}
          </section>

        </div>

        {/* DOCTOR ANALYTICS */}

        <section className="admin-chart-card admin-doctor-overview">
          <div className="admin-chart-heading">
            <div>
              <h3>Doctor Application Overview</h3>
              <p>Real doctor profiles by review status</p>
            </div>
          </div>

          <div className="admin-doctor-distribution">

            <div>
              <span className="distribution-dot pending-dot" />
              <span>Pending</span>
              <strong>{doctorLoading ? '—' : pendingCount}</strong>
            </div>

            <div>
              <span className="distribution-dot approved-dot" />
              <span>Approved</span>
              <strong>{doctorLoading ? '—' : approvedCount}</strong>
            </div>

            <div>
              <span className="distribution-dot rejected-dot" />
              <span>Rejected</span>
              <strong>{doctorLoading ? '—' : rejectedCount}</strong>
            </div>

          </div>

          <p className="admin-chart-footnote">
            Demo profiles are excluded from doctor application statistics.
          </p>
        </section>

      </section>

      {/* HOSPITAL MANAGEMENT */}

      <section className="admin-hospital-section">
        <div className="admin-section-heading">
          <div>
            <span className="admin-eyebrow">
              <ShieldCheck size={15} />
              HOSPITAL NETWORK
            </span>

            <h2>Hospital Management</h2>

            <p>
              Monitor registered hospitals and their verification details.
            </p>
          </div>
        </div>

        <div className="admin-stats">
          <div className="admin-stat-card">
            <div className="admin-stat-icon total">
              <Activity size={22} />
            </div>
            <span>Total Hospitals</span>
            <strong>
              {hospitalLoading ? '—' : totalHospitalCount}
            </strong>
          </div>

          <div className="admin-stat-card">
            <div className="admin-stat-icon active">
              <CheckCircle size={22} />
            </div>
            <span>Approved Hospitals</span>
            <strong>
              {hospitalLoading ? '—' : approvedHospitalCount}
            </strong>
          </div>

          <div className="admin-stat-card">
            <div className="admin-stat-icon suspended">
              <Clock3 size={22} />
            </div>
            <span>Pending Hospitals</span>
            <strong>
              {hospitalLoading ? '—' : pendingHospitalCount}
            </strong>
          </div>
        </div>

        <div className="admin-patient-panel">
          <div className="admin-panel-header">
            <div>
              <h2>Registered Hospitals</h2>
              <p>Hospitals registered on the YDHYA platform.</p>
            </div>

            <span className="admin-total-label">
              {filteredHospitals.length} records
            </span>
          </div>

          <div className="admin-search">
            <Search size={19} />

            <input
              type="search"
              placeholder="Search hospital, city, state or phone..."
              value={hospitalSearch}
              onChange={event => setHospitalSearch(event.target.value)}
            />
          </div>

          {hospitalLoading ? (
            <div className="admin-empty">
              <RefreshCw size={26} className="admin-spinner" />
              <p>Loading hospitals...</p>
            </div>
          ) : filteredHospitals.length === 0 ? (
            <div className="admin-empty">
              <Activity size={30} />
              <strong>No hospitals found</strong>
              <p>
                {hospitalSearch
                  ? 'Try another search term.'
                  : 'Registered hospitals will appear here.'}
              </p>
            </div>
          ) : (
            <div className="admin-hospital-list">
              {filteredHospitals.map(hospital => (
                <article
                  className="admin-hospital-card"
                  key={hospital.id}
                >
                  <div className="admin-hospital-header">
                    <div>
                      <h3>{hospital.name}</h3>
                      <p>
                        {hospital.hospital_type || 'Hospital'}
                      </p>
                    </div>

                    <span
                      className={`admin-status ${hospital.verification_status.toLowerCase()}`}
                    >
                      {hospital.verification_status}
                    </span>
                  </div>

                  <div className="admin-hospital-details">
                    <div>
                      <MapPin size={16} />
                      <span>
                        {[hospital.city, hospital.state]
                          .filter(Boolean)
                          .join(', ') || 'Location unavailable'}
                      </span>
                    </div>

                    <div>
                      <Users size={16} />
                      <span>{hospital.doctor_count} Doctors</span>
                    </div>

                    <div>
                      <Activity size={16} />
                      <span>{hospital.department_count} Departments</span>
                    </div>

                    <div>
                      <CheckCircle size={16} />
                      <span>{hospital.bed_count} Beds</span>
                    </div>

                    <div>
                      <ShieldCheck size={16} />
                      <span>{hospital.document_count} Documents</span>
                    </div>
                  </div>

                  <div className="admin-hospital-contact">
                    <p>Email: {hospital.email || 'Not provided'}</p>
                    <p>Phone: {hospital.phone || 'Not provided'}</p>
                    <p>Registered: {formatDate(hospital.created_at)}</p>
                  </div>

                  <div className="admin-hospital-footer">
                    <span>
                      {hospital.is_active ? 'Active' : 'Inactive'}
                    </span>

                    <small>
                      ID: {hospital.id.slice(0, 8)}...
                    </small>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* DEMO DOCTOR MANAGEMENT */}

      <section className="admin-demo-section">
        <div className="admin-section-heading">
          <div>
            <span className="admin-eyebrow">
              <FlaskConical size={15} />
              DEMONSTRATION DATA
            </span>

            <h2>Demo Doctor Management</h2>

            <p>
              Manage fictional profiles for interface demonstrations.
            </p>
          </div>
        </div>

        <div className="admin-demo-panel">
          <div className="admin-demo-information">
            <div className="admin-demo-icon">
              <FlaskConical size={25} />
            </div>

            <div>
              <h3>Fictional Doctor Profiles</h3>

              <p>
                These profiles are for interface testing and demonstrations
                only. They do not represent real medical professionals and
                must not be used for actual consultations.
              </p>
            </div>
          </div>

          <div className="admin-demo-counts">
            <div>
              <span>Active demo profiles</span>
              <strong>{activeDemoCount}</strong>
            </div>

            <div>
              <span>Total demo records</span>
              <strong>{totalDemoCount}</strong>
            </div>
          </div>

          <div className="admin-demo-actions">
            <button
              type="button"
              className="admin-action restore"
              disabled={demoLoading}
              onClick={() => void manageDemoDoctors('add')}
            >
              {demoLoading ? (
                <RefreshCw size={16} className="admin-spinner" />
              ) : (
                <UserCheck size={16} />
              )}
              {demoLoading ? 'Processing...' : 'Add Demo Doctors'}
            </button>

            <button
              type="button"
              className="admin-action suspend"
              disabled={demoLoading || activeDemoCount === 0}
              onClick={() => void manageDemoDoctors('remove')}
            >
              <UserMinus size={16} />
              Remove All Demo Doctors
            </button>
          </div>

          <div className="admin-demo-warning">
            <AlertCircle size={17} />
            DEMO PROFILES ARE FICTIONAL — NOT REAL DOCTORS.
          </div>
        </div>
      </section>

      {/* DOCTOR APPLICATIONS */}

      <section className="admin-doctor-section">
        <div className="admin-section-heading">
          <div>
            <span className="admin-eyebrow">
              <Stethoscope size={15} />
              MEDICAL PROFESSIONALS
            </span>

            <h2>Doctor Applications</h2>

            <p>Review and manage doctors registering with YDHYA.</p>
          </div>
        </div>

        <div className="admin-doctor-stats">
          <button
            type="button"
            className={`admin-doctor-stat ${doctorTab === 'pending' ? 'selected' : ''}`}
            onClick={() => setDoctorTab('pending')}
          >
            <Clock3 size={21} />
            <span>Pending</span>
            <strong>{pendingCount}</strong>
          </button>

          <button
            type="button"
            className={`admin-doctor-stat ${doctorTab === 'approved' ? 'selected' : ''}`}
            onClick={() => setDoctorTab('approved')}
          >
            <UserCheck size={21} />
            <span>Approved</span>
            <strong>{approvedCount}</strong>
          </button>

          <button
            type="button"
            className={`admin-doctor-stat ${doctorTab === 'rejected' ? 'selected' : ''}`}
            onClick={() => setDoctorTab('rejected')}
          >
            <XCircle size={21} />
            <span>Rejected</span>
            <strong>{rejectedCount}</strong>
          </button>
        </div>

        <div className="admin-doctor-panel">
          <div className="admin-panel-header">
            <div>
              <h2>
                {doctorTab === 'pending'
                  ? 'Pending Applications'
                  : doctorTab === 'approved'
                    ? 'Approved Doctors'
                    : 'Rejected Applications'}
              </h2>

              <p>
                Doctor profiles submitted through the registration portal.
              </p>
            </div>

            <span className="admin-total-label">
              {filteredDoctors.length} records
            </span>
          </div>

          <div className="admin-search">
            <Search size={19} />

            <input
              type="search"
              placeholder="Search doctor, specialty, hospital or city..."
              value={doctorSearch}
              onChange={event => setDoctorSearch(event.target.value)}
            />
          </div>

          {doctorLoading ? (
            <div className="admin-empty">
              <RefreshCw className="admin-spinner" size={26} />
              <p>Loading doctor applications...</p>
            </div>
          ) : filteredDoctors.length === 0 ? (
            <div className="admin-empty">
              <Stethoscope size={30} />
              <strong>No applications found</strong>
              <p>
                {doctorSearch
                  ? 'Try another search term.'
                  : `Doctor applications with ${doctorTab} status will appear here.`}
              </p>
            </div>
          ) : (
            <div className="admin-doctor-list">
              {filteredDoctors.map(doctor => (
                <article
                  className={`admin-doctor-card ${doctor.is_demo ? 'admin-demo-doctor-card' : ''}`}
                  key={doctor.id}
                >
                  <div className="admin-doctor-card-header">
                    <div className="admin-doctor-avatar">
                      <Stethoscope size={23} />
                    </div>

                    <div className="admin-doctor-main">
                      <h3>{doctor.full_name}</h3>
                      <p>{doctor.department}</p>

                      {doctor.is_demo && (
                        <span className="admin-demo-badge">
                          <FlaskConical size={13} />
                          DEMO — NOT A REAL DOCTOR
                        </span>
                      )}

                      <span className={`admin-status ${doctor.review_status}`}>
                        {doctor.review_status}
                      </span>
                    </div>
                  </div>

                  <div className="admin-doctor-details">
                    <div>
                      <GraduationCap size={16} />
                      <span>
                        {doctor.qualification || 'Qualification not provided'}
                      </span>
                    </div>

                    <div>
                      <Stethoscope size={16} />
                      <span>
                        {doctor.experience_years ?? 0} years experience
                      </span>
                    </div>

                    <div>
                      <MapPin size={16} />
                      <span>
                        {[doctor.hospital_name, doctor.city, doctor.state]
                          .filter(Boolean)
                          .join(', ') || 'Hospital/location not provided'}
                      </span>
                    </div>

                    <div>
                      <IndianRupee size={16} />
                      <span>
                        {doctor.consultation_fee != null
                          ? `₹${doctor.consultation_fee} consultation fee`
                          : 'Fee not provided'}
                      </span>
                    </div>
                  </div>

                  {doctor.consultation_mode?.length ? (
                    <p className="admin-doctor-meta">
                      Consultation: {doctor.consultation_mode.join(', ')}
                    </p>
                  ) : null}

                  {doctor.languages?.length ? (
                    <p className="admin-doctor-meta">
                      Languages: {doctor.languages.join(', ')}
                    </p>
                  ) : null}

                  {doctor.bio && (
                    <p className="admin-doctor-bio">{doctor.bio}</p>
                  )}

                  {doctor.is_demo && (
                    <div className="admin-demo-warning">
                      <AlertCircle size={16} />
                      FICTIONAL PROFILE. NOT AVAILABLE FOR REAL MEDICAL CARE.
                    </div>
                  )}

                  <p className="admin-doctor-date">
                    Submitted: {formatDate(doctor.created_at)}
                  </p>

                  {doctorTab === 'pending' && !doctor.is_demo && (
                    <div className="admin-doctor-actions">
                      <button
                        type="button"
                        className="admin-action restore"
                        disabled={reviewingId === doctor.id}
                        onClick={() => void reviewDoctor(doctor, 'approved')}
                      >
                        <CheckCircle size={16} />
                        {reviewingId === doctor.id
                          ? 'Processing...'
                          : 'Approve'}
                      </button>

                      <button
                        type="button"
                        className="admin-action suspend"
                        disabled={reviewingId === doctor.id}
                        onClick={() => void reviewDoctor(doctor, 'rejected')}
                      >
                        <XCircle size={16} />
                        Reject
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* PATIENT MANAGEMENT */}

      <section className="admin-patient-section">
        <div className="admin-section-heading">
          <div>
            <span className="admin-eyebrow">
              <Users size={15} />
              PATIENT ACCOUNTS
            </span>

            <h2>Patient Management</h2>

            <p>
              View registered patient profiles and manage account status.
            </p>
          </div>
        </div>

        <div className="admin-stats">
          <div className="admin-stat-card">
            <div className="admin-stat-icon total">
              <Users size={22} />
            </div>
            <span>Total Patients</span>
            <strong>{patients.length}</strong>
          </div>

          <div className="admin-stat-card">
            <div className="admin-stat-icon active">
              <UserCheck size={22} />
            </div>
            <span>Active Accounts</span>
            <strong>{activeCount}</strong>
          </div>

          <div className="admin-stat-card">
            <div className="admin-stat-icon suspended">
              <UserX size={22} />
            </div>
            <span>Suspended Accounts</span>
            <strong>{suspendedCount}</strong>
          </div>
        </div>

        <div className="admin-patient-panel">
          <div className="admin-panel-header">
            <div>
              <h2>Registered Patients</h2>
              <p>Patient accounts stored in your YDHYA database.</p>
            </div>

            <span className="admin-total-label">
              {filteredPatients.length} records
            </span>
          </div>

          <div className="admin-search">
            <Search size={19} />

            <input
              type="search"
              placeholder="Search by patient name, phone or ID..."
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
          </div>

          {loading ? (
            <div className="admin-empty">
              <RefreshCw className="admin-spinner" size={26} />
              <p>Loading patient records...</p>
            </div>
          ) : filteredPatients.length === 0 ? (
            <div className="admin-empty">
              <Users size={30} />
              <strong>No patients found</strong>
              <p>
                {search
                  ? 'Try another search term.'
                  : 'Registered patient profiles will appear here.'}
              </p>
            </div>
          ) : (
            <div className="admin-table-wrapper">
              <table className="admin-patient-table">
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Phone</th>
                    <th>Registered</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredPatients.map(patient => (
                    <tr key={patient.id}>
                      <td>
                        <div className="admin-patient-name">
                          <div className="admin-patient-avatar">
                            {(patient.full_name || 'P')
                              .charAt(0)
                              .toUpperCase()}
                          </div>

                          <div>
                            <strong>
                              {patient.full_name || 'Unnamed Patient'}
                            </strong>
                            <small>ID: {patient.id.slice(0, 8)}...</small>
                          </div>
                        </div>
                      </td>

                      <td>{patient.phone || 'Not provided'}</td>

                      <td>{formatDate(patient.created_at)}</td>

                      <td>
                        <span
                          className={`admin-status ${patient.account_status}`}
                        >
                          {patient.account_status}
                        </span>
                      </td>

                      <td>
                        {patient.account_status === 'active' ? (
                          <button
                            type="button"
                            className="admin-action suspend"
                            disabled={updatingId === patient.id}
                            onClick={() =>
                              void updatePatientStatus(patient, 'suspended')
                            }
                          >
                            <Ban size={15} />
                            {updatingId === patient.id
                              ? 'Updating...'
                              : 'Suspend'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="admin-action restore"
                            disabled={updatingId === patient.id}
                            onClick={() =>
                              void updatePatientStatus(patient, 'active')
                            }
                          >
                            <CheckCircle size={15} />
                            {updatingId === patient.id
                              ? 'Updating...'
                              : 'Restore'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* SECURITY NOTE */}

      <footer className="admin-security-note">
        <ShieldCheck size={17} />
        <span>
          Administrative actions use your protected Supabase RPC functions
          and database policies. Patient suspension updates account status
          metadata; it does not automatically revoke existing sessions.
        </span>
      </footer>

    </main>
  )
}
