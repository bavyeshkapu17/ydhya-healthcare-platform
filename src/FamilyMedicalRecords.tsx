
import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from './lib/supabase'
import {
  FileText, Upload, Search, Download, Eye, Trash2,
  X, LoaderCircle, FolderOpen, CalendarDays
} from 'lucide-react'
import './FamilyMedicalRecords.css'

type FamilyMember = {
  id: string
  full_name: string
  relationship: string
}

type MedicalRecord = {
  id: string
  owner_user_id: string
  family_member_id: string
  title: string
  category: string
  file_name: string
  storage_path: string
  file_type: string
  file_size: number | null
  record_date: string | null
  description: string | null
  created_at: string
}

const categories = [
  'Prescription',
  'Lab Report',
  'Blood Test',
  'Scan / X-Ray',
  'Discharge Summary',
  'Vaccination',
  'Other',
]

const initialForm = {
  family_member_id: '',
  title: '',
  category: 'Prescription',
  record_date: '',
  description: '',
}

export default function FamilyMedicalRecords() {
  const [userId, setUserId] = useState('')
  const [members, setMembers] = useState<FamilyMember[]>([])
  const [records, setRecords] = useState<MedicalRecord[]>([])
  const [form, setForm] = useState(initialForm)
  const [file, setFile] = useState<File | null>(null)
  const [search, setSearch] = useState('')
  const [memberFilter, setMemberFilter] = useState('all')
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    setLoading(true)
    setError('')

    const { data: authData, error: authError } =
      await supabase.auth.getUser()

    if (authError || !authData.user) {
      setError('Please sign in to access family medical records.')
      setLoading(false)
      return
    }

    const id = authData.user.id
    setUserId(id)

    const [memberResult, recordResult] = await Promise.all([
      supabase
        .from('ydhya_family_members')
        .select('id, full_name, relationship')
        .eq('owner_user_id', id)
        .order('full_name'),

      supabase
        .from('ydhya_family_medical_records')
        .select('*')
        .eq('owner_user_id', id)
        .order('created_at', { ascending: false }),
    ])

    if (memberResult.error) {
      setError(memberResult.error.message)
      setLoading(false)
      return
    }

    if (recordResult.error) {
      setError(recordResult.error.message)
      setLoading(false)
      return
    }

    setMembers(memberResult.data || [])
    setRecords((recordResult.data || []) as MedicalRecord[])
    setLoading(false)
  }

  function openForm() {
    setForm({
      ...initialForm,
      family_member_id: members[0]?.id || '',
    })
    setFile(null)
    setError('')
    setSuccess('')
    setShowForm(true)
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!userId || !form.family_member_id || !file) {
      setError('Select a family member and a medical document.')
      return
    }

    const allowedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/png',
    ]

    if (!allowedTypes.includes(file.type)) {
      setError('Only PDF, JPG and PNG files are supported.')
      return
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('File size must not exceed 10 MB.')
      return
    }

    setUploading(true)
    setError('')
    setSuccess('')

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const path =
      `${userId}/${form.family_member_id}/${Date.now()}-${safeName}`

    const { error: uploadError } = await supabase.storage
      .from('family-medical-records')
      .upload(path, file, {
        contentType: file.type,
        upsert: false,
      })

    if (uploadError) {
      setError(uploadError.message)
      setUploading(false)
      return
    }

    const { error: insertError } = await supabase
      .from('ydhya_family_medical_records')
      .insert({
        owner_user_id: userId,
        family_member_id: form.family_member_id,
        title: form.title.trim(),
        category: form.category,
        file_name: file.name,
        storage_path: path,
        file_type: file.type,
        file_size: file.size,
        record_date: form.record_date || null,
        description: form.description.trim() || null,
      })

    if (insertError) {
      await supabase.storage
        .from('family-medical-records')
        .remove([path])

      setError(insertError.message)
      setUploading(false)
      return
    }

    setSuccess('Medical record uploaded successfully.')
    setShowForm(false)
    setForm(initialForm)
    setFile(null)
    await loadData()
    setUploading(false)
  }

  async function openRecord(record: MedicalRecord) {
    setError('')

    const { data, error: urlError } = await supabase.storage
      .from('family-medical-records')
      .createSignedUrl(record.storage_path, 300)

    if (urlError || !data?.signedUrl) {
      setError(urlError?.message || 'Unable to open this document.')
      return
    }

    window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
  }

  async function downloadRecord(record: MedicalRecord) {
    setError('')

    const { data, error: downloadError } = await supabase.storage
      .from('family-medical-records')
      .download(record.storage_path)

    if (downloadError || !data) {
      setError(downloadError?.message || 'Unable to download document.')
      return
    }

    const url = URL.createObjectURL(data)
    const link = document.createElement('a')
    link.href = url
    link.download = record.file_name
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  async function deleteRecord(record: MedicalRecord) {
    const confirmed = window.confirm(
      `Delete "${record.title}"? This cannot be undone.`
    )

    if (!confirmed) return

    setError('')
    setSuccess('')

    const { error: deleteError } = await supabase
      .from('ydhya_family_medical_records')
      .delete()
      .eq('id', record.id)
      .eq('owner_user_id', userId)

    if (deleteError) {
      setError(deleteError.message)
      return
    }

    const { error: storageError } = await supabase.storage
      .from('family-medical-records')
      .remove([record.storage_path])

    if (storageError) {
      setError(
        `Record entry deleted, but file cleanup failed: ${storageError.message}`
      )
    } else {
      setSuccess('Medical record deleted.')
    }

    await loadData()
  }

  function formatSize(bytes: number | null) {
    if (!bytes) return 'Unknown size'
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  }

  function memberName(memberId: string) {
    return members.find(member => member.id === memberId)?.full_name
      || 'Family member'
  }

  const filteredRecords = records.filter(record => {
    const matchesSearch =
      `${record.title} ${record.category} ${record.file_name}`
        .toLowerCase()
        .includes(search.toLowerCase())

    const matchesMember =
      memberFilter === 'all' ||
      record.family_member_id === memberFilter

    return matchesSearch && matchesMember
  })

  return (
    <div className="fmr-page">
      <div className="fmr-header">
        <div>
          <span className="fmr-eyebrow">YDHYA CARE</span>
          <h1>Family Medical Records</h1>
          <p>Securely organize medical documents for your family.</p>
        </div>

        <button
          className="fmr-primary-btn"
          onClick={openForm}
          disabled={members.length === 0}
        >
          <Upload size={18} /> Upload Record
        </button>
      </div>

      {error && <div className="fmr-message error">{error}</div>}
      {success && <div className="fmr-message success">{success}</div>}

      <div className="fmr-stats">
        <div className="fmr-stat">
          <FileText size={23} />
          <div>
            <span>Total documents</span>
            <strong>{records.length}</strong>
          </div>
        </div>

        <div className="fmr-stat">
          <FolderOpen size={23} />
          <div>
            <span>Family profiles</span>
            <strong>{members.length}</strong>
          </div>
        </div>
      </div>

      <div className="fmr-toolbar">
        <div className="fmr-search">
          <Search size={18} />
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Search medical records..."
          />
        </div>

        <select
          value={memberFilter}
          onChange={event => setMemberFilter(event.target.value)}
        >
          <option value="all">All family members</option>
          {members.map(member => (
            <option key={member.id} value={member.id}>
              {member.full_name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="fmr-empty">
          <LoaderCircle className="fmr-spinner" size={28} />
          <p>Loading medical records...</p>
        </div>
      ) : members.length === 0 ? (
        <div className="fmr-empty">
          <FolderOpen size={42} />
          <h3>Add a family profile first</h3>
          <p>Create a family member in Family Health Management before uploading records.</p>
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="fmr-empty">
          <FileText size={42} />
          <h3>No medical records found</h3>
          <p>Upload a document to start building your family's medical history.</p>
        </div>
      ) : (
        <div className="fmr-list">
          {filteredRecords.map(record => (
            <article className="fmr-record" key={record.id}>
              <div className="fmr-file-icon">
                <FileText size={25} />
              </div>

              <div className="fmr-record-info">
                <h3>{record.title}</h3>
                <p>{memberName(record.family_member_id)} · {record.category}</p>
                <div className="fmr-meta">
                  <span>{record.file_name}</span>
                  <span>{formatSize(record.file_size)}</span>
                  {record.record_date && (
                    <span>
                      <CalendarDays size={13} />
                      {record.record_date}
                    </span>
                  )}
                </div>
                {record.description && (
                  <p className="fmr-description">{record.description}</p>
                )}
              </div>

              <div className="fmr-actions">
                <button
                  title="View document"
                  aria-label="View document"
                  onClick={() => openRecord(record)}
                >
                  <Eye size={17} />
                </button>

                <button
                  title="Download document"
                  aria-label="Download document"
                  onClick={() => downloadRecord(record)}
                >
                  <Download size={17} />
                </button>

                <button
                  title="Delete document"
                  aria-label="Delete document"
                  className="fmr-delete-btn"
                  onClick={() => deleteRecord(record)}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {showForm && (
        <div className="fmr-modal-backdrop">
          <div className="fmr-modal">
            <div className="fmr-modal-header">
              <div>
                <span className="fmr-eyebrow">DOCUMENT UPLOAD</span>
                <h2>Add Medical Record</h2>
              </div>

              <button
                className="fmr-close-btn"
                onClick={() => setShowForm(false)}
                aria-label="Close"
              >
                <X />
              </button>
            </div>

            <form onSubmit={handleUpload}>
              <label>
                Family member *
                <select
                  required
                  value={form.family_member_id}
                  onChange={event =>
                    setForm({ ...form, family_member_id: event.target.value })
                  }
                >
                  <option value="">Select family member</option>
                  {members.map(member => (
                    <option key={member.id} value={member.id}>
                      {member.full_name} ({member.relationship})
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Document title *
                <input
                  required
                  value={form.title}
                  onChange={event =>
                    setForm({ ...form, title: event.target.value })
                  }
                  placeholder="Example: Blood Test Report"
                />
              </label>

              <label>
                Category *
                <select
                  value={form.category}
                  onChange={event =>
                    setForm({ ...form, category: event.target.value })
                  }
                >
                  {categories.map(category => (
                    <option key={category}>{category}</option>
                  ))}
                </select>
              </label>

              <label>
                Record date
                <input
                  type="date"
                  value={form.record_date}
                  onChange={event =>
                    setForm({ ...form, record_date: event.target.value })
                  }
                />
              </label>

              <label>
                Medical document *
                <input
                  type="file"
                  required
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  onChange={event => setFile(event.target.files?.[0] || null)}
                />
                <small>PDF, JPG or PNG · Maximum 10 MB</small>
              </label>

              <label>
                Description
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={event =>
                    setForm({ ...form, description: event.target.value })
                  }
                  placeholder="Optional document notes"
                />
              </label>

              <div className="fmr-form-actions">
                <button
                  type="button"
                  className="fmr-cancel-btn"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="fmr-primary-btn"
                  disabled={uploading}
                >
                  {uploading ? (
                    <>
                      <LoaderCircle className="fmr-spinner" size={17} />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Upload size={17} />
                      Upload Record
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
