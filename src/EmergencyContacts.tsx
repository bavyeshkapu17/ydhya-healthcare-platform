import './EmergencyContacts.css'
import { useEffect, useState } from 'react'
import {
  Phone,
  UserRound,
  Star,
  Trash2,
  Save,
  Loader2,
} from 'lucide-react'
import { supabase } from './lib/supabase'

type Contact = {
  id: string
  contact_name: string
  phone: string
  relationship: string | null
  is_primary: boolean
}

export default function EmergencyContacts() {
  const [contacts, setContacts] = useState<Contact[]>([])
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [relationship, setRelationship] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function loadContacts() {
    setLoading(true)
    setError('')

    const { data, error } = await supabase
      .from('emergency_contacts')
      .select('*')
      .order('is_primary', { ascending: false })
      .order('created_at', { ascending: false })

    if (error) {
      setError(error.message)
    } else {
      setContacts(data || [])
    }

    setLoading(false)
  }

  useEffect(() => {
    void loadContacts()
  }, [])

  function resetForm() {
    setName('')
    setPhone('')
    setRelationship('')
    setEditingId(null)
  }

  async function saveContact(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (saving) return

    if (!name.trim() || !phone.trim()) {
      setError('Enter the contact name and phone number.')
      return
    }

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const { data: auth } = await supabase.auth.getUser()

      if (!auth.user) {
        throw new Error('Please sign in again.')
      }

      const contactData = {
        contact_name: name.trim(),
        phone: phone.trim(),
        relationship: relationship.trim() || null,
      }

      if (editingId) {
        const { error } = await supabase
          .from('emergency_contacts')
          .update(contactData)
          .eq('id', editingId)

        if (error) throw error

        setSuccess('Contact updated successfully.')
      } else {
        const { error } = await supabase
          .from('emergency_contacts')
          .insert({
            ...contactData,
            user_id: auth.user.id,
          })

        if (error) throw error

        setSuccess('Contact added successfully.')
      }

      resetForm()
      await loadContacts()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save contact.'
      )
    } finally {
      setSaving(false)
    }
  }

  function startEdit(contact: Contact) {
    setEditingId(contact.id)
    setName(contact.contact_name)
    setPhone(contact.phone)
    setRelationship(contact.relationship || '')
    setError('')
    setSuccess('')
  }

  async function deleteContact(id: string) {
    if (!window.confirm('Delete this emergency contact?')) return

    const { error } = await supabase
      .from('emergency_contacts')
      .delete()
      .eq('id', id)

    if (error) {
      setError(error.message)
      return
    }

    setSuccess('Contact deleted.')
    if (editingId === id) resetForm()
    await loadContacts()
  }

  async function makePrimary(id: string) {
    setError('')
    setSuccess('')

    const { data: auth } = await supabase.auth.getUser()

    if (!auth.user) {
      setError('Please sign in again.')
      return
    }

    const { error: clearError } = await supabase
      .from('emergency_contacts')
      .update({ is_primary: false })
      .eq('user_id', auth.user.id)

    if (clearError) {
      setError(clearError.message)
      return
    }

    const { error: updateError } = await supabase
      .from('emergency_contacts')
      .update({ is_primary: true })
      .eq('id', id)

    if (updateError) {
      setError(updateError.message)
      await loadContacts()
      return
    }

    setSuccess('Primary contact updated.')
    await loadContacts()
  }

  if (loading) {
    return <p>Loading emergency contacts...</p>
  }

  return (
    <div className="emergency-contacts-page">
      <header>
        <h1>Emergency Contact Management</h1>
        <p>Manage the trusted people you may need help contacting.</p>
      </header>

      {error && <p role="alert" className="ec-error">{error}</p>}
      {success && <p role="status" className="ec-success">{success}</p>}

      <form onSubmit={saveContact} className="ec-form">
        <h2>{editingId ? 'Edit contact' : 'Add a trusted contact'}</h2>

        <label>
          Contact name
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Full name"
            required
          />
        </label>

        <label>
          Phone number
          <input
            type="tel"
            value={phone}
            onChange={e => setPhone(e.target.value)}
            placeholder="Phone number"
            required
          />
        </label>

        <label>
          Relationship
          <input
            value={relationship}
            onChange={e => setRelationship(e.target.value)}
            placeholder="Example: Parent, guardian, relative"
          />
        </label>

        <button type="submit" disabled={saving}>
          {saving ? <Loader2 size={17} /> : <Save size={17} />}
          {editingId ? 'Update contact' : 'Add contact'}
        </button>

        {editingId && (
          <button type="button" onClick={resetForm}>
            Cancel
          </button>
        )}
      </form>

      <section className="ec-list">
        <h2>Saved contacts ({contacts.length})</h2>

        {contacts.length === 0 ? (
          <p>No emergency contacts added yet.</p>
        ) : (
          contacts.map(contact => (
            <article key={contact.id} className="ec-card">
              <div>
                <h3>
                  <UserRound size={17} />
                  {contact.contact_name}
                  {contact.is_primary && (
                    <span className="ec-primary">Primary</span>
                  )}
                </h3>

                <p><Phone size={15} /> {contact.phone}</p>
                <small>{contact.relationship || 'Relationship not specified'}</small>
              </div>

              <div className="ec-actions">
                {!contact.is_primary && (
                  <button
                    type="button"
                    onClick={() => void makePrimary(contact.id)}
                    title="Make primary"
                  >
                    <Star size={17} />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => startEdit(contact)}
                  title="Edit contact"
                >
                  Edit
                </button>

                <button
                  type="button"
                  onClick={() => void deleteContact(contact.id)}
                  title="Delete contact"
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  )
}
