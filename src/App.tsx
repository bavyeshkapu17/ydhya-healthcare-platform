
import { useEffect, useState } from 'react'
import type { User as SupabaseUser } from '@supabase/supabase-js'
import { useTranslation } from 'react-i18next'

import {
  LayoutDashboard,
  Stethoscope,
  FileText,
  Users,
  Activity,
  Image,
  CalendarDays,
  BedDouble,
  Pill,
  SettingsIcon,
  HeartPulse,
  ShieldCheck,
  ArrowUpRight,
  Menu,
  X,
  MessageCircle,
  ChevronRight,
  LogOut,
  ClipboardList,
  UserRound,
  Siren,
  Phone,
  Bell,
} from 'lucide-react'

import { supabase } from './lib/supabase'
import HomePage from './Homepage'
import AuthPage from './AuthPage'
import AdminDashboard from './AdminDashboard'
import PatientProfile from './PatientProfile'
import PatientHealthRecords from './PatientHealthRecords'
import DoctorDirectory from './DoctorDirectory'
import DoctorDashboard from './DoctorDashboard'
import Appointments from './Appointments'
import MedicineReminders from './MedicineReminders'
import ConsultationHistory from './ConsultationHistory'
import Notifications from './Notifications'
import AIHealthAssistant from './AIHealthAssistant'
import SymptomAssessment from './SymptomAssessment'
import EmergencyAssistance from './EmergencyAssistance'
import EmergencyContacts from './EmergencyContacts'
import PushNotificationSettings from './PushNotificationSettings'
import PatientOverview from './PatientOverview'
import HSPLPortal from './HSPLPortal'
import BedBookingPage from './components/BedBookingPage'
import Settings from './Settings'

import HealthWellnessTracker from './HealthWellnessTracker'
import FamilyHealthManagement from './FamilyHealthManagement'
import FamilyMedicalRecords from './FamilyMedicalRecords'
import FamilyHealthTimeline from './FamilyHealthTimeline'
import HealthAnalyticsDashboard from './HealthAnalyticsDashboard'
import HealthGoalsTracker from './HealthGoalsTracker'
import HealthReportExport from './HealthReportExport'

import './App.css'

const navigation = [
  { title: 'Overview', label: 'Overview', icon: LayoutDashboard, section: 'Main' },
  { title: 'AI Health Assistant', label: 'AI', icon: MessageCircle, section: 'Main' },
  { title: 'Symptom Assessment', label: 'Symptoms', icon: HeartPulse, section: 'Main' },
  { title: 'Medical Reports', label: 'MedicalReports', icon: FileText, section: 'Main' },
  { title: 'Image Assessment', label: 'ImageAssessment', icon: Image, section: 'Main' },

  { title: 'Doctors', label: 'Doctors', icon: Stethoscope, section: 'Care' },
  { title: 'Appointments', label: 'Appointments', icon: CalendarDays, section: 'Care' },
  { title: 'Room Booking', label: 'RoomBooking', icon: BedDouble, section: 'Care' },
  { title: 'My Consultations', label: 'Consultations', icon: ClipboardList, section: 'Care' },
  { title: 'Patient Profile', label: 'PatientProfile', icon: UserRound, section: 'Care' },
  { title: 'Emergency Assistance', label: 'Emergency', icon: Siren, section: 'Care' },
  { title: 'Emergency Contacts', label: 'EmergencyContacts', icon: Phone, section: 'Care' },
  { title: 'Health Records', label: 'HealthRecords', icon: ClipboardList, section: 'Care' },
  { title: 'Medications', label: 'Medications', icon: Pill, section: 'Care' },
  { title: 'Health & Wellness', label: 'Wellness', icon: HeartPulse, section: 'Care' },
  { title: 'Family Health', label: 'FamilyHealth', icon: Users, section: 'Care' },
  { title: 'Family Medical Records', label: 'FamilyRecords', icon: FileText, section: 'Care' },
  { title: 'Family Health Timeline', label: 'FamilyTimeline', icon: Activity, section: 'Care' },
  { title: 'Health Analytics', label: 'Analytics', icon: Activity, section: 'Care' },
  { title: 'Health Goals', label: 'HealthGoals', icon: Activity, section: 'Care' },
  { title: 'Health Report', label: 'HealthReport', icon: FileText, section: 'Care' },

  { title: 'Doctor Dashboard', label: 'DoctorDashboard', icon: Stethoscope, section: 'Account' },
  { title: 'Admin Dashboard', label: 'AdminDashboard', icon: ShieldCheck, section: 'Account' },
  { title: 'Push Notifications', label: 'PushNotifications', icon: Bell, section: 'Account' },
  { title: 'Settings', label: 'Settings', icon: SettingsIcon, section: 'Account' },
]

