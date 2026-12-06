
import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from './lib/supabase'
import {
  Users, UserPlus, Search, Pencil, Trash2, X, Heart,
  CalendarDays, Phone, Droplets, UsersRound,
  LoaderCircle, Camera
} from 'lucide-react'
import './FamilyHealthManagement.css'

type FamilyMember = {
  id: string
  owner_user_id: string
  full_name: string
  relationship: string
  date_of_birth: string | null
  gender: string | null
  blood_group: string | null
  phone: string | null
  notes: string | null
  photo_path: string | null
  created_at: string
}

const emptyForm = {
  full_name: '',
  relationship: '',
  date_of_birth: '',
  gender: '',
  blood_group: '',
  phone: '',
  notes: '',
}

export default function FamilyHealthManagement() {
  const [members, setMembers] = useState<FamilyMember[]>([])
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [userId, setUserId] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingMemberId, setUploadingMemberId] = useState<string | null>(null)
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({})
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    loadMembers()
  }, [])

  async function loadMembers() {
    setLoading(true)
    setError('')

    const { data: authData, error: authError } =
      await supabase.auth.getUser()

    if (authError || !authData.user) {
      setError('Please sign in to manage family profiles.')
      setLoading(false)
      return
    }

    const currentUserId = authData.user.id
    setUserId(currentUserId)

    const { data, error: fetchError } = await supabase
      .from('ydhya_family_members')
      .select('*')
      .eq('owner_user_id', currentUserId)
      .order('created_at', { ascending: false })

    if (fetchError) {
      setError(fetchError.message)
      setLoading(false)
      return
    }

    const familyMembers = (data || []) as FamilyMember[]
    setMembers(familyMembers)

    const urlEntries = await Promise.all(
      familyMembers.map(async member => {
        if (!member.photo_path) return [member.id, ''] as const

        const { data: signedData } = await supabase.storage
          .from('family-profile-photos')
          .createSignedUrl(member.photo_path, 3600)

        return [member.id, signedData?.signedUrl || ''] as const
      })
    )

    setPhotoUrls(Object.fromEntries(urlEntries))
    setLoading(false)
  }

  function openAddForm() {
    setForm(emptyForm)
    setEditingId(null)
    setError('')
    setSuccess('')
    setShowForm(true)
  }

  function openEditForm(member: FamilyMember) {
    setForm({
      full_name: member.full_name,
      relationship: member.relationship,
      date_of_birth: member.date_of_birth || '',
      gender: member.gender || '',
      blood_group: member.blood_group || '',
      phone: member.phone || '',
      notes: member.notes || '',
    })
    setEditingId(member.id)
    setError('')
    setSuccess('')
    setShowForm(true)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!userId || !form.full_name.trim() || !form.relationship) {
      setError('Please enter the name and relationship.')
      return
    }

    setSaving(true)
    setError('')
    setSuccess('')

    const payload = {
      full_name: form.full_name.trim(),
      relationship: form.relationship,
      date_of_birth: form.date_of_birth || null,
      gender: form.gender || null,
      blood_group: form.blood_group || null,
      phone: form.phone.trim() || null,
      notes: form.notes.trim() || null,
      updated_at: new Date().toISOString(),
    }

    const result = editingId
      ? await supabase
          .from('ydhya_family_members')
          .update(payload)
          .eq('id', editingId)
          .eq('owner_user_id', userId)
      : await supabase
          .from('ydhya_family_members')
          .insert({ ...payload, owner_user_id: userId })

    if (result.error) {
      setError(result.error.message)
    } else {
      setSuccess(editingId ? 'Family profile updated.' : 'Family member added.')
      setShowForm(false)
      setForm(emptyForm)
      setEditingId(null)
      await loadMembers()
    }

    setSaving(false)
  }

  async function uploadFamilyPhoto(member: FamilyMember, file: File) {
    if (!userId) return

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']

    if (!allowedTypes.includes(file.type)) {
      setError('Please select a JPG, PNG or WebP image.')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Image size must be 5 MB or less.')
      return
    }

    setUploadingMemberId(member.id)
    setError('')
    setSuccess('')

    const extension =
      file.type === 'image/jpeg' ? 'jpg' :
      file.type === 'image/png' ? 'png' : 'webp'

    const path = `${userId}/${member.id}/${Date.now()}.${extension}`

    const { error: uploadError } = await supabase.storage
      .from('family-profile-photos')
      .upload(path, file, {
        contentType: file.type,
        upsert: false,
      })

    if (uploadError) {
      setError(uploadError.message)
      setUploadingMemberId(null)
      return
    }

    const { error: updateError } = await supabase
      .from('ydhya_family_members')
      .update({ photo_path: path })
      .eq('id', member.id)
      .eq('owner_user_id', userId)

    if (updateError) {
      await supabase.storage.from('family-profile-photos').remove([path])
      setError(updateError.message)
      setUploadingMemberId(null)
      return
    }

    if (member.photo_path) {
      const { error: removeError } = await supabase.storage
        .from('family-profile-photos')
        .remove([member.photo_path])

      if (removeError) console.error(removeError.message)
    }

    setSuccess('Profile photo updated.')
    await loadMembers()
    setUploadingMemberId(null)
  }

  async function deleteMember(member: FamilyMember) {
    const confirmed = window.confirm(
      `Delete the family profile for ${member.full_name}?`
    )

    if (!confirmed) return

    setError('')
    setSuccess('')

    const { error: deleteError } = await supabase
      .from('ydhya_family_members')
      .delete()
      .eq('id', member.id)
      .eq('owner_user_id', userId)

    if (deleteError) {
      setError(deleteError.message)
      return
    }

    if (member.photo_path) {
      const { error: photoError } = await supabase.storage
        .from('family-profile-photos')
        .remove([member.photo_path])

      if (photoError) console.error(photoError.message)
    }

    setMembers(current => current.filter(item => item.id !== member.id))
    setPhotoUrls(current => {
      const updated = { ...current }
      delete updated[member.id]
      return updated
    })

    setSuccess('Family profile deleted.')
  }

  function calculateAge(date: string | null) {
    if (!date) return 'Not provided'

    const birth = new Date(`${date}T00:00:00`)
    if (Number.isNaN(birth.getTime())) return 'Not provided'

    const today = new Date()
    let age = today.getFullYear() - birth.getFullYear()

    if (
      today.getMonth() < birth.getMonth() ||
      (today.getMonth() === birth.getMonth() &&
        today.getDate() < birth.getDate())
    ) age--

    return `${age} years`
  }

  const filteredMembers = members.filter(member =>
    `${member.full_name} ${member.relationship}`
      .toLowerCase()
      .includes(search.toLowerCase())
  )

  return (
    <div className="family-page">
      <div className="family-header">
        <div>
          <span className="family-eyebrow">YDHYA CARE</span>
          <h1>Family Health Management</h1>
          <p>Organize your family's basic health profiles in one place.</p>
        </div>

        <button className="family-add-btn" onClick={openAddForm}>
          <UserPlus size={18} /> Add Family Member
        </button>
      </div>

      <div className="family-stats">
        <div className="family-stat-card">
          <div className="family-stat-icon"><UsersRound /></div>
          <div>
            <span>Total family members</span>
            <strong>{members.length}</strong>
          </div>
        </div>

        <div className="family-stat-card">
          <div className="family-stat-icon"><Heart /></div>
          <div>
            <span>Profiles registered</span>
            <strong>{members.length}</strong>
          </div>
        </div>
      </div>

      {error && <div className="family-message error">{error}</div>}
      {success && <div className="family-message success">{success}</div>}

      <div className="family-toolbar">
        <div className="family-search">
          <Search size={18} />
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Search family members..."
          />
        </div>
        <span>{filteredMembers.length} profiles</span>
      </div>

      {loading ? (
        <div className="family-loading">
          <LoaderCircle className="family-spinner" size={28} />
          <p>Loading family profiles...</p>
        </div>
      ) : filteredMembers.length === 0 ? (
        <div className="family-empty">
          <Users size={42} />
          <h3>{search ? 'No matching profiles' : 'No family members yet'}</h3>
          <p>
            {search
              ? 'Try another search.'
              : 'Add a family member to start organizing your family profiles.'}
          </p>
          {!search && (
            <button className="family-add-btn" onClick={openAddForm}>
              <UserPlus size={17} /> Add First Member
            </button>
          )}
        </div>
      ) : (
        <div className="family-grid">
          {filteredMembers.map(member => (
            <article className="family-card" key={member.id}>
              <div className="family-card-top">
                <div className="family-photo-group">
                  <div className="family-avatar">
                    {photoUrls[member.id] ? (
                      <img
                        src={photoUrls[member.id]}
                        alt={`${member.full_name} profile`}
                      />
                    ) : (
                      member.full_name.charAt(0).toUpperCase()
                    )}
                  </div>

                  <label
                    htmlFor={`family-photo-${member.id}`}
                    className="family-camera-btn"
                    title="Change profile photo"
                    aria-label="Change profile photo"
                  >
                    {uploadingMemberId === member.id ? (
                      <LoaderCircle className="family-spinner" size={17} />
                    ) : (
                      <Camera size={17} />
                    )}
                  </label>

                  <input
                    id={`family-photo-${member.id}`}
                    className="family-photo-input"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploadingMemberId !== null}
                    onChange={event => {
                      const file = event.target.files?.[0]
                      if (file) uploadFamilyPhoto(member, file)
                      event.target.value = ''
                    }}
                  />
                </div>

                <div className="family-card-actions">
                  <button
                    aria-label={`Edit ${member.full_name}`}
                    onClick={() => openEditForm(member)}
                  >
                    <Pencil size={17} />
                  </button>
                  <button
                    aria-label={`Delete ${member.full_name}`}
                    onClick={() => deleteMember(member)}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </div>

              <h3>{member.full_name}</h3>
              <span className="family-relationship">{member.relationship}</span>

              <div className="family-details">
                <div>
                  <CalendarDays size={16} />
                  <span>{calculateAge(member.date_of_birth)}</span>
                </div>
                <div>
                  <Droplets size={16} />
                  <span>{member.blood_group || 'Blood group not provided'}</span>
                </div>
                <div>
                  <Phone size={16} />
                  <span>{member.phone || 'Phone not provided'}</span>
                </div>
              </div>

              {member.notes && (
                <p className="family-notes">{member.notes}</p>
              )}
            </article>
          ))}
        </div>
      )}

      {showForm && (
        <div className="family-modal-backdrop">
          <div className="family-modal">
            <div className="family-modal-header">
              <div>
                <span className="family-eyebrow">FAMILY PROFILE</span>
                <h2>{editingId ? 'Edit Member' : 'Add Family Member'}</h2>
              </div>
              <button
                className="family-close-btn"
                onClick={() => setShowForm(false)}
                aria-label="Close form"
              >
                <X />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <label>
                Full name *
                <input
                  required
                  value={form.full_name}
                  onChange={e => setForm({ ...form, full_name: e.target.value })}
                  placeholder="Enter full name"
                />
              </label>

              <label>
                Relationship *
                <select
                  required
                  value={form.relationship}
                  onChange={e => setForm({ ...form, relationship: e.target.value })}
                >
                  <option value="">Select relationship</option>
                  {[
                    'Self', 'Father', 'Mother', 'Spouse', 'Son',
                    'Daughter', 'Brother', 'Sister', 'Grandfather',
                    'Grandmother', 'Other'
                  ].map(item => <option key={item}>{item}</option>)}
                </select>
              </label>

              <div className="family-form-row">
                <label>
                  Date of birth
                  <input
                    type="date"
                    value={form.date_of_birth}
                    onChange={e => setForm({ ...form, date_of_birth: e.target.value })}
                  />
                </label>
                <label>
                  Gender
                  <select
                    value={form.gender}
                    onChange={e => setForm({ ...form, gender: e.target.value })}
                  >
                    <option value="">Select</option>
                    <option>Male</option>
                    <option>Female</option>
                    <option>Other</option>
                    <option>Prefer not to say</option>
                  </select>
                </label>
              </div>

              <div className="family-form-row">
                <label>
                  Blood group
                  <select
                    value={form.blood_group}
                    onChange={e => setForm({ ...form, blood_group: e.target.value })}
                  >
                    <option value="">Not provided</option>
                    {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(group => (
                      <option key={group}>{group}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Phone number
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={e => setForm({ ...form, phone: e.target.value })}
                    placeholder="Optional"
                  />
                </label>
              </div>

              <label>
                Notes
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={e => setForm({ ...form, notes: e.target.value })}
                  placeholder="Optional general notes"
                />
              </label>

              <div className="family-form-actions">
                <button
                  type="button"
                  className="family-cancel-btn"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="family-add-btn" disabled={saving}>
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
