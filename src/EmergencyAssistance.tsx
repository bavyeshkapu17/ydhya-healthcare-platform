
import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Phone,
  MapPin,
  ShieldCheck,
  Clock,
} from 'lucide-react'
import { supabase } from './lib/supabase'
import './EmergencyAssistance.css'

type EmergencyRequest = {
  id: string
  emergency_type: string
  status: string
  created_at: string
  location_shared: boolean
}

type EmergencyContact = {
  id: string
  contact_name: string
  phone: string
  relationship: string | null
  is_primary: boolean
}

export default function EmergencyAssistance() {
  const [contactName, setContactName] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [requests, setRequests] = useState<EmergencyRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [shareLocation, setShareLocation] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    void loadEmergencyData()
  }, [])

  async function loadEmergencyData() {
    setLoading(true)
    setError('')

    const { data: auth, error: authError } =
      await supabase.auth.getUser()

    if (authError || !auth.user) {
      setError('Please sign in to use Emergency Assistance.')
      setLoading(false)
      return
    }

    const [contactResult, requestResult] = await Promise.all([
      supabase
        .from('emergency_contacts')
        .select('id, contact_name, phone, relationship, is_primary')
        .eq('user_id', auth.user.id)
        .eq('is_primary', true)
        .maybeSingle(),

      supabase
        .from('emergency_requests')
        .select('id, emergency_type, status, created_at, location_shared')
        .eq('user_id', auth.user.id)
        .order('created_at', { ascending: false })
        .limit(10),
    ])

    if (contactResult.error) {
      setError('Unable to load your primary emergency contact.')
      setContactName('')
      setContactPhone('')
    } else {
      const contact = contactResult.data as EmergencyContact | null
      setContactName(contact?.contact_name || '')
      setContactPhone(contact?.phone || '')
    }

    if (requestResult.error) {
      setError('Unable to load emergency request history.')
    } else {
      setRequests(requestResult.data || [])
    }

    setLoading(false)
  }

  async function sendSOS() {
    if (sending) return

    const confirmed = window.confirm(
      'Do you need emergency assistance? This will create an emergency request in YDHYA. It will not automatically contact police or hospitals.'
    )

    if (!confirmed) return

    setSending(true)
    setMessage('')
    setError('')

    try {
      const { data: auth, error: authError } =
        await supabase.auth.getUser()

      if (authError || !auth.user) {
        throw new Error('Please sign in again.')
      }

      let latitude: number | null = null
      let longitude: number | null = null
      let locationWasShared = false

      if (shareLocation) {
        if (!navigator.geolocation) {
          throw new Error(
            'Location sharing is not supported by this browser.'
          )
        }

        const position = await new Promise<GeolocationPosition>(
          (resolve, reject) => {
            navigator.geolocation.getCurrentPosition(
              resolve,
              reject,
              { enableHighAccuracy: true, timeout: 10000 }
            )
          }
        )

        latitude = position.coords.latitude
        longitude = position.coords.longitude
        locationWasShared = true
      }

      const { data, error: insertError } = await supabase
        .from('emergency_requests')
        .insert({
          user_id: auth.user.id,
          emergency_type: 'General emergency',
          message: 'Manual SOS request',
          location_latitude: latitude,
          location_longitude: longitude,
          location_shared: locationWasShared,
        })
        .select('id, emergency_type, status, created_at, location_shared')
        .single()

      if (insertError) throw insertError

      setRequests(previous => [data, ...previous].slice(0, 10))

      setMessage(
        'Your SOS request has been saved in YDHYA. Emergency services and contacts have NOT been notified.'
      )
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : 'Unable to create SOS request.'

      setError(errorMessage)
    } finally {
      setSending(false)
    }
  }

  if (loading) {
    return (
      <div className="emergency-page">
        Loading emergency assistance...
      </div>
    )
  }

  return (
    <div className="emergency-page">
      <div className="emergency-heading">
        <span className="emergency-eyebrow">
          YDHYA SAFETY CENTER
        </span>
        <h1>Emergency Assistance</h1>
        <p>
          Request assistance and access important emergency contacts.
        </p>
      </div>

      <section className="emergency-call-card">
        <div className="emergency-call-icon">
          <Phone size={25} />
        </div>

        <div>
          <h2>India Emergency Helpline</h2>
          <p>For immediate emergency assistance, call 112.</p>
        </div>

        <a href="tel:112" className="emergency-call-button">
          Call 112
        </a>
      </section>

      <section className="emergency-sos-card">
        <div className="emergency-sos-icon">
          <AlertTriangle size={30} />
        </div>

        <h2>Need emergency assistance?</h2>
        <p>
          Create an SOS request in your YDHYA account. This records
          your request but does not itself dispatch emergency services.
        </p>

        <label className="emergency-location-option">
          <input
            type="checkbox"
            checked={shareLocation}
            onChange={event =>
              setShareLocation(event.target.checked)
            }
          />
          <MapPin size={18} />
          Share my current location with this request
        </label>

        <button
          className="emergency-sos-button"
          onClick={sendSOS}
          disabled={sending}
          type="button"
        >
          {sending
            ? 'Creating request...'
            : 'REQUEST SOS ASSISTANCE'}
        </button>

        {message && (
          <div className="emergency-success" role="status">
            <ShieldCheck size={19} />
            {message}
          </div>
        )}

        {error && (
          <div className="emergency-error" role="alert">
            {error}
          </div>
        )}
      </section>

      <section className="emergency-contact-card">
        <h2>Primary Emergency Contact</h2>

        {contactName || contactPhone ? (
          <>
            <p>
              <strong>Name:</strong>{' '}
              {contactName || 'Not provided'}
            </p>

            <p>
              <strong>Phone:</strong>{' '}
              {contactPhone || 'Not provided'}
            </p>

            {contactPhone && (
              <a
                href={`tel:${contactPhone}`}
                className="emergency-contact-call"
              >
                <Phone size={17} />
                Call emergency contact
              </a>
            )}
          </>
        ) : (
          <p>
            No primary emergency contact selected. Open Emergency
            Contacts and mark one of your saved contacts as Primary.
          </p>
        )}
      </section>

      <section className="emergency-history-card">
        <h2>
          <Clock size={20} /> Recent SOS Requests
        </h2>

        {requests.length === 0 ? (
          <p>No SOS requests recorded.</p>
        ) : (
          requests.map(request => (
            <div
              className="emergency-history-item"
              key={request.id}
            >
              <div>
                <strong>{request.emergency_type}</strong>
                <p>
                  {new Date(request.created_at).toLocaleString()}
                </p>
                <small>
                  {request.location_shared
                    ? 'Location included'
                    : 'No location shared'}
                </small>
              </div>

              <span
                className={`emergency-status ${request.status}`}
              >
                {request.status}
              </span>
            </div>
          ))
        )}
      </section>

      <p className="emergency-disclaimer">
        YDHYA SOS currently records requests only. It does not
        automatically contact police, ambulance services, hospitals
        or emergency contacts. For immediate danger, call 112 directly.
      </p>
    </div>
  )
}
