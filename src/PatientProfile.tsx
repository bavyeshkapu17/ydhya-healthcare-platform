
import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  HeartPulse,
  Loader2,
  Phone,
  Save,
  ShieldCheck,
  UserRound,
  Camera,
  Mail,
  Droplet,
  Edit3,
  RefreshCw,
  Activity,
  Sparkles,
  ChevronRight,
  Heart,
  LockKeyhole,
  X,
} from 'lucide-react'
import { supabase } from './lib/supabase'
import './PatientProfile.css'

type Profile = {
  full_name: string
  phone: string
  date_of_birth: string
  gender: string
  blood_group: string
  emergency_contact_name: string
  emergency_contact_phone: string
  allergies: string
  medical_conditions: string
  medical_history: string
  address: string
  avatar_url: string
  account_status: string
}

const emptyProfile: Profile = {
  full_name: '',
  phone: '',
  date_of_birth: '',
  gender: '',
  blood_group: '',
  emergency_contact_name: '',
  emergency_contact_phone: '',
  allergies: '',
  medical_conditions: '',
  medical_history: '',
  address: '',
  avatar_url: '',
  account_status: 'active',
}

// Convert database null values into safe strings.
const safeString = (value: unknown): string =>
  typeof value === 'string' ? value : ''

function calculateAge(date: string): number | null {
  if (!date) return null

  const birth = new Date(`${date}T00:00:00`)
  if (Number.isNaN(birth.getTime())) return null

  const today = new Date()
  let age = today.getFullYear() - birth.getFullYear()

  if (
    today.getMonth() < birth.getMonth() ||
    (today.getMonth() === birth.getMonth() &&
      today.getDate() < birth.getDate())
  ) {
    age--
  }

  return age >= 0 ? age : null
}