const descriptions: Record<string, string> = {
  'AI Health Assistant':
    'Get general health information and guidance from the YDHYA assistant.',
  'Symptom Assessment':
    'Record your symptoms and receive an informational assessment.',
  'Medical Reports':
    'Upload and understand your medical reports and laboratory results.',
  'Image Assessment':
    'Submit an image for analysis of visible features.',
  Doctors:
    'Explore medical specialties and doctor profiles.',
  Appointments:
    'Manage your consultation requests and appointments.',
  'Room Booking':
    'Browse approved hospitals, available rooms and beds, and manage your room bookings.',
  'My Consultations':
    'View your online and in-person consultations, doctor notes and follow-ups.',
  'Health Records':
    'Securely organize your prescriptions, lab reports, scans and medical documents.',
  'Patient Profile':
    'View and update your personal health profile.',
  'Emergency Assistance':
    'Access emergency helplines and create SOS assistance requests.',
  'Emergency Contacts':
    'Add, edit and manage your trusted emergency contacts.',
  Medications:
    'Manage medication schedules and reminders.',
  'Health & Wellness':
    'Track daily wellness habits, personal goals and progress.',
  'Doctor Dashboard':
    'Manage your professional profile and verification status.',
  'Admin Dashboard':
    'Platform administration and management.',
  'Push Notifications':
    'Manage YDHYA background notifications on your devices.',
  Settings:
    'Manage your profile, preferences and privacy.',
}

const STORAGE_KEY = 'ydhya_active_page'

function savePage(page: string) {
  try {
    localStorage.setItem(STORAGE_KEY, page)
  } catch (error) {
    console.error('Unable to save current YDHYA page:', error)
  }
}

function getSavedPage(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) || 'Overview'
  } catch {
    return 'Overview'
  }
}

function clearSavedPage() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage may be unavailable.
  }
}

function getPermittedSavedPage(
  page: string,
  admin: boolean,
  doctor: boolean
): string {
  const validPages = navigation.map(item => item.title)

  if (!validPages.includes(page)) {
    return 'Overview'
  }

  if (page === 'Admin Dashboard' && !admin) {
    return 'Overview'
  }

  if (page === 'Doctor Dashboard' && !doctor) {
    return 'Overview'
  }

  if (
    (page === 'Appointments' || page === 'My Consultations') &&
    (admin || doctor)
  ) {
    return 'Overview'
  }

  return page
}

