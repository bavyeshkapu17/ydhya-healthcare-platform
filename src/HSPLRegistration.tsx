
import { useEffect, useState } from 'react'
import type { FormEvent, ChangeEvent } from 'react'
import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Hospital,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserRound,
} from 'lucide-react'
import { supabase } from './lib/supabase'

type HospitalForm = {
  name: string
  registration_number: string
  hospital_type: string
  email: string
  phone: string
  address: string
  city: string
  state: string
  pincode: string
  description: string
}

const initialForm: HospitalForm = {
  name: '',
  registration_number: '',
  hospital_type: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  description: '',
}

export default function HSPLRegistration() {
  const [form, setForm] = useState<HospitalForm>(initialForm)
  const [accountEmail, setAccountEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    const loadUser = async () => {
      const { data, error } = await supabase.auth.getUser()

      if (!active) return

      if (error || !data.user) {
        setError('Please log in before registering your hospital.')
        return
      }

      setAccountEmail(data.user.email ?? '')
    }

    void loadUser()

    return () => {
      active = false
    }
  }, [])

  const handleChange = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = event.target

    setForm(previous => ({
      ...previous,
      [name]: value,
    }))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    setLoading(true)
    setMessage('')
    setError('')

    try {
      const { data: { user }, error: authError } =
        await supabase.auth.getUser()

      if (authError || !user) {
        throw new Error('Please log in before registering your hospital.')
      }

      if (!/^\d{6}$/.test(form.pincode.trim())) {
        throw new Error('Please enter a valid 6-digit PIN code.')
      }

      const phoneDigits = form.phone.replace(/\D/g, '')

      if (phoneDigits.length < 10 || phoneDigits.length > 15) {
        throw new Error('Please enter a valid contact number.')
      }

      const { data, error: insertError } = await supabase
        .from('ydhya_hospitals')
        .insert({
          ...form,
          name: form.name.trim(),
          registration_number: form.registration_number.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          pincode: form.pincode.trim(),
          description: form.description.trim(),
          submitted_by: user.id,
          verification_status: 'PENDING',
          is_active: false,
          reviewed_by: null,
          reviewed_at: null,
          rejection_reason: null,
          organization_type: 'INDEPENDENT',
        })
        .select('id, name, verification_status')
        .single()

      if (insertError) throw insertError

      setMessage(
        `Hospital application submitted successfully. Application ID: ${data.id}. Status: ${data.verification_status}. Your hospital will become active only after YDHYA verification.`
      )

      setForm(initialForm)
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Hospital registration failed. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  const completedFields = Object.values(form).filter(
    value => value.trim().length > 0
  ).length

  const progress = Math.round((completedFields / 10) * 100)

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-600 focus:ring-4 focus:ring-teal-500/10'

  const labelClass =
    'mb-2 block text-sm font-semibold text-slate-700'

  const fields = [
    { name: 'name', label: 'Hospital Name', placeholder: 'Enter hospital name', icon: Building2, type: 'text' },
    { name: 'registration_number', label: 'Registration Number', placeholder: 'Official registration number', icon: ClipboardCheck, type: 'text' },
    { name: 'hospital_type', label: 'Hospital Type', placeholder: 'e.g. Multispeciality Hospital', icon: Hospital, type: 'text' },
    { name: 'email', label: 'Official Email', placeholder: 'hospital@example.com', icon: Mail, type: 'email' },
    { name: 'phone', label: 'Contact Number', placeholder: 'Enter contact number', icon: Phone, type: 'tel' },
  ] as const

  const locationFields = [
    { name: 'address', label: 'Full Address', placeholder: 'Building, street and area', icon: MapPin },
    { name: 'city', label: 'City', placeholder: 'Enter city', icon: MapPin },
    { name: 'state', label: 'State', placeholder: 'Enter state', icon: MapPin },
    { name: 'pincode', label: 'PIN Code', placeholder: '6-digit PIN code', icon: MapPin },
  ] as const

  return (
    <main className="min-h-screen bg-[#f4f7fa] font-sans text-slate-900">
      <div className="grid min-h-screen lg:grid-cols-[0.82fr_1.18fr]">

        {/* LEFT BRAND PANEL */}
        <aside className="relative hidden overflow-hidden bg-[#101d35] px-10 py-12 text-white lg:flex lg:flex-col lg:justify-between xl:px-16">
          <div className="absolute -right-32 top-20 h-96 w-96 rounded-full border border-white/10" />
          <div className="absolute -right-20 top-32 h-72 w-72 rounded-full border border-white/10" />
          <div className="absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-teal-500/10 blur-3xl" />

          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-500 shadow-lg shadow-teal-900/30">
                <Activity size={27} />
              </div>

              <div>
                <h1 className="text-2xl font-black tracking-wide">YDHYA</h1>
                <p className="text-[10px] font-semibold tracking-[0.35em] text-teal-300">
                  HEALTH NETWORK
                </p>
              </div>
            </div>

            <div className="mt-24 max-w-lg">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-teal-400/20 bg-teal-400/10 px-4 py-2 text-xs font-semibold text-teal-200">
                <Sparkles size={14} />
                HOSPITAL PARTNER PROGRAM
              </div>

              <h2 className="text-4xl font-bold leading-tight xl:text-5xl">
                Better healthcare
                <span className="mt-2 block text-teal-400">
                  starts together.
                </span>
              </h2>

              <p className="mt-6 max-w-md text-base leading-8 text-slate-300">
                Connect your hospital with the YDHYA Health Network.
                Build trusted connections and make healthcare services
                easier to discover.
              </p>
            </div>

            <div className="mt-14 space-y-6">
              {[
                {
                  icon: ShieldCheck,
                  title: 'Verified hospital network',
                  description: 'Every hospital application goes through verification.',
                },
                {
                  icon: Stethoscope,
                  title: 'Healthcare connectivity',
                  description: 'Create a professional digital presence for your hospital.',
                },
                {
                  icon: Activity,
                  title: 'Centralized management',
                  description: 'Manage hospital information through your portal.',
                },
              ].map(item => (
                <div key={item.title} className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-teal-300">
                    <item.icon size={21} />
                  </div>
                  <div>
                    <h3 className="font-semibold">{item.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-slate-400">
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative z-10 border-t border-white/10 pt-6">
            <p className="text-xs leading-6 text-slate-400">
              YDHYA HSPL · Hospital Services Platform
            </p>
            <p className="text-xs text-slate-500">
              Building a connected healthcare ecosystem.
            </p>
          </div>
        </aside>

        {/* RIGHT REGISTRATION PANEL */}
        <section className="px-4 py-8 sm:px-8 lg:px-10 xl:px-16">
          <div className="mx-auto max-w-3xl">

            {/* Mobile branding */}
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#101d35] text-teal-400">
                <Activity size={24} />
              </div>
              <div>
                <h1 className="text-xl font-black text-[#101d35]">YDHYA</h1>
                <p className="text-[10px] font-bold tracking-[0.25em] text-teal-700">
                  HEALTH NETWORK
                </p>
              </div>
            </div>

            {/* Heading */}
            <div className="mb-8">
              <div className="mb-4 flex items-center gap-2 text-sm font-bold text-teal-700">
                <Building2 size={17} />
                HOSPITAL ONBOARDING
              </div>

              <h2 className="text-3xl font-black tracking-tight text-[#101d35] sm:text-4xl">
                Register your hospital
              </h2>

              <p className="mt-3 max-w-xl text-sm leading-7 text-slate-500">
                Join the YDHYA healthcare network. Submit your hospital
                information for verification and onboarding.
              </p>
            </div>

            {/* Progress */}
            <div className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-slate-800">
                    Registration progress
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Complete all required hospital details.
                  </p>
                </div>

                <span className="text-lg font-black text-teal-700">
                  {progress}%
                </span>
              </div>

              <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-teal-600 to-cyan-500 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            {/* Account information */}
            <div className="mb-6 flex items-start gap-3 rounded-2xl border border-blue-100 bg-blue-50 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-blue-700">
                <UserRound size={20} />
              </div>

              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
                  Registration account
                </p>
                <p className="mt-1 break-all text-sm font-semibold text-slate-800">
                  {accountEmail || 'Checking login session...'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Your application will be linked to this authenticated account.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleSubmit}
              className="space-y-7 rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_15px_50px_rgba(15,23,42,0.05)] sm:p-8"
            >
              {/* Hospital information */}
              <div>
                <div className="mb-6 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                    <Hospital size={21} />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900">
                      Hospital information
                    </h3>
                    <p className="text-xs text-slate-500">
                      Official hospital details
                    </p>
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  {fields.map(field => (
                    <div key={field.name}>
                      <label className={labelClass} htmlFor={field.name}>
                        {field.label} <span className="text-red-500">*</span>
                      </label>

                      <div className="relative">
                        <field.icon
                          size={17}
                          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                          id={field.name}
                          className={`${inputClass} pl-11`}
                          type={field.type}
                          name={field.name}
                          value={form[field.name]}
                          onChange={handleChange}
                          placeholder={field.placeholder}
                          required
                          autoComplete="off"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t border-slate-100" />

              {/* Location */}
              <div>
                <div className="mb-6 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <MapPin size={21} />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900">
                      Hospital location
                    </h3>
                    <p className="text-xs text-slate-500">
                      Where your hospital is located
                    </p>
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  {locationFields.map(field => (
                    <div
                      key={field.name}
                      className={field.name === 'address' ? 'sm:col-span-2' : ''}
                    >
                      <label className={labelClass} htmlFor={field.name}>
                        {field.label} <span className="text-red-500">*</span>
                      </label>

                      <div className="relative">
                        <field.icon
                          size={17}
                          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                          id={field.name}
                          className={`${inputClass} pl-11`}
                          type="text"
                          name={field.name}
                          value={form[field.name]}
                          onChange={handleChange}
                          placeholder={field.placeholder}
                          required
                          inputMode={field.name === 'pincode' ? 'numeric' : undefined}
                          maxLength={field.name === 'pincode' ? 6 : undefined}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t border-slate-100" />

              {/* Description */}
              <div>
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                    <FileText size={21} />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900">
                      About your hospital
                    </h3>
                    <p className="text-xs text-slate-500">
                      Introduce your hospital and its services
                    </p>
                  </div>
                </div>

                <label className={labelClass} htmlFor="description">
                  Hospital description
                </label>

                <textarea
                  id="description"
                  className={`${inputClass} resize-y`}
                  name="description"
                  rows={5}
                  maxLength={1000}
                  placeholder="Tell us about your hospital, specialties and healthcare services..."
                  value={form.description}
                  onChange={handleChange}
                />

                <p className="mt-2 text-right text-xs text-slate-400">
                  {form.description.length}/1000 characters
                </p>
              </div>

              {/* Alerts */}
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700"
                >
                  <ShieldCheck size={19} className="mt-0.5 shrink-0" />
                  {error}
                </div>
              )}

              {message && (
                <div
                  role="status"
                  className="rounded-xl border border-green-200 bg-green-50 p-5 text-sm text-green-800"
                >
                  <div className="mb-2 flex items-center gap-2 font-bold">
                    <CheckCircle2 size={20} />
                    Application submitted
                  </div>
                  <p className="break-words leading-6">{message}</p>
                </div>
              )}

              {/* Submit */}
              <div className="space-y-4">
                <button
                  type="submit"
                  disabled={loading || !accountEmail}
                  className="group flex w-full items-center justify-center gap-3 rounded-xl bg-[#101d35] px-6 py-4 text-sm font-bold text-white shadow-lg shadow-slate-900/10 transition hover:bg-teal-700 hover:shadow-teal-900/15 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                      Submitting application...
                    </>
                  ) : (
                    <>
                      Submit Hospital Application
                      <ArrowRight
                        size={19}
                        className="transition-transform group-hover:translate-x-1"
                      />
                    </>
                  )}
                </button>

                <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-4">
                  <ShieldCheck
                    size={20}
                    className="mt-0.5 shrink-0 text-teal-700"
                  />
                  <p className="text-xs leading-6 text-slate-600">
                    Your application will remain pending until verified by
                    YDHYA Super Admin. Submission does not automatically
                    activate your hospital or grant hospital administrator
                    access.
                  </p>
                </div>
              </div>
            </form>

            {/* Footer */}
            <footer className="py-8 text-center">
              <div className="mb-2 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
                <ShieldCheck size={15} className="text-teal-700" />
                YDHYA Secure Hospital Onboarding
              </div>
              <p className="text-xs text-slate-400">
                © {new Date().getFullYear()} YDHYA Health Network. All rights reserved.
              </p>
            </footer>
          </div>
        </section>
      </div>
    </main>
  )
}
