
import { useEffect, useState } from 'react'
import {
  Bell,
  HeartPulse,
  CalendarDays,
  UserRound,
  ShieldAlert,
  Save,
  Loader2,
} from 'lucide-react'
import { supabase } from './lib/supabase'
import './NotificationPreferences.css'

interface NotificationPreferencesProps {
  userId: string
}

interface Preferences {
  health_enabled: boolean
  appointments_enabled: boolean
  account_enabled: boolean
}

const defaultPreferences: Preferences = {
  health_enabled: true,
  appointments_enabled: true,
  account_enabled: true,
}

const settings = [
  {
    key: 'health_enabled',
    title: 'Health Notifications',
    description: 'Health updates and reminders.',
    icon: HeartPulse,
  },
  {
    key: 'appointments_enabled',
    title: 'Appointment Notifications',
    description: 'Booking, confirmation and cancellation updates.',
    icon: CalendarDays,
  },
  {
    key: 'account_enabled',
    title: 'Account & Security',
    description: 'Important account and security updates.',
    icon: UserRound,
  },
] as const

export default function NotificationPreferences({
  userId,
}: NotificationPreferencesProps) {
  const [preferences, setPreferences] =
    useState<Preferences>(defaultPreferences)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true

    const loadPreferences = async () => {
      if (!userId) {
        setLoading(false)
        setError('Please sign in to manage notification preferences.')
        return
      }

      setLoading(true)
      setError('')

      const { data, error } = await supabase
        .from('user_notification_preferences')
        .select(
          'health_enabled, appointments_enabled, account_enabled'
        )
        .eq('user_id', userId)
        .maybeSingle()

      if (!mounted) return

      if (error) {
        setError(error.message)
      } else if (data) {
        setPreferences({
          health_enabled: data.health_enabled,
          appointments_enabled: data.appointments_enabled,
          account_enabled: data.account_enabled,
        })
      } else {
        setPreferences(defaultPreferences)
      }

      setLoading(false)
    }

    void loadPreferences()

    return () => {
      mounted = false
    }
  }, [userId])

  const updatePreference = (
    key: keyof Preferences,
    checked: boolean
  ) => {
    setPreferences(current => ({
      ...current,
      [key]: checked,
    }))

    setMessage('')
    setError('')
  }

  const savePreferences = async () => {
    if (!userId) {
      setError('Please sign in first.')
      return
    }

    setSaving(true)
    setMessage('')
    setError('')

    const { error } = await supabase
      .from('user_notification_preferences')
      .upsert(
        {
          user_id: userId,
          ...preferences,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      )

    setSaving(false)

    if (error) {
      setError(error.message)
      return
    }

    setMessage('Your notification preferences have been saved.')
  }

  if (loading) {
    return (
      <div className="yd-preferences-loading">
        <Loader2 className="yd-spin" size={22} />
        Loading notification preferences...
      </div>
    )
  }

  return (
    <section className="yd-preferences-container">
      <div className="yd-preferences-heading">
        <div className="yd-preferences-heading-icon">
          <Bell size={23} />
        </div>

        <div>
          <h2>Notification Preferences</h2>
          <p>Choose which updates you want to receive.</p>
        </div>
      </div>

      <div className="yd-preferences-list">
        {settings.map(item => {
          const Icon = item.icon

          return (
            <div className="yd-preference-item" key={item.key}>
              <div className="yd-preference-icon">
                <Icon size={21} />
              </div>

              <div className="yd-preference-info">
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </div>

              <label className="yd-toggle">
                <input
                  type="checkbox"
                  checked={preferences[item.key]}
                  onChange={event =>
                    updatePreference(item.key, event.target.checked)
                  }
                />
                <span className="yd-toggle-slider" />
              </label>
            </div>
          )
        })}
      </div>

      <div className="yd-emergency-protection">
        <ShieldAlert size={21} />
        <div>
          <h3>Emergency Alerts</h3>
          <p>
            Emergency-related alerts are kept separate from these
            optional preferences and cannot be disabled here.
          </p>
        </div>
        <span className="yd-protected-label">Protected</span>
      </div>

      <button
        className="yd-save-preferences"
        onClick={savePreferences}
        disabled={saving}
      >
        {saving ? (
          <>
            <Loader2 className="yd-spin" size={18} />
            Saving...
          </>
        ) : (
          <>
            <Save size={18} />
            Save Preferences
          </>
        )}
      </button>

      {message && (
        <p className="yd-preferences-success" role="status">
          {message}
        </p>
      )}

      {error && (
        <p className="yd-preferences-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