function MainApp() {
  const { t } = useTranslation()

  const [user, setUser] = useState<SupabaseUser | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [accessLoading, setAccessLoading] = useState(false)

  const [isSuperAdmin, setIsSuperAdmin] = useState(false)
  const [isDoctor, setIsDoctor] = useState(false)

  const [patientName, setPatientName] = useState('')
  const [active, setActive] = useState(() => getSavedPage())

  const [mobileOpen, setMobileOpen] = useState(false)
  const [showAuth, setShowAuth] = useState(false)

  useEffect(() => {
    savePage(active)
  }, [active])

  useEffect(() => {
    let mounted = true
    let accessInitialized = false

    const loadAccess = async (currentUser: SupabaseUser) => {
      if (!mounted) return

      setAccessLoading(true)

      const metadataName =
        currentUser.user_metadata?.full_name ||
        currentUser.user_metadata?.name ||
        currentUser.user_metadata?.display_name ||
        ''

      setPatientName(
        metadataName || currentUser.email?.split('@')[0] || 'Patient'
      )

      try {
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', currentUser.id)
          .maybeSingle()

        if (profileError) {
          console.error('Patient name loading failed:', profileError)
        }

        if (mounted && profile?.full_name?.trim()) {
          setPatientName(profile.full_name.trim())
        }

        const { data: adminResult, error: adminError } =
          await supabase.rpc('is_super_admin')

        if (adminError) throw adminError

        const admin = adminResult === true

        const { data: roleRows, error: roleError } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', currentUser.id)

        if (roleError) throw roleError

        const doctor =
          !admin && (roleRows || []).some(row => row.role === 'doctor')

        if (!mounted) return

        setIsSuperAdmin(admin)
        setIsDoctor(doctor)

        if (!accessInitialized) {
          const restoredPage = getPermittedSavedPage(
            getSavedPage(),
            admin,
            doctor
          )

          setActive(restoredPage)
          savePage(restoredPage)

          accessInitialized = true
        }
      } catch (error) {
        console.error('YDHYA access verification failed:', error)

        if (mounted) {
          setIsSuperAdmin(false)
          setIsDoctor(false)

          if (!accessInitialized) {
            setActive(getSavedPage())
            accessInitialized = true
          }
        }
      } finally {
        if (mounted) {
          setAccessLoading(false)
          setAuthLoading(false)
        }
      }
    }

    const checkSession = async () => {
      const { data, error } = await supabase.auth.getSession()

      if (error) {
        console.error('Session check failed:', error)
      }

      if (!mounted) return

      const currentUser = data.session?.user ?? null
      setUser(currentUser)

      if (currentUser) {
        await loadAccess(currentUser)
      } else {
        setAuthLoading(false)
      }
    }

    void checkSession()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return

      const currentUser = session?.user ?? null
      setUser(currentUser)

      if (currentUser) {
        void loadAccess(currentUser)
      } else {
        setPatientName('')
        setIsSuperAdmin(false)
        setIsDoctor(false)

        setActive('Overview')
        clearSavedPage()

        accessInitialized = false

        setAccessLoading(false)
        setAuthLoading(false)
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut()

    if (error) {
      console.error('Sign out failed:', error)
      alert('Unable to sign out. Please try again.')
    }
  }

  const selectPage = (page: string) => {
    if (page === 'Admin Dashboard' && !isSuperAdmin) return
    if (page === 'Doctor Dashboard' && !isDoctor) return

    if (
      (page === 'Appointments' || page === 'My Consultations') &&
      (isDoctor || isSuperAdmin)
    ) {
      return
    }

    setActive(page)
    savePage(page)
    setMobileOpen(false)
  }

  const displayName = isSuperAdmin
    ? "Bavyesh's Admin"
    : patientName || (isDoctor ? 'Doctor' : 'Patient')

  const avatarLetter = isSuperAdmin
    ? 'B'
    : (patientName.trim().charAt(0).toUpperCase() || 'P')

  if (authLoading) {
    return (
      <div className="app-loading-screen">
        <div className="app-loading-container">
          <div className="app-brand">
            <HeartPulse size={30} />
            <h2>Bavyesh's YDHYA</h2>
          </div>
          <p>Loading your secure YDHYA workspace...</p>
        </div>
      </div>
    )
  }

  if (!user && !showAuth) {
    return (
      <HomePage
        onGetStarted={() => {
          setShowAuth(true)
        }}
      />
    )
  }

  if (!user && showAuth) {
    return (
      <AuthPage
        onBack={() => setShowAuth(false)}
        onSuccess={() => {}}
      />
    )
  }

  if (accessLoading) {
    return (
      <div className="app-loading-screen">
        <div className="app-loading-container">
          <HeartPulse size={30} />
          <h2>Verifying your YDHYA access...</h2>
        </div>
      </div>
    )
  }

  return (
    <div className="app-shell">
      {mobileOpen && (
        <button
          className="mobile-overlay"
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
        />
      )}

      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-icon">
            <HeartPulse size={25} />
          </div>

          <div>
            <h2>YDHYA</h2>
            <span>BY BAVYESH</span>
          </div>

          <button
            className="mobile-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
          >
            <X />
          </button>
        </div>

        <div className="sidebar-profile">
          <div className="avatar">{avatarLetter}</div>
          <div>
            <strong>{displayName}</strong>
            <span>
              {isSuperAdmin
                ? 'Super Admin'
                : isDoctor
                  ? 'Doctor workspace'
                  : 'Patient workspace'}
            </span>
          </div>
        </div>

        {['Main', 'Care', 'Account'].map(section => (
          <div className="nav-section" key={section}>
            <p className="nav-heading">{t(`section${section}`)}</p>

            {navigation
              .filter(item => item.section === section)
              .filter(item => {
                if (item.title === 'Admin Dashboard') return isSuperAdmin
                if (item.title === 'Doctor Dashboard') return isDoctor
                return true
              })
              .filter(item => {
                if (isSuperAdmin) {
                  return (
                    item.title === 'Overview' ||
                    item.title === 'Admin Dashboard' ||
                    item.title === 'Push Notifications' ||
                    item.title === 'Settings'
                  )
                }

                if (isDoctor) {
                  return (
                    item.title === 'Overview' ||
                    item.title === 'Doctor Dashboard' ||
                    item.title === 'Doctors' ||
                    item.title === 'Push Notifications' ||
                    item.title === 'Settings'
                  )
                }

                return true
              })
              .map(item => {
                const Icon = item.icon

                return (
                  <button
                    key={item.title}
                    type="button"
                    className={`nav-item ${
                      active === item.title ? 'active' : ''
                    }`}
                    onClick={() => selectPage(item.title)}
                  >
                    <Icon size={20} />
                    <span>{t(item.label)}</span>
                    <ChevronRight size={15} />
                  </button>
                )
              })}
          </div>
        ))}

        <div className="sidebar-bottom">
          <button
            type="button"
            className="nav-item"
            onClick={handleSignOut}
          >
            <LogOut size={18} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button
            className="mobile-menu"
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu />
          </button>

          <div className="topbar-title">
            <h1>{active}</h1>
            <p>{descriptions[active] || 'Welcome to your YDHYA workspace.'}</p>
          </div>

          <div className="topbar-actions">
            {user && <Notifications userId={user.id} />}

            <div className="topbar-user">
              <div className="avatar">{avatarLetter}</div>
              <span>{displayName}</span>
            </div>
          </div>
        </header>

        <section className="page-content">
          {active === 'Admin Dashboard' && isSuperAdmin ? (
            <AdminDashboard />
          ) : active === 'Doctor Dashboard' && isDoctor ? (
            <DoctorDashboard />
          ) : active === 'Room Booking' &&
            !isSuperAdmin &&
            !isDoctor ? (
            <BedBookingPage />
          ) : active === 'Appointments' &&
            !isSuperAdmin &&
            !isDoctor ? (
            <Appointments />
          ) : active === 'Doctors' ? (
            <DoctorDirectory />
          ) : active === 'Medical Reports' ? (
            <PatientProfile />
          ) : active === 'AI Health Assistant' ? (
            <AIHealthAssistant />
          ) : active === 'Symptom Assessment' ? (
            <SymptomAssessment />
          ) : active === 'Emergency Assistance' ? (
            <EmergencyAssistance />
          ) : active === 'Emergency Contacts' ? (
            <EmergencyContacts />
          ) : active === 'Health Records' ? (
            <PatientHealthRecords />
          ) : active === 'My Consultations' ? (
            <ConsultationHistory />
          ) : active === 'Medications' ? (
            <MedicineReminders userId={user!.id} />
          ) : active === 'Notifications' ? (
            <Notifications userId={user!.id} />
          ) : active === 'Settings' ? (
            <Settings userId={user!.id} />
          ) : active === 'Push Notifications' ? (
            <PushNotificationSettings />
          ) : active === 'Overview' ? (
            <PatientOverview
              userId={user!.id}
              patientName={patientName}
              onNavigate={selectPage}
            />
          ) : active === 'Health & Wellness' ? (
            <HealthWellnessTracker userId={user!.id} />
          ) : active === 'Family Health' ? (
            <FamilyHealthManagement />
          ) : active === 'Family Medical Records' ? (
            <FamilyMedicalRecords />
          ) : active === 'Family Health Timeline' ? (
            <FamilyHealthTimeline />
          ) : active === 'Health Analytics' ? (
            <HealthAnalyticsDashboard />
          ) : active === 'Health Goals' ? (
            <HealthGoalsTracker />
          ) : active === 'Health Report' ? (
            <HealthReportExport />
          ) : (
            <div className="module-placeholder">
              <h2>{active} module</h2>
              <p>
                This section is included in the YDHYA platform.
                Its database, forms and backend functions will be
                implemented in upcoming development steps.
              </p>

              <button
                className="primary-button"
                onClick={() => selectPage('Overview')}
              >
                Back to Overview
                <ArrowUpRight size={17} />
              </button>
            </div>
          )}

          <div className="disclaimer">
            <ShieldCheck size={17} />
            <span>
              Patient information will be protected with
              appropriate consent, access controls and
              privacy safeguards.
            </span>
          </div>
        </section>
      </main>
    </div>
  )
}

function App() {
  const currentPath = window.location.pathname

  if (currentPath === '/hspl' || currentPath.startsWith('/hspl/')) {
    return <HSPLPortal />
  }

  if (currentPath === '/book-bed') {
    window.history.replaceState({}, '', '/')
  }

  return <MainApp />
}

export default App
