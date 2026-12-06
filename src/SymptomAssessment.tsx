
import './SymptomAssessment.css'
import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Activity,
  Clock,
  FileText,
  Loader2,
  Save,
  Search,
  CalendarDays,
  Eye,
  Trash2,
  Printer,
  X,
} from 'lucide-react'
import { supabase } from './lib/supabase'

type Assessment = {
  id: string
  symptoms: string[]
  description: string | null
  duration: string
  severity: number
  additional_notes: string | null
  created_at: string
}

const symptomOptions = [
  'Headache', 'Fever', 'Cough', 'Sore throat',
  'Fatigue', 'Nausea', 'Stomach discomfort', 'Dizziness',
  'Body aches', 'Breathing discomfort', 'Skin irritation', 'Other',
]

const durations = [
  'Started today', '1–2 days', '3–7 days',
  '1–2 weeks', 'More than 2 weeks', 'Comes and goes',
]

export default function SymptomAssessment() {
  const [symptoms, setSymptoms] = useState<string[]>([])
  const [description, setDescription] = useState('')
  const [duration, setDuration] = useState('Started today')
  const [severity, setSeverity] = useState(5)
  const [notes, setNotes] = useState('')

  const [history, setHistory] = useState<Assessment[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [dateFilter, setDateFilter] = useState('all')
  const [selectedRecord, setSelectedRecord] = useState<Assessment | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Assessment | null>(null)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const loadHistory = useCallback(async () => {
    setLoading(true)
    setError('')

    const { data, error } = await supabase
      .from('symptom_assessments')
      .select('id, symptoms, description, duration, severity, additional_notes, created_at')
      .order('created_at', { ascending: false })
      .limit(20)

    if (error) {
      setError(error.message)
      setHistory([])
    } else {
      setHistory((data ?? []) as Assessment[])
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    void loadHistory()
  }, [loadHistory])

  const toggleSymptom = (symptom: string) => {
    setSymptoms(current =>
      current.includes(symptom)
        ? current.filter(item => item !== symptom)
        : [...current, symptom]
    )
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setMessage('')
    setError('')

    if (symptoms.length === 0) {
      setError('Please select at least one symptom.')
      return
    }

    setSaving(true)

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser()

      if (authError || !authData.user) {
        throw new Error('Please sign in again to save your assessment.')
      }

      const { error: insertError } = await supabase
        .from('symptom_assessments')
        .insert({
          user_id: authData.user.id,
          symptoms,
          description: description.trim() || null,
          duration,
          severity,
          additional_notes: notes.trim() || null,
        })

      if (insertError) throw insertError

      setSymptoms([])
      setDescription('')
      setDuration('Started today')
      setSeverity(5)
      setNotes('')
      setMessage('Assessment saved successfully.')

      await loadHistory()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save assessment.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return

    setDeleting(true)
    setError('')
    setMessage('')

    try {
      const { error: deleteError } = await supabase
        .from('symptom_assessments')
        .delete()
        .eq('id', deleteTarget.id)

      if (deleteError) throw deleteError

      if (selectedRecord?.id === deleteTarget.id) {
        setSelectedRecord(null)
      }

      setDeleteTarget(null)
      setMessage('Assessment deleted successfully.')
      await loadHistory()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete assessment.')
    } finally {
      setDeleting(false)
    }
  }

  const handlePrint = (record: Assessment) => {
    setSelectedRecord(record)

    // Allow the selected report to render before opening print.
    window.setTimeout(() => window.print(), 100)
  }

  const filteredHistory = history.filter(record => {
    const query = searchTerm.toLowerCase().trim()

    const matchesSearch =
      !query ||
      record.symptoms.join(' ').toLowerCase().includes(query) ||
      (record.description ?? '').toLowerCase().includes(query) ||
      record.duration.toLowerCase().includes(query) ||
      (record.additional_notes ?? '').toLowerCase().includes(query)

    const recordDate = new Date(record.created_at)
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const sevenDaysAgo = new Date()
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

    let matchesDate = true

    if (dateFilter === 'today') matchesDate = recordDate >= today
    if (dateFilter === '7days') matchesDate = recordDate >= sevenDaysAgo
    if (dateFilter === '30days') matchesDate = recordDate >= thirtyDaysAgo

    return matchesSearch && matchesDate
  })

  return (
    <div className="symptom-page">

      <div className="symptom-header no-print">
        <div>
          <span className="eyebrow">YDHYA HEALTH TOOLS</span>
          <h1>Symptom Assessment</h1>
          <p>Record your symptoms and keep your health information organized.</p>
        </div>
        <Activity size={34} />
      </div>

      <form className="symptom-form no-print" onSubmit={handleSubmit}>
        <h2>Describe how you're feeling</h2>

        <div className="symptom-field">
          <label>1. Select your symptoms</label>
          <div className="symptom-options">
            {symptomOptions.map(symptom => (
              <label
                className={`symptom-option ${symptoms.includes(symptom) ? 'selected' : ''}`}
                key={symptom}
              >
                <input
                  type="checkbox"
                  checked={symptoms.includes(symptom)}
                  onChange={() => toggleSymptom(symptom)}
                />
                {symptom}
              </label>
            ))}
          </div>
        </div>

        <div className="symptom-field">
          <label htmlFor="symptom-description">2. Describe your symptoms</label>
          <textarea
            id="symptom-description"
            value={description}
            onChange={event => setDescription(event.target.value)}
            placeholder="Describe what you are experiencing..."
            rows={4}
            maxLength={2000}
          />
        </div>

        <div className="symptom-field">
          <label htmlFor="symptom-duration">
            <Clock size={16} /> 3. How long have you experienced this?
          </label>
          <select
            id="symptom-duration"
            value={duration}
            onChange={event => setDuration(event.target.value)}
          >
            {durations.map(item => <option key={item}>{item}</option>)}
          </select>
        </div>

        <div className="symptom-field">
          <label htmlFor="symptom-severity">
            4. How severe does it feel? ({severity}/10)
          </label>
          <input
            id="symptom-severity"
            type="range"
            min="1"
            max="10"
            value={severity}
            onChange={event => setSeverity(Number(event.target.value))}
          />
          <div className="severity-labels">
            <span>1 — Mild</span>
            <span>10 — Very severe</span>
          </div>
        </div>

        <div className="symptom-field">
          <label htmlFor="symptom-notes">5. Additional information (optional)</label>
          <textarea
            id="symptom-notes"
            value={notes}
            onChange={event => setNotes(event.target.value)}
            placeholder="Add any other relevant information..."
            rows={3}
            maxLength={2000}
          />
        </div>

        {error && <p className="symptom-error" role="alert">{error}</p>}
        {message && <p className="symptom-success" role="status">{message}</p>}

        <button type="submit" className="primary-button" disabled={saving}>
          {saving ? <Loader2 size={18} /> : <Save size={18} />}
          {saving ? 'Saving...' : 'Save Assessment'}
        </button>
      </form>

      <section className="symptom-history no-print">
        <div className="symptom-history-heading">
          <div>
            <h2><FileText size={20} /> Assessment History</h2>
            <p>Your recent saved assessments</p>
          </div>
        </div>

        <div className="symptom-history-filters">
          <div className="symptom-search-box">
            <Search size={18} />
            <input
              type="search"
              placeholder="Search symptoms, notes or duration..."
              value={searchTerm}
              onChange={event => setSearchTerm(event.target.value)}
              aria-label="Search assessment history"
            />
          </div>

          <div className="symptom-date-filter">
            <CalendarDays size={18} />
            <select
              value={dateFilter}
              onChange={event => setDateFilter(event.target.value)}
              aria-label="Filter assessments by date"
            >
              <option value="all">All time</option>
              <option value="today">Today</option>
              <option value="7days">Last 7 days</option>
              <option value="30days">Last 30 days</option>
            </select>
          </div>
        </div>

        {error && <p className="symptom-error" role="alert">{error}</p>}
        {message && <p className="symptom-success" role="status">{message}</p>}

        {loading ? (
          <p>Loading assessment history...</p>
        ) : history.length === 0 ? (
          <p className="symptom-empty">No assessments saved yet.</p>
        ) : filteredHistory.length === 0 ? (
          <p className="symptom-empty">No matching assessments found.</p>
        ) : (
          <div className="symptom-history-list">
            {filteredHistory.map(record => (
              <article className="symptom-history-card" key={record.id}>
                <div className="symptom-history-top">
                  <strong>{new Date(record.created_at).toLocaleString('en-IN')}</strong>
                  <span>Severity: {record.severity}/10</span>
                </div>

                <p><strong>Symptoms:</strong> {record.symptoms.join(', ')}</p>
                <p><strong>Duration:</strong> {record.duration}</p>

                <div className="symptom-record-actions">
                  <button type="button" onClick={() => setSelectedRecord(record)}>
                    <Eye size={16} /> View details
                  </button>

                  <button type="button" onClick={() => handlePrint(record)}>
                    <Printer size={16} /> Export PDF
                  </button>

                  <button
                    type="button"
                    className="delete-action"
                    onClick={() => setDeleteTarget(record)}
                  >
                    <Trash2 size={16} /> Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        <p className="symptom-results-count">
          Showing {filteredHistory.length} of {history.length} loaded assessments
        </p>
      </section>

      {/* Full assessment details */}
      {selectedRecord && (
        <div className="symptom-modal-backdrop no-print" onClick={() => setSelectedRecord(null)}>
          <section
            className="symptom-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="assessment-detail-title"
            onClick={event => event.stopPropagation()}
          >
            <div className="symptom-modal-heading">
              <div>
                <span className="eyebrow">YDHYA HEALTH RECORD</span>
                <h2 id="assessment-detail-title">Assessment Details</h2>
              </div>
              <button
                type="button"
                aria-label="Close details"
                onClick={() => setSelectedRecord(null)}
              >
                <X size={20} />
              </button>
            </div>

            <p><strong>Date:</strong> {new Date(selectedRecord.created_at).toLocaleString('en-IN')}</p>
            <p><strong>Symptoms:</strong> {selectedRecord.symptoms.join(', ')}</p>
            <p><strong>Description:</strong> {selectedRecord.description || 'Not provided'}</p>
            <p><strong>Duration:</strong> {selectedRecord.duration}</p>
            <p><strong>Severity:</strong> {selectedRecord.severity}/10</p>
            <p><strong>Additional information:</strong> {selectedRecord.additional_notes || 'Not provided'}</p>

            <button
              type="button"
              className="primary-button"
              onClick={() => handlePrint(selectedRecord)}
            >
              <Printer size={17} /> Print / Save as PDF
            </button>
          </section>
        </div>
      )}

      {/* Delete confirmation */}
      {deleteTarget && (
        <div className="symptom-modal-backdrop no-print" onClick={() => !deleting && setDeleteTarget(null)}>
          <section
            className="symptom-modal delete-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-assessment-title"
            onClick={event => event.stopPropagation()}
          >
            <h2 id="delete-assessment-title">Delete assessment?</h2>
            <p>This will permanently delete this assessment from your history.</p>

            <div className="symptom-modal-actions">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="confirm-delete"
                onClick={() => void handleDelete()}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Yes, delete'}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Printable report */}
      {selectedRecord && (
        <section className="symptom-print-report">
          <h1>YDHYA — Symptom Assessment Report</h1>
          <p><strong>Assessment date:</strong> {new Date(selectedRecord.created_at).toLocaleString('en-IN')}</p>
          <p><strong>Symptoms:</strong> {selectedRecord.symptoms.join(', ')}</p>
          <p><strong>Description:</strong> {selectedRecord.description || 'Not provided'}</p>
          <p><strong>Duration:</strong> {selectedRecord.duration}</p>
          <p><strong>Severity:</strong> {selectedRecord.severity}/10</p>
          <p><strong>Additional information:</strong> {selectedRecord.additional_notes || 'Not provided'}</p>
          <hr />
          <p>This report records information entered by the patient. It is not a medical diagnosis.</p>
        </section>
      )}

      <p className="symptom-disclaimer no-print">
        This tool records information for your personal health history.
        It does not provide a diagnosis or replace advice from a qualified
        healthcare professional. Seek urgent medical help if you experience
        an emergency.
      </p>
    </div>
  )
}