function PatientProfile() {
  const [profile, setProfile] = useState<Profile>(emptyProfile)
  const [email, setEmail] = useState('')
  const [userId, setUserId] = useState('')
  const [photoUrl, setPhotoUrl] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const fileInput = useRef<HTMLInputElement>(null)

  const age = calculateAge(profile.date_of_birth)

  const initials = profile.full_name.trim()
    ? profile.full_name.trim().charAt(0).toUpperCase()
    : 'P'

  const completionFields = [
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

  const completedFields = completionFields.filter(
    value => safeString(value).trim().length > 0
  ).length

  const completion = Math.round(
    (completedFields / completionFields.length) * 100
  )

  const loadProfile = async () => {
    setLoading(true)
    setError('')
    setSuccess('')

    try {
      const { data: auth, error: authError } =
        await supabase.auth.getUser()

      if (authError || !auth.user) {
        setError('Please sign in again to view your profile.')
        return
      }

      const user = auth.user
      setUserId(user.id)
      setEmail(user.email || '')

      const { data, error: profileError } = await supabase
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
          address,
          avatar_url,
          account_status
        `)
        .eq('id', user.id)
        .maybeSingle()

      if (profileError) {
        console.error(profileError)
        setError('Unable to load your profile.')
        return
      }

      const loaded: Profile = {
        full_name:
          safeString(data?.full_name) ||
          safeString(user.user_metadata?.full_name) ||
          user.email?.split('@')[0] ||
          '',
        phone: safeString(data?.phone),
        date_of_birth: safeString(data?.date_of_birth),
        gender: safeString(data?.gender),
        blood_group: safeString(data?.blood_group),
        emergency_contact_name: safeString(data?.emergency_contact_name),
        emergency_contact_phone: safeString(data?.emergency_contact_phone),
        allergies: safeString(data?.allergies),
        medical_conditions: safeString(data?.medical_conditions),
        medical_history: safeString(data?.medical_history),
        address: safeString(data?.address),
        avatar_url: safeString(data?.avatar_url),
        account_status: safeString(data?.account_status) || 'active',
      }

      setProfile(loaded)

      if (loaded.avatar_url) {
        const { data: signed, error: photoError } =
          await supabase.storage
            .from('patient-photos')
            .createSignedUrl(loaded.avatar_url, 3600)

        if (!photoError && signed?.signedUrl) {
          setPhotoUrl(signed.signedUrl)
        } else {
          console.error('Photo URL error:', photoError)
          setPhotoUrl('')
        }
      } else {
        setPhotoUrl('')
      }
    } catch (err) {
      console.error(err)
      setError('An unexpected error occurred while loading your profile.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadProfile()
  }, [])

  const updateField = (field: keyof Profile, value: string) => {
    setProfile(previous => ({
      ...previous,
      [field]: value,
    }))
    setSuccess('')
    setError('')
  }

  const handlePhoto = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file) return

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']

    if (!allowedTypes.includes(file.type)) {
      setError('Please choose a JPG, PNG or WebP image.')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Please choose an image smaller than 5 MB.')
      return
    }

    if (!userId) {
      setError('Please sign in again before uploading a photo.')
      return
    }

    setUploading(true)
    setError('')
    setSuccess('')

    try {
      const extension =
        file.type === 'image/jpeg'
          ? 'jpg'
          : file.type === 'image/png'
            ? 'png'
            : 'webp'

      const path = `${userId}/avatar.${extension}`

      const { error: uploadError } = await supabase.storage
        .from('patient-photos')
        .upload(path, file, {
          upsert: true,
          contentType: file.type,
        })

      if (uploadError) {
        console.error(uploadError)
        setError(uploadError.message)
        return
      }

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: path })
        .eq('id', userId)

      if (updateError) {
        console.error(updateError)
        setError('Photo uploaded, but the profile could not be updated.')
        return
      }

      setProfile(previous => ({
        ...previous,
        avatar_url: path,
      }))

      const { data: signed, error: signedError } =
        await supabase.storage
          .from('patient-photos')
          .createSignedUrl(path, 3600)

      if (signedError || !signed?.signedUrl) {
        setPhotoUrl('')
        setError('Photo saved. Refresh your profile to display it.')
      } else {
        setPhotoUrl(signed.signedUrl)
        setSuccess('Profile photo updated successfully.')
      }
    } catch (err) {
      console.error(err)
      setError('An unexpected error occurred while uploading your photo.')
    } finally {
      setUploading(false)
    }
  }

  const handleSave = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()

    const fullName = safeString(profile.full_name).trim()

    if (!fullName) {
      setError('Please enter your full name.')
      return
    }

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const { data: auth, error: authError } =
        await supabase.auth.getUser()

      if (authError || !auth.user) {
        setError('Your session has expired. Please sign in again.')
        return
      }

      const { error: saveError } = await supabase
        .from('profiles')
        .upsert(
          {
            id: auth.user.id,
            full_name: fullName,
            phone: safeString(profile.phone).trim(),
            date_of_birth: profile.date_of_birth || null,
            gender: safeString(profile.gender),
            blood_group: safeString(profile.blood_group),
            emergency_contact_name:
              safeString(profile.emergency_contact_name).trim(),
            emergency_contact_phone:
              safeString(profile.emergency_contact_phone).trim(),
            allergies: safeString(profile.allergies).trim(),
            medical_conditions:
              safeString(profile.medical_conditions).trim(),
            medical_history:
              safeString(profile.medical_history).trim(),
            address: safeString(profile.address).trim(),
            avatar_url: safeString(profile.avatar_url),
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        )

      if (saveError) {
        console.error(saveError)
        setError(saveError.message)
        return
      }

      setProfile(previous => ({
        ...previous,
        full_name: fullName,
      }))

      setSuccess('Your patient profile has been updated successfully.')
      setEditing(false)
    } catch (err) {
      console.error(err)
      setError('An unexpected error occurred while saving your profile.')
    } finally {
      setSaving(false)
    }
  }

  const cancelEditing = () => {
    setEditing(false)
    void loadProfile()
  }

  const field = (
    label: string,
    key: keyof Profile,
    placeholder: string,
    multiline = false
  ) => {
    const value = safeString(profile[key])

    return (
      <label className="patient-profile-field">
        <span>{label}</span>

        {multiline ? (
          <textarea
            rows={3}
            value={value}
            disabled={!editing}
            placeholder={placeholder}
            onChange={event => updateField(key, event.target.value)}
          />
        ) : (
          <input
            value={value}
            disabled={!editing}
            placeholder={placeholder}
            onChange={event => updateField(key, event.target.value)}
          />
        )}
      </label>
    )
  }

  if (loading) {
    return (
      <div className="patient-profile-loading">
        <div className="patient-profile-loading-icon">
          <Loader2 className="profile-spinner" size={32} />
        </div>
        <h2>Preparing your health profile</h2>
        <p>Loading your personal YDHYA dashboard...</p>
      </div>
    )
  }

  return (
    <div className="patient-profile-page">
      <div className="patient-profile-container">

        <header className="patient-profile-heading">
          <div>
            <span className="patient-profile-eyebrow">
              <HeartPulse size={15} />
              YOUR PERSONAL HEALTH SPACE
            </span>
            <h1>My Health Profile</h1>
            <p>Your health identity, personal details and care information.</p>
          </div>

          <button
            type="button"
            className="patient-profile-refresh"
            onClick={() => void loadProfile()}
            disabled={saving || uploading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </header>

        {error && (
          <div className="patient-profile-message error" role="alert">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        {success && (
          <div className="patient-profile-message success" role="status">
            <CheckCircle2 size={18} />
            {success}
          </div>
        )}

        <section className="patient-profile-identity">
          <div className="patient-profile-identity-decoration" />

          <div className="patient-profile-identity-main">
            <div className="patient-profile-photo-wrap">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt="Patient profile"
                  className="patient-profile-photo"
                />
              ) : (
                <div className="patient-profile-photo-placeholder">
                  {initials}
                </div>
              )}

              <button
                type="button"
                className="patient-profile-camera"
                aria-label="Upload profile photo"
                onClick={() => fileInput.current?.click()}
                disabled={uploading}
              >
                {uploading ? (
                  <Loader2 className="profile-spinner" size={16} />
                ) : (
                  <Camera size={16} />
                )}
              </button>

              <input
                ref={fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                hidden
                onChange={handlePhoto}
              />
            </div>

            <div className="patient-profile-identity-info">
              <span className="patient-profile-label">
                <span className="patient-profile-status-dot" />
                PATIENT ACCOUNT
              </span>

              <h2>{profile.full_name || 'Complete your profile'}</h2>

              <p>
                <Mail size={15} />
                {email || 'Email not available'}
              </p>

              <p>
                <ShieldCheck size={15} />
                {profile.account_status || 'Account'}
              </p>

              <button
                type="button"
                className="patient-profile-photo-action"
                onClick={() => fileInput.current?.click()}
                disabled={uploading}
              >
                <Camera size={15} />
                {uploading ? 'Uploading...' : 'Update profile photo'}
              </button>

              <small>JPG, PNG or WebP · Maximum 5 MB</small>
            </div>
          </div>

          <div className="patient-profile-id-card">
            <span>YOUR YDHYA ID</span>
            <strong>{userId ? userId.slice(0, 8).toUpperCase() : '—'}</strong>
            <small>Personal account identifier</small>
            <div className="patient-profile-id-footer">
              <ShieldCheck size={14} />
              Secure patient account
            </div>
          </div>
        </section>

        <section className="patient-profile-completion">
          <div className="patient-profile-completion-copy">
            <span className="patient-profile-completion-icon">
              <Sparkles size={19} />
            </span>
            <div>
              <span className="patient-profile-label">PROFILE STRENGTH</span>
              <h3>Build your health identity</h3>
              <p>
                Complete your information to keep your health profile up to date.
              </p>
            </div>
          </div>

          <div
            className="patient-profile-progress"
            style={{
              background: `conic-gradient(#0d9488 ${completion * 3.6}deg, #e7efed 0deg)`,
            }}
            role="img"
            aria-label={`Profile ${completion}% complete`}
          >
            <div>
              <strong>{completion}%</strong>
              <span>COMPLETE</span>
            </div>
          </div>
        </section>

        <section className="patient-profile-stats">
          <div className="patient-profile-stat">
            <span className="patient-profile-stat-icon green">
              <CalendarDays size={21} />
            </span>
            <div>
              <small>AGE</small>
              <strong>{age === null ? 'Not added' : `${age} years`}</strong>
            </div>
          </div>

          <div className="patient-profile-stat">
            <span className="patient-profile-stat-icon red">
              <Droplet size={21} />
            </span>
            <div>
              <small>BLOOD GROUP</small>
              <strong>{profile.blood_group || 'Not added'}</strong>
            </div>
          </div>

          <div className="patient-profile-stat">
            <span className="patient-profile-stat-icon blue">
              <UserRound size={21} />
            </span>
            <div>
              <small>GENDER</small>
              <strong>{profile.gender || 'Not added'}</strong>
            </div>
          </div>

          <div className="patient-profile-stat">
            <span className="patient-profile-stat-icon purple">
              <Phone size={21} />
            </span>
            <div>
              <small>PHONE</small>
              <strong>{profile.phone || 'Not added'}</strong>
            </div>
          </div>
        </section>

        <form onSubmit={handleSave}>
          <div className="patient-profile-form-heading">
            <div>
              <span className="patient-profile-label">YOUR INFORMATION</span>
              <h2>Personal health details</h2>
              <p>Manage your information in one secure place.</p>
            </div>

            {!editing && (
              <button
                type="button"
                className="patient-profile-edit"
                onClick={() => setEditing(true)}
              >
                <Edit3 size={16} />
                Edit profile
              </button>
            )}
          </div>

          <section className="patient-profile-section">
            <div className="patient-profile-section-heading">
              <span className="patient-profile-section-icon green">
                <UserRound size={20} />
              </span>
              <div>
                <h3>Personal details</h3>
                <p>Your identity and contact information</p>
              </div>
              <span className="patient-profile-section-tag">01</span>
            </div>

            <div className="patient-profile-grid">
              {field('Full name', 'full_name', 'Enter your full name')}
              {field('Phone number', 'phone', 'Enter phone number')}

              <label className="patient-profile-field">
                <span>Date of birth</span>
                <input
                  type="date"
                  value={profile.date_of_birth}
                  disabled={!editing}
                  max={new Date().toISOString().split('T')[0]}
                  onChange={event =>
                    updateField('date_of_birth', event.target.value)
                  }
                />
              </label>

              <label className="patient-profile-field">
                <span>Gender</span>
                <select
                  value={profile.gender}
                  disabled={!editing}
                  onChange={event =>
                    updateField('gender', event.target.value)
                  }
                >
                  <option value="">Select gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </label>

              <label className="patient-profile-field">
                <span>Blood group</span>
                <select
                  value={profile.blood_group}
                  disabled={!editing}
                  onChange={event =>
                    updateField('blood_group', event.target.value)
                  }
                >
                  <option value="">Select blood group</option>
                  {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(
                    group => (
                      <option key={group} value={group}>{group}</option>
                    )
                  )}
                </select>
              </label>

              {field('Address', 'address', 'Enter your address')}
            </div>
          </section>

          <section className="patient-profile-section emergency-section">
            <div className="patient-profile-section-heading">
              <span className="patient-profile-section-icon blue">
                <Phone size={20} />
              </span>
              <div>
                <h3>Emergency contact</h3>
                <p>Someone who can be contacted when needed</p>
              </div>
              <span className="patient-profile-section-tag">02</span>
            </div>

            <div className="patient-profile-grid">
              {field(
                "Contact person's name",
                'emergency_contact_name',
                'Enter contact name'
              )}
              {field(
                'Emergency phone',
                'emergency_contact_phone',
                'Enter emergency phone number'
              )}
            </div>
          </section>

          <section className="patient-profile-section">
            <div className="patient-profile-section-heading">
              <span className="patient-profile-section-icon purple">
                <Activity size={20} />
              </span>
              <div>
                <h3>Medical information</h3>
                <p>Health information provided by you</p>
              </div>
              <span className="patient-profile-section-tag">03</span>
            </div>

            <div className="patient-profile-grid single">
              {field(
                'Known allergies',
                'allergies',
                'Enter any known allergies',
                true
              )}
              {field(
                'Medical conditions',
                'medical_conditions',
                'Enter known medical conditions',
                true
              )}
              {field(
                'Medical history',
                'medical_history',
                'Enter relevant medical history',
                true
              )}
            </div>
          </section>

          {editing && (
            <div className="patient-profile-save-row">
              <button
                type="button"
                className="patient-profile-cancel"
                onClick={cancelEditing}
                disabled={saving}
              >
                <X size={16} />
                Cancel
              </button>

              <button
                type="submit"
                className="patient-profile-save"
                disabled={saving}
              >
                {saving ? (
                  <>
                    <Loader2 className="profile-spinner" size={17} />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save size={17} />
                    Save changes
                  </>
                )}
              </button>
            </div>
          )}
        </form>

        <div className="patient-profile-privacy">
          <span className="patient-profile-privacy-icon">
            <LockKeyhole size={19} />
          </span>
          <div>
            <strong>Your health information matters.</strong>
            <p>
              Your health information is private. Only share it with
              healthcare professionals when needed for your care.
              YDHYA does not replace professional medical advice.
            </p>
          </div>
          <ShieldCheck className="patient-profile-privacy-shield" size={23} />
        </div>

        <footer className="patient-profile-footer">
          <Heart size={14} />
          <span>Designed with care by YDHYA</span>
          <ChevronRight size={14} />
          <span>YOUR HEALTH. YOUR IDENTITY.</span>
        </footer>
      </div>
    </div>
  )
}

export default PatientProfile
