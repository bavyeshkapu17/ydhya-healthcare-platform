
import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import type { User as SupabaseUser } from '@supabase/supabase-js'

import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  HeartPulse,
  Hospital,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  User,
  UserPlus,
  Activity,
} from 'lucide-react'

import { supabase } from "./lib/supabase";
import HSPLDashboard from './HSPLDashboard'
import HSPLRegistration from './HSPLRegistration'
import './HSPLPortal.css'

type PortalStatus =
  | 'checking'
  | 'signed-out'
  | 'checking-access'
  | 'authorized'
  | 'denied'
  | 'error'
export default function HSPLPortal() {
  const [user, setUser] = useState<SupabaseUser | null>(null)
  const [status, setStatus] = useState<PortalStatus>('checking')
  const [isSuperAdmin, setIsSuperAdmin] = useState(false)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const [showWelcome, setShowWelcome] = useState(true)
  const [showSignup, setShowSignup] = useState(false)

  const [fullName, setFullName] = useState('')
  const [signupEmail, setSignupEmail] = useState('')
  const [signupPassword, setSignupPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showSignupPassword, setShowSignupPassword] = useState(false)
  const [signupLoading, setSignupLoading] = useState(false)

  const [showRegistration, setShowRegistration] = useState(false)

  const [loading, setLoading] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  // ================================================
  // VERIFY HSPL ACCESS
  // ================================================

  const verifyAccess = async (currentUser: SupabaseUser) => {
    setUser(currentUser)
    setStatus('checking-access')
    setError('')

    try {
      const { data: adminResult, error: adminError } =
        await supabase.rpc('is_super_admin')

      if (adminError) throw adminError

      if (adminResult === true) {
        setIsSuperAdmin(true)
        setStatus('authorized')
        return
      }

      const { data: assignments, error: assignmentError } =
        await supabase
          .from('ydhya_hospital_admins')
          .select('hospital_id, role')
          .eq('user_id', currentUser.id)
          .in('role', ['OWNER', 'ADMIN'])

      if (assignmentError) throw assignmentError

      if (assignments && assignments.length > 0) {
        setIsSuperAdmin(false)
        setStatus('authorized')
      } else {
        setIsSuperAdmin(false)
        setStatus('denied')
      }
    } catch (err) {
      console.error('HSPL access verification failed:', err)

      setStatus('error')
      setError(
        'We could not verify your hospital access. Please try again or contact YDHYA support.'
      )
    }
  }

  // ================================================
  // INITIALIZE AUTHENTICATION
  // ================================================

  useEffect(() => {
    let mounted = true

    const initialize = async () => {
      try {
        const { data, error: sessionError } =
          await supabase.auth.getSession()

        if (!mounted) return

        if (sessionError) {
          setStatus('error')
          setError('Unable to check your login session.')
          return
        }

        const currentUser = data.session?.user ?? null

        if (currentUser) {
          await verifyAccess(currentUser)
        } else {
          setStatus('signed-out')
          setShowWelcome(true)
        }
      } catch (err) {
        console.error('HSPL session initialization failed:', err)

        if (mounted) {
          setStatus('error')
          setError('Unable to initialize your HSPL session.')
        }
      }
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted || event === 'INITIAL_SESSION') return

      const currentUser = session?.user ?? null

      if (currentUser) {
        void Promise.resolve().then(() => {
          if (mounted) void verifyAccess(currentUser)
        })
      } else {
        setUser(null)
        setIsSuperAdmin(false)
        setStatus('signed-out')
        setShowRegistration(false)
        setShowSignup(false)
        setShowWelcome(true)
        setLoggingOut(false)
      }
    })

    void initialize()

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  // ================================================
  // LOGIN
  // ================================================

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    setLoading(true)
    setError('')
    setMessage('')

    try {
      const { data, error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })

      if (loginError) throw loginError

      if (!data.user) {
        throw new Error('Unable to authenticate your account.')
      }

      await verifyAccess(data.user)
    } catch (err) {
      console.error('HSPL login failed:', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Login failed. Please check your details.'
      )
    } finally {
      setLoading(false)
    }
  }

  // ================================================
  // CREATE HSPL ACCOUNT
  // ================================================

  const handleSignup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    setError('')
    setMessage('')

    if (!fullName.trim()) {
      setError('Please enter your full name.')
      return
    }

    if (!signupEmail.trim()) {
      setError('Please enter your email address.')
      return
    }

    if (signupPassword.length < 6) {
      setError('Password must contain at least 6 characters.')
      return
    }

    if (signupPassword !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setSignupLoading(true)

    try {
      const { data, error: signupError } =
        await supabase.auth.signUp({
          email: signupEmail.trim(),
          password: signupPassword,
          options: {
            data: {
              full_name: fullName.trim(),
              account_type: 'hospital',
            },
          },
        })

      if (signupError) throw signupError

      if (!data.user) {
        throw new Error('Account creation could not be completed.')
      }

      setEmail(signupEmail.trim())
      setPassword('')
      setSignupPassword('')
      setConfirmPassword('')

      if (data.session) {
        setShowSignup(false)
        setShowRegistration(true)
        setMessage('Your HSPL account has been created.')
      } else {
        setShowSignup(false)
        setShowWelcome(false)
        setMessage(
          'Your HSPL account has been created. Please verify your email, then log in to register your hospital.'
        )
      }
    } catch (err) {
      console.error('HSPL signup failed:', err)

      setError(
        err instanceof Error
          ? err.message
          : 'Account creation failed. Please try again.'
      )
    } finally {
      setSignupLoading(false)
    }
  }

  // ================================================
  // LOGOUT
  // ================================================

  const handleLogout = async () => {
    if (loggingOut) return

    setLoggingOut(true)
    setError('')

    try {
      const { error: logoutError } = await supabase.auth.signOut()

      if (logoutError) throw logoutError

      setUser(null)
      setIsSuperAdmin(false)
      setStatus('signed-out')
      setPassword('')
      setShowRegistration(false)
      setShowSignup(false)
      setShowWelcome(true)
      setEmail('')
      setMessage('')
    } catch (err) {
      console.error('HSPL logout failed:', err)
      setError('Unable to sign out. Please try again.')
    } finally {
      setLoggingOut(false)
    }
  }

  // ================================================
  // NAVIGATION
  // ================================================

  
  const goToWelcome = () => {
    setShowWelcome(true)
    setShowSignup(false)
    setShowRegistration(false)
    setError('')
    setMessage('')
  }

  const openLogin = () => {
    setShowWelcome(false)
    setShowSignup(false)
    setShowRegistration(false)
    setError('')
    setMessage('')
  }

  const openSignup = () => {
    setShowWelcome(false)
    setShowSignup(true)
    setShowRegistration(false)
    setError('')
    setMessage('')
  }

  // ================================================
  // SHARED FORM CLASSES
  // ================================================

  const inputClass =
    'hspl-form-input w-full rounded-xl border border-slate-200 bg-white py-3.5 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-600 focus:ring-4 focus:ring-teal-500/10'

  const labelClass =
    'mb-2 block text-sm font-semibold text-slate-700'

  const primaryButton =
    'flex w-full items-center justify-center gap-2 rounded-xl bg-[#10223d] px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-slate-900/10 transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50'

  // ================================================
  // REGISTRATION SCREEN
  // ================================================

  if (showRegistration) {
    return (
      <div className="min-h-screen bg-slate-50">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 pt-6">
          <button
            type="button"
            onClick={goToWelcome}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <ArrowLeft size={17} />
            Back to HSPL Welcome
          </button>

          <span className="font-black tracking-wider text-[#10223d]">
            YDHYA <span className="text-teal-600">HSPL</span>
          </span>
        </div>

        <HSPLRegistration />
      </div>
    )
  }

  // ================================================
  // LOADING SCREEN
  // ================================================

  if (status === 'checking' || status === 'checking-access') {
    return (
      <main className="hspl-loading-screen">
        <div className="hspl-loading-content">
          <div className="hspl-loading-logo">
            <HeartPulse size={34} />
          </div>

          <h2>
            {status === 'checking'
              ? 'Initializing YDHYA HSPL...'
              : 'Verifying your access...'}
          </h2>

          <p>Securing your hospital workspace.</p>

          <div className="hspl-loading-track">
            <div className="hspl-loading-progress" />
          </div>
        </div>
      </main>
    )
  }

  // ================================================
  // AUTHORIZED DASHBOARD
  // ================================================

 
  // ================================================
  // AUTHORIZED DASHBOARD
  // ================================================

  if (status === 'authorized' && user) {
    return (
      <div className="min-h-screen bg-slate-50">
        {error && (
          <div
            role="alert"
            className="mx-5 mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <main className="p-4 md:p-6">
          <HSPLDashboard
            userId={user.id}
            isSuperAdmin={isSuperAdmin}
          />
        </main>
      </div>
    )
  }

  
  if (status === 'denied') {
    return (
      <main className="hspl-status-screen">
        <div className="hspl-status-card">
          <div className="hspl-status-icon warning">
            <LockKeyhole size={32} />
          </div>

          <h1>Access not assigned</h1>

          <p>
            Your YDHYA account is signed in, but it does not have an
            approved HSPL OWNER or ADMIN assignment.
          </p>

          <p className="hspl-account-email">
            Account: {user?.email}
          </p>

          <div className="hspl-status-actions">
            <button
              type="button"
              onClick={() => setShowRegistration(true)}
              className={primaryButton}
            >
              <Building2 size={18} />
              Register a Hospital
              <ArrowRight size={17} />
            </button>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="hspl-outline-button"
            >
              {loggingOut ? 'Signing out...' : 'Sign Out'}
            </button>
          </div>
        </div>
      </main>
    )
  }

  // ================================================
  // AUTHENTICATION ERROR
  // ================================================

  if (status === 'error') {
    return (
      <main className="hspl-status-screen">
        <div className="hspl-status-card">
          <div className="hspl-status-icon error">
            <ShieldCheck size={32} />
          </div>

          <h1>Access verification failed</h1>
          <p>{error}</p>

          <button
            type="button"
            onClick={async () => {
              setError('')
              setStatus('checking')

              const { data, error: userError } =
                await supabase.auth.getUser()

              if (userError) {
                setStatus('error')
                setError('Unable to retrieve your login session.')
                return
              }

              if (data.user) {
                await verifyAccess(data.user)
              } else {
                setStatus('signed-out')
                setShowWelcome(true)
              }
            }}
            className={`${primaryButton} mt-6`}
          >
            Try Again
          </button>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="hspl-outline-button mt-3"
          >
            {loggingOut ? 'Signing out...' : 'Sign Out'}
          </button>
        </div>
      </main>
    )
  }

  // ================================================
  // WELCOME PAGE
  // ================================================

  if (showWelcome && status === 'signed-out') {
    return (
      <main className="hspl-welcome">
        <div className="hspl-welcome-glow hspl-glow-one" />
        <div className="hspl-welcome-glow hspl-glow-two" />
        <div className="hspl-welcome-orbit hspl-orbit-one" />
        <div className="hspl-welcome-orbit hspl-orbit-two" />

        

        <section className="hspl-welcome-hero">
          <div className="hspl-welcome-eyebrow">
            <Activity size={16} />
            <span>YDHYA HEALTH NETWORK</span>
          </div>

          <div className="hspl-welcome-emblem">
            <HeartPulse size={42} />
          </div>

          <h1 className="hspl-welcome-title">
            <span>One network.</span>
            <span className="hspl-title-accent">
              Better healthcare.
            </span>
          </h1>

          <p className="hspl-welcome-description">
            Welcome to YDHYA Hospital Services Platform.
            A connected digital workspace designed for
            hospitals and authorized healthcare teams.
          </p>

          <div className="hspl-welcome-actions">
            <button
              type="button"
              onClick={openLogin}
              className="hspl-welcome-primary-button"
            >
              <LockKeyhole size={19} />
              <span>Hospital Login</span>
              <ArrowRight size={18} />
            </button>

            <button
              type="button"
              onClick={openSignup}
              className="hspl-welcome-secondary-button"
            >
              <Building2 size={19} />
              <span>Register Hospital</span>
            </button>
          </div>

          <div className="hspl-feature-grid">
            <FeatureCard
              icon={<Hospital size={27} />}
              title="Hospital Management"
              description="Manage hospital information, departments and services."
            />

            <FeatureCard
              icon={<Stethoscope size={27} />}
              title="Connected Network"
              description="Join the YDHYA healthcare ecosystem."
            />

            <FeatureCard
              icon={<ShieldCheck size={27} />}
              title="Secure Access"
              description="Role-based access for authorized healthcare teams."
            />
          </div>
        </section>

        <footer className="hspl-welcome-footer">
          <p>© {new Date().getFullYear()} YDHYA Health Network.</p>
          <span>Hospital Services Platform</span>
        </footer>
      </main>
    )
  }

  // ================================================
  // SIGNUP SCREEN
  // ================================================

  if (showSignup && status === 'signed-out') {
    return (
      <main className="hspl-signup-page">
        <section className="hspl-signup-brand">
          <div className="hspl-signup-decoration signup-decoration-one" />
          <div className="hspl-signup-decoration signup-decoration-two" />

          <Brand />

          <div className="hspl-signup-brand-message">
            <p className="hspl-signup-eyebrow">
              <Sparkles size={17} />
              JOIN THE NETWORK
            </p>

            <h1>
              Your healthcare journey starts here.
            </h1>

            <p>
              Create your secure YDHYA account and begin the
              hospital onboarding process.
            </p>
          </div>

          <p className="hspl-signup-brand-footer">
            YDHYA HSPL · Secure hospital onboarding
          </p>
        </section>

        <section className="hspl-signup-form-panel">
          <div className="hspl-signup-form-container">
            <div className="mb-7 lg:hidden">
              <Brand dark />
            </div>

            <div className="hspl-signup-card">
              <div className="mb-7">
                <div className="hspl-signup-heading-icon">
                  <UserPlus size={28} />
                </div>

                <p className="hspl-form-eyebrow">NEW ACCOUNT</p>

                <h1>Create account</h1>

                <p>
                  Create your YDHYA HSPL account to register a hospital.
                </p>
              </div>

              <form onSubmit={handleSignup} className="space-y-4">
                <div>
                  <label htmlFor="signup-name" className={labelClass}>
                    Full Name
                  </label>

                  <div className="relative">
                    <User className="hspl-input-icon" size={18} />

                    <input
                      id="signup-name"
                      value={fullName}
                      onChange={event => setFullName(event.target.value)}
                      placeholder="Enter your full name"
                      autoComplete="name"
                      required
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="signup-email" className={labelClass}>
                    Email Address
                  </label>

                  <div className="relative">
                    <Mail className="hspl-input-icon" size={18} />

                    <input
                      id="signup-email"
                      type="email"
                      value={signupEmail}
                      onChange={event => setSignupEmail(event.target.value)}
                      placeholder="Enter your email"
                      autoComplete="email"
                      required
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="signup-password" className={labelClass}>
                    Password
                  </label>

                  <div className="relative">
                    <LockKeyhole className="hspl-input-icon" size={18} />

                    <input
                      id="signup-password"
                      type={showSignupPassword ? 'text' : 'password'}
                      value={signupPassword}
                      onChange={event => setSignupPassword(event.target.value)}
                      placeholder="Minimum 6 characters"
                      autoComplete="new-password"
                      minLength={6}
                      required
                      className={`${inputClass} pr-12`}
                    />

                    <button
                      type="button"
                      onClick={() => setShowSignupPassword(value => !value)}
                      aria-label={showSignupPassword ? 'Hide password' : 'Show password'}
                      className="hspl-password-toggle"
                    >
                      {showSignupPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="confirm-password" className={labelClass}>
                    Confirm Password
                  </label>

                  <div className="relative">
                    <LockKeyhole className="hspl-input-icon" size={18} />

                    <input
                      id="confirm-password"
                      type={showSignupPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={event => setConfirmPassword(event.target.value)}
                      placeholder="Confirm your password"
                      autoComplete="new-password"
                      required
                      className={inputClass}
                    />
                  </div>
                </div>

                {error && <Alert type="error">{error}</Alert>}

                <button
                  type="submit"
                  disabled={signupLoading}
                  className="hspl-primary-button"
                >
                  {signupLoading ? 'Creating account...' : 'Create HSPL Account'}
                  {!signupLoading && <ArrowRight size={18} />}
                </button>
              </form>

              <div className="hspl-security-note">
                <ShieldCheck size={19} />
                <span>
                  Creating an account does not grant hospital admin access.
                  Your hospital application must be verified by YDHYA.
                </span>
              </div>

              <button
                type="button"
                onClick={goToWelcome}
                className="hspl-back-link"
              >
                <ArrowLeft size={16} />
                Back to HSPL Welcome Page
              </button>
            </div>
          </div>
        </section>
      </main>
    )
  }

  // ================================================
  // HOSPITAL ADMIN LOGIN SCREEN
  // ================================================

  return (
    <main className="hspl-login-page">
      {/* LEFT BRANDING PANEL */}

      <section className="hspl-login-brand-panel">
        <div className="hspl-login-decoration decoration-one" />
        <div className="hspl-login-decoration decoration-two" />

        <div className="hspl-login-brand-content">
          <Brand />

          <div className="hspl-login-brand-message">
            <div className="hspl-login-eyebrow">
              <Activity size={16} />
              YDHYA HEALTH NETWORK
            </div>

            <h1>
              Healthcare,
              <span>connected.</span>
              Management,
              simplified.
            </h1>

            <p>
              One secure workspace for hospital administrators
              and authorized healthcare teams across the
              YDHYA Health Network.
            </p>
          </div>

          <div className="hspl-login-benefits">
            <FeatureRow
              icon={<Hospital size={22} />}
              title="Hospital Management"
              description="Manage hospital information and services."
            />

            <FeatureRow
              icon={<Stethoscope size={22} />}
              title="Connected Healthcare"
              description="Connect with the YDHYA healthcare ecosystem."
            />

            <FeatureRow
              icon={<ShieldCheck size={22} />}
              title="Secure Administration"
              description="Role-based access for authorized hospital teams."
            />
          </div>
        </div>

        <div className="hspl-login-brand-footer">
          <span>© {new Date().getFullYear()} YDHYA Health Network</span>
          <span>
            <ShieldCheck size={15} />
            Secure Network
          </span>
        </div>
      </section>

      {/* RIGHT LOGIN PANEL */}

      <section className="hspl-login-form-panel">
        <div className="hspl-login-form-container">
          <div className="mb-10 lg:hidden">
            <Brand dark />
          </div>

          <div className="hspl-login-heading">
            <p>HOSPITAL SERVICES PLATFORM</p>

            <h2>Welcome back.</h2>

            <span>
              Sign in to access your registered YDHYA hospital workspace.
            </span>
          </div>

          <div className="hspl-login-card">
            <div className="hspl-login-card-heading">
              <div className="hspl-login-heading-icon">
                <Building2 size={25} />
              </div>

              <div>
                <h3>Hospital Admin Login</h3>
                <p>Enter your YDHYA account credentials.</p>
              </div>
            </div>

            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <label htmlFor="hspl-email" className={labelClass}>
                  Email Address
                </label>

                <div className="relative">
                  <Mail className="hspl-input-icon" size={18} />

                  <input
                    id="hspl-email"
                    type="email"
                    value={email}
                    onChange={event => setEmail(event.target.value)}
                    placeholder="Enter your registered email"
                    autoComplete="username"
                    required
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="hspl-password" className={labelClass}>
                  Password
                </label>

                <div className="relative">
                  <LockKeyhole className="hspl-input-icon" size={18} />

                  <input
                    id="hspl-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={event => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                    className={`${inputClass} pr-12`}
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(value => !value)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="hspl-password-toggle"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {error && <Alert type="error">{error}</Alert>}
              {message && <Alert type="success">{message}</Alert>}

              <button
                type="submit"
                disabled={loading}
                className="hspl-primary-button"
              >
                {loading ? (
                  <>
                    <span className="hspl-button-spinner" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign in to HSPL
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </form>

            <div className="hspl-auth-divider">
              <span>NEW TO YDHYA?</span>
            </div>

            <button
              type="button"
              onClick={openSignup}
              className="hspl-secondary-button"
            >
              <UserPlus size={19} />
              Create HSPL Account
            </button>
          </div>

          <button
            type="button"
            onClick={goToWelcome}
            className="hspl-back-link"
          >
            <ArrowLeft size={16} />
            Back to HSPL Welcome Page
          </button>

          <div className="hspl-login-security">
            <ShieldCheck size={16} />
            Secure YDHYA Hospital Access
          </div>
        </div>
      </section>
    </main>
  )
}

// ================================================
// REUSABLE BRAND
// ================================================

function Brand({ dark = false }: { dark?: boolean }) {
  return (
    <div className="hspl-brand">
      <div className={`hspl-brand-icon ${dark ? 'is-dark' : ''}`}>
        <HeartPulse size={27} />
      </div>

      <div>
        <h1 className={dark ? 'brand-name dark' : 'brand-name'}>
          YDHYA
        </h1>
        <p className={dark ? 'brand-caption dark' : 'brand-caption'}>
          HEALTH NETWORK
        </p>
      </div>
    </div>
  )
}

// ================================================
// REUSABLE FEATURE CARD
// ================================================

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: ReactNode
  title: string
  description: string
}) {
  return (
    <article className="hspl-feature-card">
      <div className="hspl-feature-card-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{description}</p>
    </article>
  )
}

// ================================================
// REUSABLE FEATURE ROW
// ================================================

function FeatureRow({
  icon,
  title,
  description,
}: {
  icon: ReactNode
  title: string
  description: string
}) {
  return (
    <div className="hspl-feature-row">
      <div className="hspl-feature-row-icon">{icon}</div>
      <div>
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
    </div>
  )
}

// ================================================
// REUSABLE ALERT
// ================================================

function Alert({
  type,
  children,
}: {
  type: 'error' | 'success'
  children: ReactNode
}) {
  const isError = type === 'error'

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`hspl-alert ${isError ? 'hspl-alert-error' : 'hspl-alert-success'}`}
    >
      {isError ? (
        <ShieldCheck size={18} className="mt-0.5 shrink-0" />
      ) : (
        <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
      )}
      <span>{children}</span>
    </div>
  )
}
