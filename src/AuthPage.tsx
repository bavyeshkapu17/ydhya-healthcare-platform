
import { useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Mail,
  Lock,
  User,
  Stethoscope,
  UserRound,
  ShieldCheck,
  HeartPulse,
  Activity,
  CheckCircle2,
  Building2,
} from 'lucide-react'

import { supabase } from './lib/supabase'
import './AuthPage.css'

interface AuthPageProps {
  onBack: () => void
  onSuccess: () => void
}

type AuthMode = 'login' | 'signup' | 'forgot'
type AccountType = 'patient' | 'doctor'
type PortalType = 'patient' | 'doctor' | 'admin'

export default function AuthPage({ onBack, onSuccess }: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>('login')
  const [portal, setPortal] = useState<PortalType>('patient')
  const [accountType, setAccountType] = useState<AccountType>('patient')

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const resetMessages = () => {
    setError('')
    setMessage('')
  }

  const changeMode = (nextMode: AuthMode) => {
    setMode(nextMode)
    resetMessages()
  }

  const changePortal = (nextPortal: PortalType) => {
    setPortal(nextPortal)
    setAccountType(nextPortal === 'doctor' ? 'doctor' : 'patient')
    resetMessages()
  }

  const openHSPLPortal = () => {
    window.location.assign('/hspl')
  }

  const verifySelectedPortal = async (userId: string) => {
    if (portal === 'admin') {
      const { data, error: adminError } =
        await supabase.rpc('is_super_admin')

      if (adminError) throw adminError

      if (data !== true) {
        throw new Error(
          'This account does not have YDHYA Super Admin access.'
        )
      }

      return
    }

    if (portal === 'doctor') {
      const { data, error: roleError } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId)
        .eq('role', 'doctor')
        .maybeSingle()

      if (roleError) throw roleError

      if (!data) {
        throw new Error(
          'Doctor access is not approved for this account. Please contact YDHYA administration.'
        )
      }

      return
    }

    // Patient portal: do not allow an admin or doctor account
    // to enter by selecting the Patient option.
    const { data: adminResult, error: adminError } =
      await supabase.rpc('is_super_admin')

    if (adminError) throw adminError

    if (adminResult === true) {
      throw new Error(
        'This account belongs to the Admin portal. Please select Admin.'
      )
    }

    const { data: doctorResult, error: doctorError } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .eq('role', 'doctor')
      .maybeSingle()

    if (doctorError) throw doctorError

    if (doctorResult) {
      throw new Error(
        'This account belongs to the Doctor portal. Please select Doctor.'
      )
    }
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    resetMessages()

    if (!email.trim()) {
      setError('Please enter your email address.')
      return
    }

    if (mode === 'signup') {
      if (!name.trim()) {
        setError('Please enter your full name.')
        return
      }

      if (password.length < 6) {
        setError('Password must contain at least 6 characters.')
        return
      }

      if (password !== confirmPassword) {
        setError('Passwords do not match.')
        return
      }
    }

    if (mode === 'login' && !password) {
      setError('Please enter your password.')
      return
    }

    setLoading(true)

    try {
      if (mode === 'signup') {
        const { data, error: signupError } =
          await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: {
              data: {
                full_name: name.trim(),
                account_type: accountType,
              },
            },
          })

        if (signupError) throw signupError

        if (data.session && data.user) {
          // A signup does not itself grant doctor permissions.
          if (accountType === 'doctor') {
            await supabase.auth.signOut()

            setMessage(
              'Your doctor account has been created. Doctor access must be approved by YDHYA administration before you can enter the Doctor Portal.'
            )
            setMode('login')
            setPassword('')
            setConfirmPassword('')
            return
          }

          onSuccess()
        } else {
          setMessage(
            `Your ${accountType} account has been created. Please verify your email, then log in.`
          )

          setMode('login')
          setPassword('')
          setConfirmPassword('')
        }
      } else if (mode === 'login') {
        const { data, error: loginError } =
          await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          })

        if (loginError) throw loginError

        if (!data.user) {
          throw new Error('Unable to verify your account.')
        }

        try {
          await verifySelectedPortal(data.user.id)
        } catch (verificationError) {
          await supabase.auth.signOut()
          throw verificationError
        }

        onSuccess()
      } else {
        const { error: resetError } =
          await supabase.auth.resetPasswordForEmail(email.trim())

        if (resetError) throw resetError

        setMessage(
          'Password reset instructions have been sent to your email.'
        )
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-orb auth-orb-one" />
      <div className="auth-orb auth-orb-two" />

      <button className="auth-back-button" onClick={onBack} type="button">
        <ArrowLeft size={18} />
        <span>Back to home</span>
      </button>

      <div className="auth-layout">
        <section className="auth-intro">
          <div className="auth-brand">
            <div className="auth-brand-icon">
              <HeartPulse size={29} />
            </div>
            <div>
              <strong>YDHYA</strong>
              <span>BY BAVYESH</span>
            </div>
          </div>

          <div className="auth-intro-copy">
            <span className="auth-eyebrow">
              <Activity size={15} />
              YOUR HEALTH. ONE PLATFORM.
            </span>

            <h1>
              Your health.
              <br />
              <span>Your priority.</span>
            </h1>

            <p>
              Access healthcare services, connect with doctors and
              manage your health journey in one secure place.
            </p>

            <div className="auth-benefits">
              <div>
                <span className="auth-benefit-icon">
                  <HeartPulse size={19} />
                </span>
                <span>
                  <strong>Your health, organized</strong>
                  <small>Keep your health journey in one place.</small>
                </span>
              </div>

              <div>
                <span className="auth-benefit-icon">
                  <ShieldCheck size={19} />
                </span>
                <span>
                  <strong>Privacy matters</strong>
                  <small>Your health information deserves protection.</small>
                </span>
              </div>
            </div>
          </div>

          <div className="auth-intro-footer">
            <span>YDHYA HEALTH PLATFORM</span>
            <span>CARE · CONNECT · MANAGE</span>
          </div>
        </section>

        <section className="auth-form-side">
          <div className="auth-card">
            <div className="auth-card-top">
              <div className="auth-mobile-brand">
                <div className="auth-brand-icon">
                  <HeartPulse size={24} />
                </div>
                <strong>YDHYA</strong>
              </div>

              <span className="auth-secure-label">
                <ShieldCheck size={15} />
                SECURE ACCESS
              </span>
            </div>

            {mode !== 'forgot' && (
              <>
                <div className="auth-card-heading">
                  <span className="auth-form-eyebrow">
                    SELECT YOUR WORKSPACE
                  </span>
                  <h2>Welcome to YDHYA</h2>
                  <p>Choose the portal you want to access.</p>
                </div>

                <div className="auth-account-selector">
                  <div className="auth-account-options">
                    <button
                      type="button"
                      className={`auth-account-option ${
                        portal === 'patient' ? 'selected' : ''
                      }`}
                      onClick={() => changePortal('patient')}
                    >
                      <UserRound size={21} />
                      <span>Patient</span>
                      <small>Patient services</small>
                    </button>

                    <button
                      type="button"
                      className={`auth-account-option ${
                        portal === 'doctor' ? 'selected' : ''
                      }`}
                      onClick={() => changePortal('doctor')}
                    >
                      <Stethoscope size={21} />
                      <span>Doctor</span>
                      <small>Doctor workspace</small>
                    </button>

                    <button
                      type="button"
                      className={`auth-account-option ${
                        portal === 'admin' ? 'selected' : ''
                      }`}
                      onClick={() => changePortal('admin')}
                    >
                      <ShieldCheck size={21} />
                      <span>Admin</span>
                      <small>Platform control</small>
                    </button>

                    <button
                      type="button"
                      className="auth-account-option"
                      onClick={openHSPLPortal}
                    >
                      <Building2 size={21} />
                      <span>HSPL Management</span>
                      <small>Hospital management</small>
                    </button>
                  </div>
                </div>

                <div className="auth-tabs">
                  <button
                    type="button"
                    className={mode === 'login' ? 'active' : ''}
                    onClick={() => changeMode('login')}
                  >
                    Login
                  </button>

                  <button
                    type="button"
                    className={mode === 'signup' ? 'active' : ''}
                    onClick={() => changeMode('signup')}
                    disabled={portal === 'admin'}
                  >
                    Create account
                  </button>
                </div>
              </>
            )}

            <div className="auth-card-heading">
              <span className="auth-form-eyebrow">
                {mode === 'login'
                  ? `${portal.toUpperCase()} ACCESS`
                  : mode === 'signup'
                    ? 'GET STARTED'
                    : 'ACCOUNT RECOVERY'}
              </span>

              <h2>
                {mode === 'login'
                  ? `Login as ${portal === 'admin' ? 'Admin' : portal === 'doctor' ? 'Doctor' : 'Patient'}`
                  : mode === 'signup'
                    ? 'Create your account'
                    : 'Reset your password'}
              </h2>

              <p>
                {mode === 'login'
                  ? 'Enter your registered email and password.'
                  : mode === 'signup'
                    ? 'Create your account to begin using YDHYA.'
                    : 'Enter your email to receive password reset instructions.'}
              </p>
            </div>

            <form onSubmit={handleSubmit}>
              {mode === 'signup' && (
                <>
                  <div className="auth-account-selector">
                    <span className="auth-field-label">
                      I am registering as
                    </span>

                    <div className="auth-account-options">
                      <button
                        type="button"
                        className={`auth-account-option ${
                          accountType === 'patient' ? 'selected' : ''
                        }`}
                        onClick={() => setAccountType('patient')}
                      >
                        <UserRound size={20} />
                        <span>Patient</span>
                        <small>Healthcare access</small>
                      </button>

                      <button
                        type="button"
                        className={`auth-account-option ${
                          accountType === 'doctor' ? 'selected' : ''
                        }`}
                        onClick={() => setAccountType('doctor')}
                      >
                        <Stethoscope size={20} />
                        <span>Doctor</span>
                        <small>Professional account</small>
                      </button>
                    </div>
                  </div>

                  <label className="auth-field">
                    <span className="auth-field-label">Full name</span>
                    <div className="auth-input-wrap">
                      <User size={18} />
                      <input
                        type="text"
                        placeholder="Enter your full name"
                        value={name}
                        onChange={e => setName(e.target.value)}
                        autoComplete="name"
                        required
                      />
                    </div>
                  </label>
                </>
              )}

              <label className="auth-field">
                <span className="auth-field-label">Email address</span>
                <div className="auth-input-wrap">
                  <Mail size={18} />
                  <input
                    type="email"
                    placeholder="Enter your email address"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                  />
                </div>
              </label>

              {mode !== 'forgot' && (
                <label className="auth-field">
                  <span className="auth-field-label">Password</span>
                  <div className="auth-input-wrap">
                    <Lock size={18} />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter your password"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      autoComplete={
                        mode === 'signup'
                          ? 'new-password'
                          : 'current-password'
                      }
                      required
                    />

                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={
                        showPassword ? 'Hide password' : 'Show password'
                      }
                    >
                      {showPassword
                        ? <EyeOff size={18} />
                        : <Eye size={18} />}
                    </button>
                  </div>
                </label>
              )}

              {mode === 'signup' && (
                <label className="auth-field">
                  <span className="auth-field-label">Confirm password</span>
                  <div className="auth-input-wrap">
                    <Lock size={18} />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Confirm your password"
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      required
                    />
                  </div>
                </label>
              )}

              {mode === 'login' && (
                <div className="auth-forgot-row">
                  <button
                    type="button"
                    className="forgot-password"
                    onClick={() => changeMode('forgot')}
                  >
                    Forgot password?
                  </button>
                </div>
              )}

              {error && (
                <div className="auth-alert auth-error" role="alert">
                  {error}
                </div>
              )}

              {message && (
                <div className="auth-alert auth-message" role="status">
                  <CheckCircle2 size={17} />
                  {message}
                </div>
              )}

              <button
                className="auth-submit"
                type="submit"
                disabled={loading || (mode === 'signup' && portal === 'admin')}
              >
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                    ? 'Login to YDHYA'
                    : mode === 'signup'
                      ? `Create ${accountType} account`
                      : 'Send reset instructions'}

                {!loading && (
                  <ArrowLeft className="auth-submit-arrow" size={18} />
                )}
              </button>
            </form>

            {mode === 'forgot' ? (
              <button
                type="button"
                className="auth-switch-button"
                onClick={() => changeMode('login')}
              >
                <ArrowLeft size={15} />
                Back to Login
              </button>
            ) : (
              <p className="auth-switch">
                {mode === 'login'
                  ? "Don't have an account?"
                  : 'Already registered?'}

                <button
                  type="button"
                  onClick={() =>
                    changeMode(mode === 'login' ? 'signup' : 'login')
                  }
                  disabled={portal === 'admin'}
                >
                  {mode === 'login' ? 'Create account' : 'Login'}
                </button>
              </p>
            )}

            <div className="auth-card-footer">
              <ShieldCheck size={17} />
              <span>Secure authentication powered by Supabase</span>
            </div>
          </div>

          <p className="auth-legal">
            By continuing, you agree to use YDHYA responsibly.
            Health information on this platform does not replace professional medical care.
          </p>
        </section>
      </div>
    </main>
  )
}
