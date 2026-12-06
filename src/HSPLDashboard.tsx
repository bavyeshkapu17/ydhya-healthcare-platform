import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Activity, AlertCircle, ArrowUpRight, BedDouble, Building2,Users,  CalendarDays, Check, CheckCircle2, ClipboardList, Clock3,
  FileText, LayoutDashboard, Layers, LogOut, Mail, MapPin,
  Menu, Phone, RefreshCw, Search, ShieldCheck, Stethoscope, X,
  XCircle, UserRoundCog, Send, History, Plus, Pencil, Power,
} from 'lucide-react'

import { supabase } from './lib/supabase'
import './HSPLDashboard.css'

type Hospital = {
  id: string
  name: string
  registration_number: string
  hospital_type: string
  email: string
  phone: string
  address: string
  city: string | null
  state: string | null
  pincode: string
  description: string | null
  verification_status: string
  is_active: boolean
  submitted_by: string | null
  created_at: string
  rejection_reason: string | null
}

type Department = {
  id: string
  hospital_id: string
  master_department_id: string | null
  name: string
  description: string | null
  is_active: boolean
  created_at: string
}
type HospitalDoctor = {
  id: string
  hospital_id: string
  doctor_id: string
  department_id: string | null
  department_name?: string | null
  employment_status: string
  created_at: string
}

type Doctor = {
  id: string
  full_name: string
  department: string | null
  qualification: string | null
  experience_years: number | null
  hospital_name: string | null
  consultation_mode: string[] | null
  consultation_fee: number | null
  profile_image_url: string | null
  bio: string | null
  languages: string[] | null
  is_verified: boolean
  is_active: boolean
  city: string | null
  state: string | null
  review_status: string | null
}

type HospitalDoctorView = HospitalDoctor & {
  doctor: Doctor | null
}

type MasterDepartment = {
  id: string
  department_name: string
  category: string
  description: string | null
  is_active: boolean
}

type Stats = {
  departments: number
  doctors: number
  beds: number
  facilities: number
}

type ProfileForm = {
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

type ProfileChangeRequest = {
  id: string
  hospital_id: string
  submitted_by: string
  proposed_changes: Partial<ProfileForm>
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  reviewed_by: string | null
  reviewed_at: string | null
  rejection_reason: string | null
  created_at: string
}
type BedAvailability =
  | 'AVAILABLE'
  | 'OCCUPIED'
  | 'MAINTENANCE'
  | 'RESERVED'

type HospitalBed = {
  id: string
  hospital_id: string
  department_id: string | null
  room_number: string
  bed_number: string
  bed_type: string
  availability_status: BedAvailability
  created_at: string
}

type HospitalRoom = {
  id: string
  hospital_id: string
  room_number: string
  room_name: string | null
  room_type: string
  floor_number: string | null
  building_name: string | null
  capacity: number
  price_per_day: number
  facilities: string[]
  description: string | null
  room_status: 'ACTIVE' | 'INACTIVE' | 'MAINTENANCE'
  created_at: string
  updated_at: string
}

type RoomImage = {
  id: string
  hospital_id: string
  room_number: string
  image_path: string
  caption: string | null
  image_url?: string
}

type Props = {
  userId: string
  isSuperAdmin?: boolean
}

type ApplicationFilter = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL'

const EMPTY_STATS: Stats = {
  departments: 0,
  doctors: 0,
  beds: 0,
  facilities: 0,
}

const PROFILE_FIELDS: {
  key: keyof ProfileForm
  label: string
  type?: string
}[] = [
  { key: 'name', label: 'Hospital name' },
  { key: 'registration_number', label: 'Registration number' },
  { key: 'hospital_type', label: 'Hospital type' },
  { key: 'email', label: 'Official email', type: 'email' },
  { key: 'phone', label: 'Contact number', type: 'tel' },
  { key: 'address', label: 'Address' },
  { key: 'city', label: 'City' },
  { key: 'state', label: 'State' },
  { key: 'pincode', label: 'PIN code' },
  { key: 'description', label: 'About hospital' },
]

const HOSPITAL_TABS = [
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'Departments', icon: Layers },
  { label: 'Doctors', icon: Stethoscope },
  { label: 'Appointments', icon: CalendarDays },
  { label: 'Patients', icon: Users },
  { label: 'Beds', icon: BedDouble },
  { label: 'Facilities', icon: Building2 },
  { label: 'Documents', icon: FileText },
  { label: 'Hospital Profile', icon: UserRoundCog },
]

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function getProfileForm(hospital: Hospital): ProfileForm {
  return {
    name: hospital.name ?? '',
    registration_number: hospital.registration_number ?? '',
    hospital_type: hospital.hospital_type ?? '',
    email: hospital.email ?? '',
    phone: hospital.phone ?? '',
    address: hospital.address ?? '',
    city: hospital.city ?? '',
    state: hospital.state ?? '',
    pincode: hospital.pincode ?? '',
    description: hospital.description ?? '',
  }
}

function StatusBadge({
  status,
  active,
}: {
  status: string
  active?: boolean
}) {
  const normalized = status.toUpperCase()

  return (
    <span className={`hspl-status-badge ${normalized.toLowerCase()}`}>
      <span className="hspl-status-dot" />
      {normalized}
      {active !== undefined && (
        <span className="hspl-status-extra">
          · {active ? 'ACTIVE' : 'INACTIVE'}
        </span>
      )}
    </span>
  )
}

export default function HSPLDashboard({
  userId,
  isSuperAdmin = false,
}: Props) {
    const roomDetailsRef = useRef<HTMLElement | null>(null)
  const [hospitals, setHospitals] = useState<Hospital[]>([])
  const [hospitalId, setHospitalId] = useState('')
  const [patients, setPatients] = useState<any[]>([])
const [patientsLoading, setPatientsLoading] = useState(false)
const [patientSearch, setPatientSearch] = useState('')
const [patientStatusFilter, setPatientStatusFilter] = useState('ALL')
const [patientDateFilter, setPatientDateFilter] = useState('')
  const [stats, setStats] = useState<Stats>(EMPTY_STATS)
  const [selectedRoom, setSelectedRoom] = useState<string | null>(null)

  const [loading, setLoading] = useState(true)
  const [statsLoading, setStatsLoading] = useState(false)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [signingOut, setSigningOut] = useState(false)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

 const [activeTab, setActiveTab] = useState(() => {
  const defaultTab = isSuperAdmin ? 'Applications' : 'Overview'

  try {
    return sessionStorage.getItem('ydhya-hspl-active-tab') || defaultTab
  } catch {
    return defaultTab
  }
})

  const [applicationFilter, setApplicationFilter] =
    useState<ApplicationFilter>('PENDING')

  const [searchTerm, setSearchTerm] = useState('')
  const [rejectionReasons, setRejectionReasons] =
    useState<Record<string, string>>({})
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  // Profile management
  const [profileForm, setProfileForm] = useState<ProfileForm | null>(null)
  const [profileRequests, setProfileRequests] =
    useState<ProfileChangeRequest[]>([])
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileSubmitting, setProfileSubmitting] = useState(false)
  const [profileRejectionReasons, setProfileRejectionReasons] =
    useState<Record<string, string>>({})

 // Department management
const [departments, setDepartments] = useState<Department[]>([])
const [beds, setBeds] = useState<HospitalBed[]>([])
const [bedsLoading, setBedsLoading] = useState(false)
const [bedSearch, setBedSearch] = useState('')
const [bedStatusFilter, setBedStatusFilter] = useState('ALL')
const [hospitalRooms, setHospitalRooms] = useState<HospitalRoom[]>([])
const [roomsLoading, setRoomsLoading] = useState(false)
const [showRoomForm, setShowRoomForm] = useState(false)
const [editingRoomId, setEditingRoomId] = useState<string | null>(null)
const [roomForm, setRoomForm] = useState({
  room_number: '',
  room_name: '',
  room_type: 'GENERAL',
  floor_number: '',
  building_name: '',
  capacity: 1,
  price_per_day: 0,
  facilities: '',
  description: '',
  room_status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE' | 'MAINTENANCE'
})
const [roomImagesData, setRoomImagesData] = useState<RoomImage[]>([])
const [roomImageLoading, setRoomImageLoading] = useState(false)
const [uploadingRoom, setUploadingRoom] = useState<string | null>(null)

// Hospital doctors management
const [hospitalDoctors, setHospitalDoctors] =
  useState<HospitalDoctorView[]>([])
  const [hospitalAppointments, setHospitalAppointments] = useState<
  {
    id: string
    patient_id: string
    doctor_id: string
    appointment_date: string
    start_time: string
    end_time: string
    reason: string | null
    status: string
    consultation_mode: string
    created_at: string
  }[]
>([])

const [appointmentsLoading, setAppointmentsLoading] = useState(false)
const [appointmentActionLoading, setAppointmentActionLoading] =
  useState<string | null>(null)
const [availableDoctors, setAvailableDoctors] = useState<Doctor[]>([])
const [doctorsLoading, setDoctorsLoading] = useState(false)
const [doctorSearch, setDoctorSearch] = useState('')
const [availableDoctorSearch, setAvailableDoctorSearch] = useState('')
const [selectedDoctorId, setSelectedDoctorId] = useState('')
const [selectedDoctorDepartment, setSelectedDoctorDepartment] = useState('')

const [masterDepartments, setMasterDepartments] =
  useState<MasterDepartment[]>([])
const [departmentsLoading, setDepartmentsLoading] = useState(false)
const [masterLoading, setMasterLoading] = useState(false)
const [departmentSaving, setDepartmentSaving] = useState(false)

// Separate search states
const [masterDepartmentSearch, setMasterDepartmentSearch] = useState('')
const [hospitalDepartmentSearch, setHospitalDepartmentSearch] = useState('')

const [selectedMasterIds, setSelectedMasterIds] = useState<string[]>([])
const [selectedCategory, setSelectedCategory] = useState('ALL')
const [editingDepartmentId, setEditingDepartmentId] =
  useState<string | null>(null)
const [departmentDescription, setDepartmentDescription] = useState('')

const hospital = hospitals.find(item => item.id === hospitalId)

  // --------------------------------------------------
  // SIGN OUT
  // --------------------------------------------------

  async function handleSignOut() {
    if (signingOut) return

    if (!window.confirm('Are you sure you want to sign out of YDHYA HSPL?')) {
      return
    }

    setSigningOut(true)
    setError('')

    try {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Unable to sign out.')
      setSigningOut(false)
    }
  }

  // --------------------------------------------------
  // LOAD HOSPITALS
  // --------------------------------------------------

  async function loadHospitals(): Promise<string> {
    setLoading(true)
    setError('')

    try {
      let hospitalIds: string[] = []

      if (isSuperAdmin) {
        const { data, error } = await supabase
          .from('ydhya_hospitals')
          .select('id')

        if (error) throw error
        hospitalIds = (data ?? []).map(item => item.id)
      } else {
        const { data, error } = await supabase
          .from('ydhya_hospital_admins')
          .select('hospital_id')
          .eq('user_id', userId)
          .in('role', ['OWNER', 'ADMIN'])

        if (error) throw error

        hospitalIds = [...new Set((data ?? []).map(item => item.hospital_id))]
      }

      if (!hospitalIds.length) {
        setHospitals([])
        setHospitalId('')
        setStats(EMPTY_STATS)
        setProfileForm(null)
        setDepartments([])
        return ''
      }

      const { data, error } = await supabase
        .from('ydhya_hospitals')
        .select(`
          id, name, registration_number, hospital_type, email, phone,
          address, city, state, pincode, description, verification_status,
          is_active, submitted_by, created_at, rejection_reason
        `)
        .in('id', hospitalIds)
        .order('created_at', { ascending: false })

      if (error) throw error

      const available = (data ?? []) as Hospital[]
      setHospitals(available)

      const previous = available.find(item => item.id === hospitalId)

      const selected =
        previous?.id ??
        available.find(
          item =>
            item.verification_status === 'APPROVED' && item.is_active
        )?.id ??
        ''

      setHospitalId(selected)

      if (!selected) {
        setStats(EMPTY_STATS)
        setProfileForm(null)
        setDepartments([])
      } else {
        const selectedHospital = available.find(item => item.id === selected)
        if (selectedHospital) setProfileForm(getProfileForm(selectedHospital))
      }

      return selected
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Unable to load hospitals.')
      return ''
    } finally {
      setLoading(false)
    }
  }

  // --------------------------------------------------
  // LOAD STATISTICS
  // --------------------------------------------------

  async function loadStats(id: string) {
    if (!id) {
      setStats(EMPTY_STATS)
      return
    }

    setStatsLoading(true)

    try {
      const tables = [
        'ydhya_hospital_departments',
        'ydhya_hospital_doctors',
        'ydhya_hospital_beds',
        'ydhya_hospital_facilities',
      ] as const

      const results = await Promise.all(
        tables.map(table =>
          supabase
            .from(table)
            .select('*', { count: 'exact', head: true })
            .eq('hospital_id', id)
        )
      )

      const failedIndex = results.findIndex(result => result.error)

if (failedIndex !== -1) {
  console.error(
    'Failed statistics table:',
    tables[failedIndex],
    results[failedIndex].error
  )

  throw new Error(
    `${tables[failedIndex]}: ${results[failedIndex].error?.message}`
  )
}
      setStats({
        departments: results[0].count ?? 0,
        doctors: results[1].count ?? 0,
        beds: results[2].count ?? 0,
        facilities: results[3].count ?? 0,
      })
   } catch (err) {
  console.error('Hospital statistics error:', err)

  setError(
    err instanceof Error
      ? err.message
      : 'Unable to load hospital statistics.'
  )
}finally {
      setStatsLoading(false)
    }
  }

  useEffect(() => {
    void loadHospitals()
  }, [userId, isSuperAdmin])

  useEffect(() => {
    void loadStats(hospitalId)

    const selected = hospitals.find(item => item.id === hospitalId)
    if (selected) setProfileForm(getProfileForm(selected))
  }, [hospitalId])

  // --------------------------------------------------
  // MASTER DEPARTMENT CATALOGUE
  // --------------------------------------------------

  async function loadMasterDepartments() {
    setMasterLoading(true)

    try {
      const { data, error } = await supabase
        .from('ydhya_department_master')
        .select('id, department_name, category, description, is_active')
        .eq('is_active', true)
        .order('category')
        .order('department_name')

      if (error) throw error

      setMasterDepartments((data ?? []) as MasterDepartment[])
    } catch (err) {
      console.error('Master catalogue loading failed:', err)
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load the department catalogue.'
      )
    } finally {
      setMasterLoading(false)
    }
  }

  // --------------------------------------------------
  // LOAD HOSPITAL DEPARTMENTS
  // --------------------------------------------------

  async function loadDepartments() {
    if (!hospitalId) {
      setDepartments([])
      return
    }

    setDepartmentsLoading(true)

    try {
      const { data, error } = await supabase
        .from('ydhya_hospital_departments')
        .select('*')
        .eq('hospital_id', hospitalId)
        .order('created_at', { ascending: false })

      if (error) throw error

      setDepartments((data ?? []) as Department[])
    } catch (err) {
      console.error(err)
      setError(
        err instanceof Error ? err.message : 'Unable to load hospital departments.'
      )
    } finally {
      setDepartmentsLoading(false)
    }
  }

async function loadHospitalDoctors() {
  if (!hospitalId) {
    setHospitalDoctors([])
    setAvailableDoctors([])
    return
  }
  

  setDoctorsLoading(true)

  try {
    // Load doctors already associated with this hospital
    const { data: associations, error: associationError } =
      await supabase
        .from('ydhya_hospital_doctors')
        .select('*')
        .eq('hospital_id', hospitalId)
        .order('created_at', { ascending: false })

    if (associationError) throw associationError

    const associationRows = (associations ?? []) as HospitalDoctor[]
    const doctorIds = associationRows.map(item => item.doctor_id)

    // Load associated doctor profiles
    let profiles: Doctor[] = []

    if (doctorIds.length > 0) {
      const { data, error } = await supabase
        .from('doctors')
        .select(`
          id,
          full_name,
          department,
          qualification,
          experience_years,
          hospital_name,
          consultation_mode,
          consultation_fee,
          profile_image_url,
          bio,
          languages,
          is_verified,
          is_active,
          city,
          state,
          review_status
        `)
        .in('id', doctorIds)

      if (error) throw error
      profiles = (data ?? []) as Doctor[]
    }

    const profileMap = new Map(
      profiles.map(item => [item.id, item])
    )
    const departmentIds = [
  ...new Set(
    associationRows
      .map(item => item.department_id)
      .filter((id): id is string => Boolean(id))
  ),
]

let departments: { id: string; name: string }[] = []

if (departmentIds.length > 0) {
  const { data, error } = await supabase
    .from('ydhya_hospital_departments')
    .select('id, name')
    .in('id', departmentIds)

  if (error) throw error

  departments = data ?? []
}

const departmentMap = new Map(
  departments.map(item => [item.id, item.name])
)

    setHospitalDoctors(
  associationRows.map(item => ({
    ...item,
    doctor: profileMap.get(item.doctor_id) ?? null,
    department_name: item.department_id
      ? departmentMap.get(item.department_id) ?? null
      : null,
  }))
)

    // Load other verified and active doctors
    const { data: available, error: availableError } =
      await supabase
        .from('doctors')
        .select(`
          id,
          full_name,
          department,
          qualification,
          experience_years,
          hospital_name,
          consultation_mode,
          consultation_fee,
          profile_image_url,
          bio,
          languages,
          is_verified,
          is_active,
          city,
          state,
          review_status
        `)
        .eq('is_verified', true)
        .eq('is_active', true)
        .order('full_name')

    if (availableError) throw availableError

    const assignedIds = new Set(doctorIds)

    setAvailableDoctors(
      ((available ?? []) as Doctor[]).filter(
        item => !assignedIds.has(item.id)
      )
    )
  } catch (err) {
    console.error('Doctors loading failed:', err)
    setError(
      err instanceof Error
        ? err.message
        : 'Unable to load hospital doctors.'
    )
  } finally {
    setDoctorsLoading(false)
  }
}
async function loadHospitalPatients() {
  if (!hospitalId) {
    setPatients([])
    return
  }

  setPatientsLoading(true)
  setError('')

  try {
    const { data, error } = await supabase.rpc(
      'get_hspl_patients',
      {
        p_hospital_id: hospitalId,
      }
    )

    if (error) throw error

    setPatients(data || [])
  } catch (err) {
    console.error('Patient loading error:', err)
    setError('Unable to load hospital patients.')
  } finally {
    setPatientsLoading(false)
  }
}
async function loadHospitalAppointments() {
  if (!hospitalId) {
    setHospitalAppointments([])
    return
  }

  setAppointmentsLoading(true)
  const { data: sessionData } = await supabase.auth.getSession()

console.log(
  'HSPL AUTH USER:',
  sessionData.session?.user?.id
)

console.log(
  'EXPECTED HOSPITAL OWNER:',
  'b4f43942-d1d3-4199-8c02-2d1a46ad2c0a'
)

  try {
    const { data: associations, error: associationError } =
      await supabase
        .from('ydhya_hospital_doctors')
        .select('doctor_id')
        .eq('hospital_id', hospitalId)

    if (associationError) throw associationError
    console.log('HOSPITAL ID:', hospitalId)
console.log('DOCTOR ASSOCIATIONS:', associations)
console.log('ASSOCIATION ERROR:', associationError)

    const doctorIds = (associations ?? []).map(item => item.doctor_id)

    if (doctorIds.length === 0) {
      setHospitalAppointments([])
      return
    }

    const { data, error } = await supabase
      .from('appointments')
      .select(`
        id,
        patient_id,
        doctor_id,
        appointment_date,
        start_time,
        end_time,
        reason,
        status,
        consultation_mode,
        created_at
      `)
      .in('doctor_id', doctorIds)
      .order('appointment_date', { ascending: true })
      .order('start_time', { ascending: true })

    if (error) throw error
    console.log('DOCTOR IDS:', doctorIds)
console.log('HOSPITAL APPOINTMENTS:', data)
console.log('APPOINTMENT QUERY ERROR:', error)

    setHospitalAppointments(data ?? [])
  } catch (err) {
    console.error('Hospital appointments loading failed:', err)
    setError(
      err instanceof Error
        ? err.message
        : 'Unable to load hospital appointments.'
    )
  } finally {
    setAppointmentsLoading(false)
  }
}
async function updateAppointmentStatus(
  appointmentId: string,
  newStatus: 'confirmed' | 'completed' | 'cancelled'
) {
  setError('')
  setSuccess('')
  setAppointmentActionLoading(appointmentId)

  try {
    const { data, error } = await supabase
      .from('appointments')
      .update({ status: newStatus })
      .eq('id', appointmentId)
      .select('id')
      .maybeSingle()

    if (error) throw error

    if (!data) {
      throw new Error(
        'Appointment was not updated. Check hospital-owner permissions.'
      )
    }

    setSuccess(`Appointment ${newStatus} successfully.`)
    await loadHospitalAppointments()
 } catch (err: any) {
  console.error('Appointment update error:', err)

  setError(
    err?.message ||
    err?.details ||
    err?.hint ||
    JSON.stringify(err) ||
    'Unknown appointment update error.'
  )
}finally {
    setAppointmentActionLoading(null)
  }
}
useEffect(() => {
  if (activeTab === 'Departments') {
    void loadMasterDepartments()
    void loadDepartments()
  }
}, [activeTab, hospitalId])

useEffect(() => {
  if (activeTab === 'Doctors') {
    void loadHospitalDoctors()
    void loadDepartments()
  }

  if (activeTab === 'Appointments') {
    void loadHospitalAppointments()
  }

  if (activeTab === 'Patients') {
    void loadHospitalPatients()
  }

  if (activeTab === 'Beds') {
    void loadHospitalBeds()
    void loadDepartments()
  }
}, [activeTab, hospitalId])

// --------------------------------------------------
// LOAD HOSPITAL BEDS
// --------------------------------------------------

async function loadHospitalBeds() {
  if (!hospitalId) {
    setBeds([])
    return
  }

  setBedsLoading(true)

  try {
    const { data, error } = await supabase
      .from('ydhya_hospital_beds')
      .select('*')
      .eq('hospital_id', hospitalId)
      .order('created_at', { ascending: false })

    if (error) throw error

    setBeds((data ?? []) as HospitalBed[])
  } catch (err) {
    console.error(err)
    setError(
      err instanceof Error
        ? err.message
        : 'Unable to load hospital beds.'
    )
  } finally {
    setBedsLoading(false)
  }
}




const updateBedStatus = async (
  bedId: string,
  status: BedAvailability
) => {
  if (!hospitalId) return

  const { error } = await supabase
    .from('ydhya_hospital_beds')
    .update({ availability_status: status })
    .eq('id', bedId)
    .eq('hospital_id', hospitalId)

  if (error) {
    alert(error.message)
    return
  }

  setBeds(currentBeds =>
    currentBeds.map(bed =>
      bed.id === bedId
        ? { ...bed, availability_status: status }
        : bed
    )
  )

  alert('Bed status updated successfully!')
}



const loadHospitalRooms = async () => {
  if (!hospitalId) return

  setRoomsLoading(true)

  try {
    const { data, error } = await supabase
      .from('ydhya_hospital_rooms')
      .select('*')
      .eq('hospital_id', hospitalId)
      .order('created_at', { ascending: false })

    if (error) throw error

    setHospitalRooms((data || []) as HospitalRoom[])
  } catch (error) {
    console.error('Hospital rooms loading failed:', error)
    setError(
      error instanceof Error
        ? error.message
        : 'Unable to load hospital rooms.'
    )
  } finally {
    setRoomsLoading(false)
  }
}

const saveHospitalRoom = async () => {
  if (!hospitalId) {
    alert('Hospital not found.')
    return
  }

  if (!roomForm.room_number.trim()) {
    alert('Enter a room number.')
    return
  }

  if (
    !Number.isInteger(roomForm.capacity) ||
    roomForm.capacity < 1 ||
    roomForm.price_per_day < 0
  ) {
    alert('Enter valid capacity and room charges.')
    return
  }

  const roomData = {
    hospital_id: hospitalId,
    room_number: roomForm.room_number.trim(),
    room_name: roomForm.room_name.trim() || null,
    room_type: roomForm.room_type,
    floor_number: roomForm.floor_number.trim() || null,
    building_name: roomForm.building_name.trim() || null,
    capacity: roomForm.capacity,
    price_per_day: roomForm.price_per_day,
    facilities: roomForm.facilities
      .split(',')
      .map(item => item.trim())
      .filter(Boolean),
    description: roomForm.description.trim() || null,
    room_status: roomForm.room_status
  }

  try {
    // CHECK WHETHER ROOM NUMBER ALREADY EXISTS
const { data: duplicateRoom, error: duplicateError } = await supabase
  .from('ydhya_hospital_rooms')
  .select('id')
  .eq('hospital_id', hospitalId)
  .eq('room_number', roomData.room_number)
  .maybeSingle()

if (duplicateError) throw duplicateError

if (duplicateRoom && duplicateRoom.id !== editingRoomId) {
  alert('This room number already exists. Please use a different room number.')
  return
}
    let query

    if (editingRoomId) {
      query = supabase
        .from('ydhya_hospital_rooms')
        .update(roomData)
        .eq('id', editingRoomId)
        .eq('hospital_id', hospitalId)
    } else {
      query = supabase
        .from('ydhya_hospital_rooms')
        .insert(roomData)
    }

    const { error } = await query

    if (error) throw error

    // LOAD EXISTING BEDS FOR THIS ROOM
    const { data: existingBeds, error: bedsError } = await supabase
      .from('ydhya_hospital_beds')
      .select('bed_number')
      .eq('hospital_id', hospitalId)
      .eq('room_number', roomData.room_number)

    if (bedsError) throw bedsError

    // GENERATE ONLY MISSING BED NUMBERS
    const existingBedNumbers = new Set(
      (existingBeds || []).map(bed => bed.bed_number)
    )

    const missingBeds = Array.from(
      { length: roomData.capacity },
      (_, index) => `B-${String(index + 1).padStart(2, '0')}`
    )
      .filter(bedNumber => !existingBedNumbers.has(bedNumber))
      .map(bedNumber => ({
        hospital_id: hospitalId,
        department_id: null,
        room_number: roomData.room_number,
        bed_number: bedNumber,
        bed_type: roomData.room_type,
        availability_status: 'AVAILABLE' as const
      }))

    // INSERT ONLY MISSING BEDS
    if (missingBeds.length > 0) {
      const { error: insertBedsError } = await supabase
        .from('ydhya_hospital_beds')
        .insert(missingBeds)

      if (insertBedsError) throw insertBedsError
    }

    alert(
      `Room saved successfully. ${missingBeds.length} new beds created.`
    )

    setShowRoomForm(false)
    setEditingRoomId(null)

    setRoomForm({
      room_number: '',
      room_name: '',
      room_type: 'GENERAL',
      floor_number: '',
      building_name: '',
      capacity: 1,
      price_per_day: 0,
      facilities: '',
      description: '',
      room_status: 'ACTIVE'
    })

    await loadHospitalRooms()
    await loadHospitalBeds()

  } catch (error: any) {
  console.error('ROOM SAVE ERROR:', error)
  console.error('ERROR MESSAGE:', error?.message)
  console.error('ERROR DETAILS:', error?.details)
  console.error('ERROR HINT:', error?.hint)
  console.error('ERROR CODE:', error?.code)

  alert(
    error?.message ||
    error?.details ||
    JSON.stringify(error) ||
    'Unknown room save error'
  )
}
}


const loadRoomImages = async () => {
  if (!hospitalId) return

  setRoomImageLoading(true)

  try {
    const { data, error } = await supabase
      .from('ydhya_hospital_room_images')
      .select('*')
      .eq('hospital_id', hospitalId)

    if (error) throw error

    const imagesWithUrls = await Promise.all(
      (data || []).map(async (item) => {
        const { data: signedData, error: signedError } =
          await supabase.storage
            .from('ydhya-room-images')
            .createSignedUrl(item.image_path, 3600)

        if (signedError) {
          console.error(signedError)
          return { ...item, image_url: '' }
        }

        return {
          ...item,
          image_url: signedData.signedUrl
        }
      })
    )

    setRoomImagesData(imagesWithUrls)
  } catch (error) {
    console.error('Room images loading failed:', error)
  } finally {
    setRoomImageLoading(false)
  }
}
const uploadRoomImage = async (roomNumber: string, file: File) => {
  if (!hospitalId) return

  if (!file.type.startsWith('image/')) {
    alert('Please select an image.')
    return
  }

  if (file.size > 5 * 1024 * 1024) {
    alert('Image must be smaller than 5 MB.')
    return
  }

  setUploadingRoom(roomNumber)

  let newFilePath = ''

  try {
    const existing = roomImagesData.find(
      item => item.room_number === roomNumber
    )

    newFilePath =
      `${hospitalId}/${roomNumber}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '-')}`

    const { error: uploadError } = await supabase.storage
      .from('ydhya-room-images')
      .upload(newFilePath, file, {
        contentType: file.type
      })

    if (uploadError) throw uploadError

    const { error: saveError } = await supabase
      .from('ydhya_hospital_room_images')
      .upsert({
        hospital_id: hospitalId,
        room_number: roomNumber,
        image_path: newFilePath,
        caption: `${roomNumber} room`
      }, {
        onConflict: 'hospital_id,room_number'
      })

    if (saveError) throw saveError

    if (existing) {
      const { error: removeError } = await supabase.storage
        .from('ydhya-room-images')
        .remove([existing.image_path])

      if (removeError) console.error(removeError)
    }

    await loadRoomImages()
    alert('Room image uploaded successfully.')
  } catch (error) {
    console.error('Room image upload failed:', error)

    if (newFilePath) {
      await supabase.storage
        .from('ydhya-room-images')
        .remove([newFilePath])
    }

    alert('Room image upload failed.')
  } finally {
    setUploadingRoom(null)
  }
}

const deleteRoomImage = async (roomNumber: string) => {
  if (!hospitalId) return

  const existing = roomImagesData.find(
    item => item.room_number === roomNumber
  )

  if (!existing) return

  if (!window.confirm(`Remove image for room ${roomNumber}?`)) return

  const { error } = await supabase
    .from('ydhya_hospital_room_images')
    .delete()
    .eq('id', existing.id)
    .eq('hospital_id', hospitalId)

  if (error) {
    console.error(error)
    alert('Unable to remove room image.')
    return
  }

  const { error: storageError } = await supabase.storage
    .from('ydhya-room-images')
    .remove([existing.image_path])

  if (storageError) console.error(storageError)

  await loadRoomImages()
}

  // --------------------------------------------------
  // DEPARTMENT SELECTION AND FILTERING
  // --------------------------------------------------

  const assignedMasterIds = useMemo(
    () =>
      new Set(
        departments
          .map(item => item.master_department_id)
          .filter((id): id is string => Boolean(id))
      ),
    [departments]
  )

  const categories = useMemo(
    () => [...new Set(masterDepartments.map(item => item.category))],
    [masterDepartments]
  )

  const availableMasterDepartments = useMemo(() => {
    const search = masterDepartmentSearch.trim().toLowerCase()

    return masterDepartments.filter(item => {
      const matchesCategory =
        selectedCategory === 'ALL' || item.category === selectedCategory

      const matchesSearch =
        !search ||
        item.department_name.toLowerCase().includes(search) ||
        item.category.toLowerCase().includes(search)

      return matchesCategory && matchesSearch
    })
  }, [masterDepartments, masterDepartmentSearch, selectedCategory])

  const groupedMasterDepartments = useMemo(() => {
    return availableMasterDepartments.reduce<Record<string, MasterDepartment[]>>(
      (groups, item) => {
        if (!groups[item.category]) groups[item.category] = []
        groups[item.category].push(item)
        return groups
      },
      {}
    )
  }, [availableMasterDepartments])

  function toggleMasterSelection(id: string) {
    if (assignedMasterIds.has(id)) return

    setSelectedMasterIds(previous =>
      previous.includes(id)
        ? previous.filter(item => item !== id)
        : [...previous, id]
    )
  }

  async function addSelectedDepartments() {
    if (!hospitalId || !hospital) {
      setError('Please select a hospital first.')
      return
    }

    if (
      !isSuperAdmin &&
      (hospital.verification_status !== 'APPROVED' || !hospital.is_active)
    ) {
      setError('Only an approved active hospital can manage departments.')
      return
    }

    const selected = masterDepartments.filter(item =>
      selectedMasterIds.includes(item.id)
    )

    if (!selected.length) {
      setError('Select at least one department.')
      return
    }

    const newDepartments = selected.filter(
      item => !assignedMasterIds.has(item.id)
    )

    if (!newDepartments.length) {
      setError('All selected departments are already assigned.')
      return
    }

    setDepartmentSaving(true)
    setError('')
    setSuccess('')

    try {
      const rows = newDepartments.map(item => ({
        hospital_id: hospitalId,
        master_department_id: item.id,
        name: item.department_name,
        description: item.description,
        is_active: true,
      }))

      const { error } = await supabase
        .from('ydhya_hospital_departments')
        .insert(rows)

      if (error) throw error

      setSuccess(`${newDepartments.length} department(s) added successfully.`)
      setSelectedMasterIds([])

      await Promise.all([loadDepartments(), loadStats(hospitalId)])
    } catch (err) {
      console.error(err)
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to add selected departments.'
      )
    } finally {
      setDepartmentSaving(false)
    }
  }

  // --------------------------------------------------
  // EDIT DEPARTMENT
  // --------------------------------------------------

  function editDepartment(department: Department) {
    setDepartmentDescription(department.description ?? '')
    setEditingDepartmentId(department.id)
    setError('')
    setSuccess('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function cancelDepartmentEdit() {
    setEditingDepartmentId(null)
    setDepartmentDescription('')
  }

  async function saveDepartmentDescription(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    if (!editingDepartmentId || !hospitalId) return

    setDepartmentSaving(true)
    setError('')
    setSuccess('')

    try {
      const { error } = await supabase
        .from('ydhya_hospital_departments')
        .update({ description: departmentDescription.trim() || null })
        .eq('id', editingDepartmentId)
        .eq('hospital_id', hospitalId)

      if (error) throw error

      setSuccess('Department description updated successfully.')
      cancelDepartmentEdit()
      await loadDepartments()
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Unable to update department.')
    } finally {
      setDepartmentSaving(false)
    }
  }

  // --------------------------------------------------
  // ACTIVATE / DEACTIVATE DEPARTMENT
  // --------------------------------------------------

  async function toggleDepartment(department: Department) {
    if (!hospitalId) return

    if (
      !window.confirm(
        `${department.is_active ? 'Deactivate' : 'Activate'} ${department.name}?`
      )
    ) return

    setActionLoading(department.id)
    setError('')
    setSuccess('')

    try {
      const { error } = await supabase
        .from('ydhya_hospital_departments')
        .update({ is_active: !department.is_active })
        .eq('id', department.id)
        .eq('hospital_id', hospitalId)

      if (error) throw error

      setSuccess(
        `${department.name} has been ${
          department.is_active ? 'deactivated' : 'activated'
        }.`
      )

      await Promise.all([loadDepartments(), loadStats(hospitalId)])
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Unable to update department.')
    } finally {
      setActionLoading(null)
    }
  }

  const filteredDepartments = useMemo(() => {
    const search = hospitalDepartmentSearch.trim().toLowerCase()

    return departments.filter(item =>
      item.name.toLowerCase().includes(search) ||
      (item.description ?? '').toLowerCase().includes(search)
    )
  }, [departments, hospitalDepartmentSearch])

  const activeDepartmentCount = departments.filter(item => item.is_active).length
  const inactiveDepartmentCount = departments.length - activeDepartmentCount

  // --------------------------------------------------
  // APPLICATION COUNTS
  // --------------------------------------------------

  const pendingCount = hospitals.filter(
    item => item.verification_status === 'PENDING'
  ).length

  const approvedCount = hospitals.filter(
    item => item.verification_status === 'APPROVED'
  ).length

  const rejectedCount = hospitals.filter(
    item => item.verification_status === 'REJECTED'
  ).length

  const applications = useMemo(() => {
    return hospitals.filter(item => {
      const matchesStatus =
        applicationFilter === 'ALL' ||
        item.verification_status === applicationFilter

      const search = searchTerm.trim().toLowerCase()

      const matchesSearch =
        !search ||
        item.name.toLowerCase().includes(search) ||
        item.email.toLowerCase().includes(search) ||
        (item.city ?? '').toLowerCase().includes(search) ||
        item.registration_number.toLowerCase().includes(search)

      return matchesStatus && matchesSearch
    })
  }, [hospitals, applicationFilter, searchTerm])

  // --------------------------------------------------
  // APPLICATION APPROVAL
  // --------------------------------------------------

  async function approveApplication(application: Hospital) {
    if (!isSuperAdmin) {
      setError('Only YDHYA Super Admin can approve applications.')
      return
    }

    if (!window.confirm(
      `Approve ${application.name}?\n\nThe applicant will automatically receive the OWNER role.`
    )) return

    setActionLoading(application.id)
    setError('')
    setSuccess('')

    try {
      const { data, error } = await supabase.rpc(
        'review_hospital_application',
        {
          p_hospital_id: application.id,
          p_decision: 'APPROVED',
          p_rejection_reason: null,
        }
      )

      if (error) throw error
      if (!data?.success) throw new Error('Hospital approval was not confirmed.')

      setSuccess(`${application.name} has been approved.`)
      await loadHospitals()
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Unable to approve application.')
    } finally {
      setActionLoading(null)
    }
  }

  async function rejectApplication(application: Hospital) {
    if (!isSuperAdmin) return

    const reason = (rejectionReasons[application.id] ?? '').trim()

    if (!reason) {
      setError('Please enter a rejection reason before rejecting.')
      return
    }

    if (!window.confirm(`Reject the application from ${application.name}?`)) return

    setActionLoading(application.id)
    setError('')
    setSuccess('')

    try {
      const { data, error } = await supabase.rpc(
        'review_hospital_application',
        {
          p_hospital_id: application.id,
          p_decision: 'REJECTED',
          p_rejection_reason: reason,
        }
      )

      if (error) throw error
      if (!data?.success) throw new Error('Hospital rejection was not confirmed.')

      setSuccess(`${application.name} application has been rejected.`)

      setRejectionReasons(previous => {
        const updated = { ...previous }
        delete updated[application.id]
        return updated
      })

      await loadHospitals()
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Unable to reject application.')
    } finally {
      setActionLoading(null)
    }
  }

  // --------------------------------------------------
  // PROFILE REQUESTS
  // --------------------------------------------------

  async function loadProfileRequests() {
    setProfileLoading(true)

    try {
      const { data, error } = await supabase
        .from('ydhya_hospital_profile_change_requests')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error
      setProfileRequests((data ?? []) as ProfileChangeRequest[])
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Unable to load profile requests.')
    } finally {
      setProfileLoading(false)
    }
  }

  useEffect(() => {
    if (
      activeTab === 'Profile Change Requests' ||
      activeTab === 'Hospital Profile'
    ) {
      void loadProfileRequests()
    }
  }, [activeTab, hospitalId])

  async function submitProfileChanges() {
    if (isSuperAdmin || !hospital || !profileForm) {
      setError('Select your hospital before submitting profile changes.')
      return
    }

    if (
      hospital.verification_status !== 'APPROVED' ||
      !hospital.is_active
    ) {
      setError('Only an approved active hospital can submit profile changes.')
      return
    }

    const original = getProfileForm(hospital)
    const changes: Partial<ProfileForm> = {}

    PROFILE_FIELDS.forEach(field => {
      const key = field.key
      const newValue = profileForm[key].trim()
      const oldValue = original[key].trim()
      if (newValue !== oldValue) changes[key] = newValue
    })

    if (!Object.keys(changes).length) {
      setError('No profile changes detected.')
      return
    }

    if (profileRequests.some(
      request =>
        request.hospital_id === hospital.id &&
        request.status === 'PENDING'
    )) {
      setError('Your hospital already has a pending profile request.')
      return
    }

    if (!window.confirm('Submit these profile changes for Super Admin review?')) {
      return
    }

    setProfileSubmitting(true)
    setError('')
    setSuccess('')

    try {
      const { error } = await supabase
        .from('ydhya_hospital_profile_change_requests')
        .insert({
          hospital_id: hospital.id,
          submitted_by: userId,
          proposed_changes: changes,
          status: 'PENDING',
        })

      if (error) throw error

      setSuccess('Your profile changes have been submitted for review.')
      await loadProfileRequests()
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Unable to submit profile changes.')
    } finally {
      setProfileSubmitting(false)
    }
  }

  async function reviewProfileRequest(
    request: ProfileChangeRequest,
    decision: 'APPROVED' | 'REJECTED'
  ) {
    if (!isSuperAdmin) return

    const reason = (profileRejectionReasons[request.id] ?? '').trim()

    if (decision === 'REJECTED' && !reason) {
      setError('Enter a rejection reason before rejecting this request.')
      return
    }

    if (!window.confirm(
      `${decision === 'APPROVED' ? 'Approve' : 'Reject'} this hospital profile change request?`
    )) return

    setActionLoading(request.id)
    setError('')
    setSuccess('')

    try {
      const { data, error } = await supabase.rpc(
        'review_hospital_profile_change',
        {
          p_request_id: request.id,
          p_decision: decision,
          p_rejection_reason: decision === 'REJECTED' ? reason : null,
        }
      )

      if (error) throw error
      if (!data?.success) throw new Error('Profile change review was not confirmed.')

      setSuccess(
        decision === 'APPROVED'
          ? 'Hospital profile changes approved and applied.'
          : 'Hospital profile change request rejected.'
      )

      setProfileRejectionReasons(previous => {
        const updated = { ...previous }
        delete updated[request.id]
        return updated
      })

      await Promise.all([loadProfileRequests(), loadHospitals()])
    } catch (err) {
      console.error(err)
      setError(err instanceof Error ? err.message : 'Unable to review profile request.')
    } finally {
      setActionLoading(null)
    }
  }

  // --------------------------------------------------
  // NAVIGATION
  // --------------------------------------------------

  function changeTab(tab: string) {
  setActiveTab(tab)

  try {
    sessionStorage.setItem('ydhya-hspl-active-tab', tab)
  } catch (error) {
    console.error('Unable to save active tab:', error)
  }

  setError('')
  setSuccess('')
  setMobileMenuOpen(false)
}

  const navigation = [
    ...(isSuperAdmin
      ? [
          { label: 'Applications', icon: ClipboardList, count: pendingCount },
          {
            label: 'Profile Change Requests',
            icon: History,
            count: profileRequests.filter(r => r.status === 'PENDING').length,
          },
        ]
      : []),
    ...HOSPITAL_TABS,
  ]

  const statCards = [
    { label: 'Departments', value: stats.departments, icon: Layers, color: 'violet' },
    { label: 'Doctors', value: stats.doctors, icon: Stethoscope, color: 'blue' },
    { label: 'Total beds', value: stats.beds, icon: BedDouble, color: 'cyan' },
    { label: 'Facilities', value: stats.facilities, icon: Building2, color: 'orange' },
  ]

  const pendingProfileRequests = profileRequests.filter(
    request => request.status === 'PENDING'
  )

  const visibleProfileRequests = isSuperAdmin
    ? pendingProfileRequests
    : profileRequests.filter(request => request.hospital_id === hospitalId)

  // --------------------------------------------------
  // LOADING
  // --------------------------------------------------

  if (loading) {
    return (
      <div className="hspl-screen-loading">
        <div className="hspl-loader" />
        <p>Preparing your YDHYA workspace...</p>
      </div>
    )
  }

  if (error && hospitals.length === 0 && !isSuperAdmin) {
    return (
      <div className="hspl-error-screen">
        <AlertCircle size={36} />
        <h2>Unable to open HSPL</h2>
        <p>{error}</p>
        <button onClick={() => void loadHospitals()}>Try again</button>
        <button onClick={() => void handleSignOut()} disabled={signingOut}>
          <LogOut size={16} />
          {signingOut ? 'Signing out...' : 'Sign Out'}
        </button>
      </div>
    )
  }

  // --------------------------------------------------
  // DASHBOARD UI
  // --------------------------------------------------

  return (
    <div className="hspl-app">
      <aside className={`hspl-sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="hspl-brand">
          <div className="hspl-brand-mark">
            <Activity size={24} />
          </div>

          <div>
            <strong>YDHYA</strong>
            <span>HEALTHCARE NETWORK</span>
          </div>

          <button
            className="hspl-mobile-close"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
          >
            <X size={20} />
          </button>
        </div>

        <div className="hspl-workspace-label">WORKSPACE</div>

        <nav className="hspl-side-nav">
          {navigation.map(item => {
            const Icon = item.icon
            const selected = activeTab === item.label

            return (
              <button
                key={item.label}
                className={`hspl-nav-item ${selected ? 'active' : ''}`}
                onClick={() => changeTab(item.label)}
              >
                <Icon size={19} />
                <span>{item.label}</span>
                {'count' in item && item.count > 0 && (
                  <span className="hspl-nav-count">{item.count}</span>
                )}
              </button>
            )
          })}
        </nav>

        <div className="hspl-sidebar-bottom">
          <div className="hspl-security-card">
            <ShieldCheck size={21} />
            <div>
              <strong>Secure workspace</strong>
              <span>Protected by YDHYA</span>
            </div>
          </div>

          <div className="hspl-sidebar-user">
            <div className="hspl-avatar">{isSuperAdmin ? 'SA' : 'HA'}</div>
            <div className="hspl-user-copy">
              <strong>{isSuperAdmin ? 'YDHYA Super Admin' : 'Hospital Admin'}</strong>
              <span>{isSuperAdmin ? 'Network administrator' : 'Hospital workspace'}</span>
            </div>
          </div>

          <button
            type="button"
            className="hspl-signout-button"
            onClick={() => void handleSignOut()}
            disabled={signingOut}
          >
            <LogOut size={18} />
            {signingOut ? 'Signing out...' : 'Sign Out'}
          </button>
        </div>
      </aside>

      {mobileMenuOpen && (
        <button
          className="hspl-mobile-overlay"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close menu"
        />
      )}

      <main className="hspl-main">
        <div className="hspl-content">
          <button
            className="hspl-menu-button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation"
          >
            <Menu size={21} />
          </button>

          {success && (
            <div className="hspl-alert success" role="status">
              <CheckCircle2 size={19} />
              <span>{success}</span>
              <button onClick={() => setSuccess('')} aria-label="Dismiss">
                <X size={17} />
              </button>
            </div>
          )}

          {error && (
            <div className="hspl-alert error" role="alert">
              <AlertCircle size={19} />
              <span>{error}</span>
              <button onClick={() => setError('')} aria-label="Dismiss">
                <X size={17} />
              </button>
            </div>
          )}

          {/* APPLICATIONS */}
          {isSuperAdmin && activeTab === 'Applications' && (
            <>
              <section className="hspl-summary-grid">
                <div className="hspl-summary-card">
                  <div className="hspl-summary-icon navy"><Building2 size={21} /></div>
                  <span>Total hospitals</span>
                  <strong>{hospitals.length}</strong>
                  <small>Registered network entries</small>
                </div>
                <div className="hspl-summary-card">
                  <div className="hspl-summary-icon amber"><Clock3 size={21} /></div>
                  <span>Pending review</span>
                  <strong>{pendingCount}</strong>
                  <small>Awaiting verification</small>
                </div>
                <div className="hspl-summary-card">
                  <div className="hspl-summary-icon green"><CheckCircle2 size={21} /></div>
                  <span>Approved</span>
                  <strong>{approvedCount}</strong>
                  <small>Verified hospitals</small>
                </div>
                <div className="hspl-summary-card">
                  <div className="hspl-summary-icon red"><XCircle size={21} /></div>
                  <span>Rejected</span>
                  <strong>{rejectedCount}</strong>
                  <small>Applications not approved</small>
                </div>
              </section>
             <section className="hspl-panel">
             
                <div className="hspl-panel-heading">
                  <div>
                    <h3>Registration requests</h3>
                    <p>Review each hospital before granting network access.</p>
                  </div>
                  <span className="hspl-record-count">{applications.length} results</span>
                </div>

                <div className="hspl-application-toolbar">
                  <div className="hspl-filter-tabs">
                    {(['PENDING', 'APPROVED', 'REJECTED', 'ALL'] as ApplicationFilter[]).map(filter => (
                      <button
                        key={filter}
                        className={applicationFilter === filter ? 'active' : ''}
                        onClick={() => setApplicationFilter(filter)}
                      >
                        {filter === 'ALL' ? 'All' : filter.charAt(0) + filter.slice(1).toLowerCase()}
                        {filter === 'PENDING' && pendingCount > 0 && <span>{pendingCount}</span>}
                      </button>
                    ))}
                  </div>

                  <label className="hspl-search">
                    <Search size={17} />
                    <input
                      value={searchTerm}
                      onChange={event => setSearchTerm(event.target.value)}
                      placeholder="Search hospitals..."
                    />
                  </label>
                </div>

                {applications.length === 0 ? (
                  <div className="hspl-empty-state">
                    <div className="hspl-empty-icon"><ClipboardList size={30} /></div>
                    <h3>{hospitals.length === 0 ? 'No hospital registrations yet' : 'No applications found'}</h3>
                    <p>{hospitals.length === 0 ? 'New hospital registrations will appear here when submitted.' : 'Try another status filter or search term.'}</p>
                    <button className="hspl-secondary-button" onClick={() => void loadHospitals()}>
                      <RefreshCw size={16} /> Refresh applications
                    </button>
                  </div>
                ) : (
                  <div className="hspl-application-list">
                    {applications.map(application => (
                      <article className="hspl-application-card" key={application.id}>
                        <div className="hspl-application-top">
                          <div className="hspl-hospital-identity">
                            <div className="hspl-hospital-logo"><Building2 size={24} /></div>
                            <div>
                              <h3>{application.name}</h3>
                              <p>{application.hospital_type || 'Hospital'} · {application.city || 'Location not provided'}</p>
                              <span className="hspl-application-id">ID: {application.id}</span>
                            </div>
                          </div>
                          <StatusBadge status={application.verification_status} />
                        </div>

                        <div className="hspl-application-details">
                          <div><span>Registration number</span><strong>{application.registration_number || 'Not provided'}</strong></div>
                          <div><span>Official email</span><strong><Mail size={14} /> {application.email}</strong></div>
                          <div><span>Contact number</span><strong><Phone size={14} /> {application.phone}</strong></div>
                          <div><span>Location</span><strong><MapPin size={14} />{[application.address, application.city, application.state, application.pincode].filter(Boolean).join(', ') || 'Not provided'}</strong></div>
                          <div><span>Submitted on</span><strong><CalendarDays size={14} />{formatDate(application.created_at)}</strong></div>
                          <div><span>Submitted by</span><strong className="hspl-break">{application.submitted_by || 'Not available'}</strong></div>
                        </div>

                        {application.description && (
                          <div className="hspl-description">
                            <span>About this hospital</span>
                            <p>{application.description}</p>
                          </div>
                        )}

                        {application.verification_status === 'REJECTED' && application.rejection_reason && (
                          <div className="hspl-rejection-note">
                            <strong>Rejection reason</strong>
                            <p>{application.rejection_reason}</p>
                          </div>
                        )}

                        {application.verification_status === 'PENDING' && (
                          <div className="hspl-review-area">
                            <label htmlFor={`reason-${application.id}`}>
                              Rejection reason <span>(required only when rejecting)</span>
                            </label>
                            <textarea
                              id={`reason-${application.id}`}
                              value={rejectionReasons[application.id] ?? ''}
                              onChange={event => setRejectionReasons(previous => ({
                                ...previous,
                                [application.id]: event.target.value,
                              }))}
                              placeholder="Explain why this application does not meet verification requirements..."
                              rows={2}
                              disabled={actionLoading === application.id}
                            />
                            <div className="hspl-review-actions">
                              <button
                                className="hspl-approve-button"
                                onClick={() => void approveApplication(application)}
                                disabled={actionLoading !== null}
                              >
                                <Check size={17} />
                                {actionLoading === application.id ? 'Processing...' : 'Approve application'}
                              </button>
                              <button
                                className="hspl-reject-button"
                                onClick={() => void rejectApplication(application)}
                                disabled={actionLoading !== null}
                              >
                                <X size={17} /> Reject
                              </button>
                            </div>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {/* SUPER ADMIN PROFILE CHANGE REQUESTS */}
          {isSuperAdmin && activeTab === 'Profile Change Requests' && (
            <section className="hspl-panel">
              <div className="hspl-panel-heading">
                <div>
                  <h3>Hospital profile change requests</h3>
                  <p>Review proposed changes before they are applied to the hospital's official profile.</p>
                </div>
                <button className="hspl-text-button" onClick={() => void loadProfileRequests()} disabled={profileLoading}>
                  <RefreshCw size={15} /> Refresh
                </button>
              </div>

              {profileLoading ? (
                <div className="hspl-empty-state"><div className="hspl-loader" /><p>Loading profile requests...</p></div>
              ) : visibleProfileRequests.length === 0 ? (
                <div className="hspl-empty-state">
                  <div className="hspl-empty-icon"><History size={30} /></div>
                  <h3>No pending profile requests</h3>
                  <p>New hospital profile change requests will appear here.</p>
                </div>
              ) : (
                <div className="hspl-application-list">
                  {visibleProfileRequests.map(request => {
                    const requestedHospital = hospitals.find(item => item.id === request.hospital_id)

                    return (
                      <article className="hspl-application-card" key={request.id}>
                        <div className="hspl-application-top">
                          <div className="hspl-hospital-identity">
                            <div className="hspl-hospital-logo"><Building2 size={24} /></div>
                            <div>
                              <h3>{requestedHospital?.name ?? 'Hospital profile request'}</h3>
                              <p>Submitted {formatDate(request.created_at)}</p>
                              <span className="hspl-application-id">Request ID: {request.id}</span>
                            </div>
                          </div>
                          <StatusBadge status={request.status} />
                        </div>

                        <div className="hspl-profile-comparison">
                          <h4>Proposed changes</h4>
                          {PROFILE_FIELDS.filter(field =>
                            Object.prototype.hasOwnProperty.call(request.proposed_changes, field.key)
                          ).map(field => {
                            const oldValue = requestedHospital ? getProfileForm(requestedHospital)[field.key] : ''
                            const newValue = request.proposed_changes[field.key] ?? ''

                            return (
                              <div className="hspl-profile-change-row" key={field.key}>
                                <strong>{field.label}</strong>
                                <div><span>Current</span><p>{oldValue || 'Not provided'}</p></div>
                                <div><span>Proposed</span><p>{newValue || 'Not provided'}</p></div>
                              </div>
                            )
                          })}
                        </div>

                        {request.status === 'PENDING' && (
                          <div className="hspl-review-area">
                            <label htmlFor={`profile-reason-${request.id}`}>
                              Rejection reason <span>(required only when rejecting)</span>
                            </label>
                            <textarea
                              id={`profile-reason-${request.id}`}
                              rows={2}
                              value={profileRejectionReasons[request.id] ?? ''}
                              onChange={event => setProfileRejectionReasons(previous => ({
                                ...previous,
                                [request.id]: event.target.value,
                              }))}
                              placeholder="Enter a clear reason if rejecting this request..."
                              disabled={actionLoading === request.id}
                            />
                            <div className="hspl-review-actions">
                              <button
                                className="hspl-approve-button"
                                onClick={() => void reviewProfileRequest(request, 'APPROVED')}
                                disabled={actionLoading !== null}
                              >
                                <Check size={17} />
                                {actionLoading === request.id ? 'Processing...' : 'Approve changes'}
                              </button>
                              <button
                                className="hspl-reject-button"
                                onClick={() => void reviewProfileRequest(request, 'REJECTED')}
                                disabled={actionLoading !== null}
                              >
                                <X size={17} /> Reject request
                              </button>
                            </div>
                          </div>
                        )}
                      </article>
                    )
                  })}
                </div>
              )}
            </section>
          )}

          {/* HOSPITAL SELECTOR */}
          {(!isSuperAdmin || !['Applications', 'Profile Change Requests'].includes(activeTab)) && hospitals.length > 0 && (
            <section className="hspl-hospital-selector-panel">
              <div className="hspl-selector-copy">
                <span>SELECTED HOSPITAL</span>
                <strong>{hospital?.name || 'Choose a hospital'}</strong>
              </div>
              <select value={hospitalId} onChange={event => setHospitalId(event.target.value)} aria-label="Select hospital">
                <option value="">Select hospital</option>
                {hospitals
                  .filter(item => isSuperAdmin || (item.verification_status === 'APPROVED' && item.is_active))
                  .map(item => (
                    <option key={item.id} value={item.id}>
                      {item.name} · {item.verification_status}
                    </option>
                  ))}
              </select>
            </section>
          )}

          {/* OVERVIEW */}
          {activeTab === 'Overview' && (
            <>
              {hospital ? (
                <>
                  <section className="hspl-selected-hospital">
                    <div className="hspl-selected-icon"><Building2 size={27} /></div>
                    <div className="hspl-selected-copy">
                      <span>HOSPITAL WORKSPACE</span>
                      <h3>{hospital.name}</h3>
                      <p>{[hospital.city, hospital.state].filter(Boolean).join(', ')}</p>
                    </div>
                    <StatusBadge status={hospital.verification_status} active={hospital.is_active} />
                  </section>

                  <div className="hspl-section-heading">
                    <div><h3>Hospital statistics</h3><p>Live resource counts for the selected hospital.</p></div>
                    <button className="hspl-text-button" onClick={() => void loadStats(hospitalId)} disabled={statsLoading}>
                      <RefreshCw size={15} /> Update
                    </button>
                  </div>

                  <section className="hspl-stat-grid">
                    {statCards.map(card => {
                      const Icon = card.icon
                      return (
                        <div className="hspl-stat-card" key={card.label}>
                          <div className={`hspl-stat-icon ${card.color}`}><Icon size={22} /></div>
                          <span>{card.label}</span>
                          <strong>{statsLoading ? '—' : card.value}</strong>
                          <small><ArrowUpRight size={13} /> Connected to YDHYA</small>
                        </div>
                      )
                    })}
                  </section>

                  <section className="hspl-panel hspl-overview-info">
                    <div className="hspl-panel-heading">
                      <div><h3>Hospital information</h3><p>Registration details and network status.</p></div>
                      <ShieldCheck size={23} />
                    </div>
                    <div className="hspl-information-grid">
                      <div><span>Registration number</span><strong>{hospital.registration_number || 'Not provided'}</strong></div>
                      <div><span>Hospital email</span><strong>{hospital.email}</strong></div>
                      <div><span>Phone</span><strong>{hospital.phone}</strong></div>
                      <div><span>Address</span><strong>{[hospital.address, hospital.city, hospital.state, hospital.pincode].filter(Boolean).join(', ')}</strong></div>
                    </div>
                  </section>
                </>
              ) : (
                <div className="hspl-empty-state hspl-large-empty">
                  <div className="hspl-empty-icon"><Building2 size={31} /></div>
                  <h3>{isSuperAdmin ? 'Welcome to YDHYA Network Admin' : 'No approved hospital assigned'}</h3>
                  <p>{isSuperAdmin ? 'Select an approved hospital to view its operational dashboard. Use Applications to review new registrations.' : 'Your account needs an approved OWNER or ADMIN assignment before you can manage a hospital.'}</p>
                  {isSuperAdmin && (
                    <button className="hspl-secondary-button" onClick={() => changeTab('Applications')}>
                      <ClipboardList size={16} /> View applications
                    </button>
                  )}
                </div>
              )}
            </>
          )}

          {/* DEPARTMENTS MANAGEMENT */}
          {activeTab === 'Departments' && (
            <>
              {!hospital ? (
                <section className="hspl-panel">
                  <div className="hspl-empty-state">
                    <Building2 size={30} />
                    <h3>No hospital selected</h3>
                    <p>Select a hospital to manage its departments.</p>
                  </div>
                </section>
              ) : (
                <div className="hspl-departments-page">
                  <section className="hspl-department-summary">
                    <div className="hspl-department-summary-card">
                      <div className="hspl-summary-icon navy"><Layers size={21} /></div>
                      <span>Total departments</span>
                      <strong>{departments.length}</strong>
                    </div>
                    <div className="hspl-department-summary-card">
                      <div className="hspl-summary-icon green"><CheckCircle2 size={21} /></div>
                      <span>Active departments</span>
                      <strong>{activeDepartmentCount}</strong>
                    </div>
                    <div className="hspl-department-summary-card">
                      <div className="hspl-summary-icon amber"><Power size={21} /></div>
                      <span>Inactive departments</span>
                      <strong>{inactiveDepartmentCount}</strong>
                    </div>
                  </section>

                  {/* MASTER CATALOGUE */}
                  <section className="hspl-panel">
                    <div className="hspl-panel-heading">
                      <div>
                        <h3>Department master catalogue</h3>
                        <p>Select the medical departments and services provided by this hospital.</p>
                      </div>
                      <Layers size={23} />
                    </div>

                    <div className="hspl-department-toolbar">
                      <label className="hspl-search">
                        <Search size={17} />
                        <input
                          type="search"
                          value={masterDepartmentSearch}
                          onChange={event => setMasterDepartmentSearch(event.target.value)}
                          placeholder="Search all departments..."
                        />
                      </label>
                      <span className="hspl-record-count">
                        {masterDepartments.length} available
                      </span>
                    </div>

                    <div className="hspl-department-category-filter">
                      <button
                        type="button"
                        className={selectedCategory === 'ALL' ? 'active' : ''}
                        onClick={() => setSelectedCategory('ALL')}
                      >
                        All categories
                      </button>
                      {categories.map(category => (
                        <button
                          type="button"
                          key={category}
                          className={selectedCategory === category ? 'active' : ''}
                          onClick={() => setSelectedCategory(category)}
                        >
                          {category}
                        </button>
                      ))}
                    </div>

                    {masterLoading ? (
                      <div className="hspl-empty-state">
                        <div className="hspl-loader" />
                        <p>Loading master department catalogue...</p>
                      </div>
                    ) : availableMasterDepartments.length === 0 ? (
                      <div className="hspl-empty-state">
                        <Layers size={30} />
                        <h3>No matching departments</h3>
                        <p>Try another search or category.</p>
                      </div>
                    ) : (
                      <div className="hspl-master-category-list">
                        {Object.entries(groupedMasterDepartments).map(([category, items]) => (
                          <div className="hspl-master-category" key={category}>
                            <div className="hspl-master-category-heading">
                              <h4>{category}</h4>
                              <span>{items.length} departments</span>
                            </div>

                            <div className="hspl-master-department-grid">
                              {items.map(item => {
                                const alreadyAdded = assignedMasterIds.has(item.id)
                                const selected = selectedMasterIds.includes(item.id)

                                return (
                                  <label
                                    key={item.id}
                                    className={`hspl-master-department-option ${alreadyAdded ? 'assigned' : ''} ${selected ? 'selected' : ''}`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={alreadyAdded || selected}
                                      disabled={alreadyAdded || departmentSaving}
                                      onChange={() => toggleMasterSelection(item.id)}
                                    />
                                    <span className="hspl-master-department-check">
                                      {alreadyAdded ? <CheckCircle2 size={17} /> : <Plus size={17} />}
                                    </span>
                                    <span className="hspl-master-department-copy">
                                      <strong>{item.department_name}</strong>
                                      <small>{alreadyAdded ? 'Already added' : item.description || category}</small>
                                    </span>
                                  </label>
                                )
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="hspl-department-form-actions">
                      <span>{selectedMasterIds.length} selected</span>
                      <button
                        type="button"
                        className="hspl-approve-button"
                        onClick={() => void addSelectedDepartments()}
                        disabled={departmentSaving || selectedMasterIds.length === 0}
                      >
                        <Plus size={17} />
                        {departmentSaving ? 'Adding departments...' : `Add ${selectedMasterIds.length || ''} selected departments`}
                      </button>
                    </div>
                  </section>

                  {/* EXISTING HOSPITAL DEPARTMENTS */}
                  <section className="hspl-panel hspl-department-list-panel">
                    <div className="hspl-panel-heading">
                      <div>
                        <h3>Hospital departments</h3>
                        <p>Manage departments currently assigned to {hospital.name}.</p>
                      </div>
                      <button
                        className="hspl-text-button"
                        onClick={() => void loadDepartments()}
                        disabled={departmentsLoading}
                      >
                        <RefreshCw size={15} /> Refresh
                      </button>
                    </div>

                    <div className="hspl-department-toolbar">
                      <label className="hspl-search">
                        <Search size={17} />
                        <input
                          type="search"
                          value={hospitalDepartmentSearch}
                          onChange={event => setHospitalDepartmentSearch(event.target.value)}
                          placeholder="Search hospital departments..."
                        />
                      </label>
                      <span className="hspl-record-count">
                        {filteredDepartments.length} assigned
                      </span>
                    </div>

                    {departmentsLoading ? (
                      <div className="hspl-empty-state">
                        <div className="hspl-loader" />
                        <p>Loading hospital departments...</p>
                      </div>
                    ) : filteredDepartments.length === 0 ? (
                      <div className="hspl-empty-state">
                        <div className="hspl-empty-icon"><Layers size={30} /></div>
                        <h3>{departments.length === 0 ? 'No departments added yet' : 'No matching departments'}</h3>
                        <p>{departments.length === 0 ? 'Select departments from the master catalogue above.' : 'Try another search term.'}</p>
                      </div>
                    ) : (
                      <div className="hspl-department-list">
                        {filteredDepartments.map(department => {
                          const master = masterDepartments.find(
                            item => item.id === department.master_department_id
                          )

                          return (
                            <article className="hspl-department-card" key={department.id}>
                              <div className="hspl-department-icon">
                                <Stethoscope size={22} />
                              </div>

                              <div className="hspl-department-details">
                                <h4>{department.name}</h4>
                                <p>{department.description || 'No description provided.'}</p>
                                {master && <span className="hspl-department-date">{master.category}</span>}
                                <span className="hspl-department-date">
                                  Created {formatDate(department.created_at)}
                                </span>
                              </div>

                              <div className="hspl-department-actions">
                                <StatusBadge status={department.is_active ? 'ACTIVE' : 'INACTIVE'} />

                                <button
                                  type="button"
                                  className="hspl-secondary-button"
                                  onClick={() => editDepartment(department)}
                                  disabled={departmentSaving || actionLoading !== null}
                                  title="Edit description"
                                >
                                  <Pencil size={15} /> Edit
                                </button>

                                <button
                                  type="button"
                                  className={department.is_active ? 'hspl-deactivate-button' : 'hspl-activate-button'}
                                  onClick={() => void toggleDepartment(department)}
                                  disabled={actionLoading !== null}
                                >
                                  <Power size={15} />
                                  {actionLoading === department.id
                                    ? 'Updating...'
                                    : department.is_active
                                      ? 'Deactivate'
                                      : 'Activate'}
                                </button>
                              </div>
                            </article>
                          )
                        })}
                      </div>
                    )}
                  </section>

                  {/* EDIT DESCRIPTION */}
                  {editingDepartmentId && (
                    <section className="hspl-panel">
                      <div className="hspl-panel-heading">
                        <div>
                          <h3>Edit department description</h3>
                          <p>Update the description for this hospital department.</p>
                        </div>
                        <Pencil size={22} />
                      </div>

                      <form onSubmit={event => void saveDepartmentDescription(event)}>
                        <label>
                          <span>Description</span>
                          <textarea
                            rows={4}
                            value={departmentDescription}
                            onChange={event => setDepartmentDescription(event.target.value)}
                            maxLength={500}
                            placeholder="Describe the department and its services..."
                          />
                        </label>
                        <div className="hspl-department-form-actions">
                          <button type="submit" className="hspl-approve-button" disabled={departmentSaving}>
                            <Check size={17} />
                            {departmentSaving ? 'Saving...' : 'Save description'}
                          </button>
                          <button type="button" className="hspl-secondary-button" onClick={cancelDepartmentEdit}>
                            Cancel
                          </button>
                        </div>
                      </form>
                    </section>
                  )}
                </div>
              )}
            </>
          )}

          {/* HOSPITAL PROFILE */}
          {!isSuperAdmin && activeTab === 'Hospital Profile' && (
            <section className="hspl-panel">
              <div className="hspl-panel-heading">
                <div>
                  <h3>Edit hospital profile</h3>
                  <p>Submit updated details for verification. Your existing public profile will remain unchanged until approval.</p>
                </div>
                <UserRoundCog size={24} />
              </div>

              {!hospital || !profileForm ? (
                <div className="hspl-empty-state">
                  <Building2 size={30} />
                  <h3>No hospital selected</h3>
                  <p>Select an approved hospital to edit its profile.</p>
                </div>
              ) : hospital.verification_status !== 'APPROVED' || !hospital.is_active ? (
                <div className="hspl-empty-state">
                  <AlertCircle size={30} />
                  <h3>Profile editing unavailable</h3>
                  <p>Profile changes are available after your hospital registration has been approved and activated.</p>
                </div>
              ) : (
                <>
                  {profileRequests.some(request => request.hospital_id === hospital.id && request.status === 'PENDING') && (
                    <div className="hspl-alert">
                      <Clock3 size={18} />
                      <span>You already have a pending profile request. Wait for Super Admin review before submitting another.</span>
                    </div>
                  )}

                  <div className="hspl-profile-form">
                    {PROFILE_FIELDS.map(field => (
                      <label
                        className={field.key === 'description' ? 'hspl-profile-full' : ''}
                        key={field.key}
                      >
                        <span>{field.label}</span>
                        {field.key === 'description' ? (
                          <textarea
                            rows={4}
                            value={profileForm[field.key]}
                            onChange={event => setProfileForm(previous => previous ? {
                              ...previous,
                              [field.key]: event.target.value,
                            } : previous)}
                            placeholder={`Enter ${field.label.toLowerCase()}`}
                          />
                        ) : (
                          <input
                            type={field.type ?? 'text'}
                            value={profileForm[field.key]}
                            onChange={event => setProfileForm(previous => previous ? {
                              ...previous,
                              [field.key]: event.target.value,
                            } : previous)}
                            placeholder={`Enter ${field.label.toLowerCase()}`}
                          />
                        )}
                      </label>
                    ))}
                  </div>

                  <div className="hspl-review-actions">
                    <button
                      className="hspl-approve-button"
                      onClick={() => void submitProfileChanges()}
                      disabled={profileSubmitting || profileRequests.some(request => request.hospital_id === hospital.id && request.status === 'PENDING')}
                    >
                      <Send size={17} />
                      {profileSubmitting ? 'Submitting...' : 'Submit for approval'}
                    </button>
                    <button
                      className="hspl-secondary-button"
                      onClick={() => setProfileForm(getProfileForm(hospital))}
                      disabled={profileSubmitting}
                    >
                      Reset changes
                    </button>
                  </div>
                </>
              )}
            </section>
          )}

          {/* HOSPITAL ADMIN REQUEST HISTORY */}
          {!isSuperAdmin && activeTab === 'Hospital Profile' && (
            <section className="hspl-panel">
              <div className="hspl-panel-heading">
                <div>
                  <h3>Profile request history</h3>
                  <p>Track the status of your submitted profile changes.</p>
                </div>
                <History size={22} />
              </div>

              {profileLoading ? (
                <p>Loading request history...</p>
              ) : visibleProfileRequests.length === 0 ? (
                <div className="hspl-empty-state">
                  <History size={28} />
                  <h3>No profile requests yet</h3>
                  <p>Your submitted profile requests will appear here.</p>
                </div>
              ) : (
                <div className="hspl-application-list">
                  {visibleProfileRequests.map(request => (
                    <article className="hspl-application-card" key={request.id}>
                      <div className="hspl-application-top">
                        <div>
                          <h3>Profile update request</h3>
                          <p>Submitted {formatDate(request.created_at)}</p>
                        </div>
                        <StatusBadge status={request.status} />
                      </div>
                      <p>{Object.keys(request.proposed_changes).length} field(s) submitted for review.</p>
                      {request.reviewed_at && <p>Reviewed on {formatDate(request.reviewed_at)}</p>}
                      {request.rejection_reason && (
                        <div className="hspl-rejection-note">
                          <strong>Review feedback</strong>
                          <p>{request.rejection_reason}</p>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
          
{/* DOCTORS MANAGEMENT */}
{activeTab === 'Doctors' && (
  <div className="hspl-doctors-page">

    {/* Hospital identity */}
    <section className="hspl-doctor-hero">
      <div className="hspl-doctor-hero-icon">
        <Building2 size={27} />
      </div>

      <div className="hspl-doctor-hero-copy">
        <span>HOSPITAL WORKSPACE</span>
        <h2>{hospital?.name || 'Select Hospital'}</h2>
        <p>Manage your hospital's medical team and doctor directory.</p>
      </div>

      {hospital && (
        <StatusBadge
          status={hospital.verification_status}
          active={hospital.is_active}
        />
      )}
    </section>

    {/* Statistics */}
    <div className="hspl-doctor-stats">
      <article className="hspl-doctor-stat">
        <div className="hspl-doctor-stat-icon blue">
          <Users size={21} />
        </div>
        <div>
          <span>Available doctors</span>
          <strong>{availableDoctors.length}</strong>
        </div>
      </article>

      <article className="hspl-doctor-stat">
        <div className="hspl-doctor-stat-icon green">
          <UserRoundCog size={21} />
        </div>
        <div>
          <span>Assigned doctors</span>
          <strong>{hospitalDoctors.length}</strong>
        </div>
      </article>

      <article className="hspl-doctor-stat">
        <div className="hspl-doctor-stat-icon violet">
          <Layers size={21} />
        </div>
        <div>
          <span>Departments</span>
          <strong>{departments.length}</strong>
        </div>
      </article>
    </div>

    {doctorsLoading ? (
      <section className="hspl-panel">
        <div className="hspl-empty-state">
          <div className="hspl-loader" />
          <p>Loading doctor directory...</p>
        </div>
      </section>
    ) : (
      <>
        {/* Assignment workspace */}
        <section className="hspl-panel hspl-doctor-assignment">
          <div className="hspl-panel-heading">
            <div>
              <h3>Doctor directory</h3>
              <p>Explore verified doctors and prepare hospital assignments.</p>
            </div>
            <Stethoscope size={24} />
          </div>

          <div className="hspl-doctor-workspace">

            {/* Available doctors */}
            <div className="hspl-available-section">
              <div className="hspl-doctor-section-heading">
                <div>
                  <h3>Available doctors</h3>
                  <p>Verified doctors available to associate.</p>
                </div>
                <span className="hspl-record-count">
                  {availableDoctors.length} doctors
                </span>
              </div>

              <label className="hspl-search hspl-doctor-search">
                <Search size={17} />
                <input
                  type="search"
                  value={availableDoctorSearch}
                  onChange={event =>
                    setAvailableDoctorSearch(event.target.value)
                  }
                  placeholder="Search by doctor name or speciality..."
                />
              </label>

              <div className="hspl-doctor-directory">
                {availableDoctors
                  .filter(doctor => {
                    const search = availableDoctorSearch.toLowerCase()
                    return (
                      doctor.full_name.toLowerCase().includes(search) ||
                      (doctor.department ?? '').toLowerCase().includes(search) ||
                      (doctor.qualification ?? '').toLowerCase().includes(search)
                    )
                  })
                  .map(doctor => (
                    <article
                      key={doctor.id}
                      className={`hspl-doctor-card ${
                        selectedDoctorId === doctor.id ? 'selected' : ''
                      }`}
                    >
                      <div className="hspl-doctor-card-top">
                        {doctor.profile_image_url ? (
                          <img
                            src={doctor.profile_image_url}
                            alt={doctor.full_name}
                            className="hspl-doctor-avatar"
                          />
                        ) : (
                          <div className="hspl-doctor-avatar-placeholder">
                            <Stethoscope size={24} />
                          </div>
                        )}

                        <div className="hspl-doctor-verified">
                          <ShieldCheck size={14} />
                          Verified
                        </div>
                      </div>

                      <h4>{doctor.full_name}</h4>
                      <span className="hspl-doctor-speciality">
                        <button
  type="button"
  className="hspl-view-profile-btn"
>
  View profile <ArrowUpRight size={15} />
</button>
                        {doctor.department || 'Speciality not specified'}
                      </span>

                      <div className="hspl-doctor-details">
                        <span>
                          <FileText size={14} />
                          {doctor.qualification || 'Qualification unavailable'}
                        </span>
                        <span>
                          <Clock3 size={14} />
                          {doctor.experience_years ?? '—'} years experience
                        </span>
                        <span>
                          <MapPin size={14} />
                          {[doctor.city, doctor.state].filter(Boolean).join(', ') || 'Location unavailable'}
                        </span>
                      </div>

                      <button
                        type="button"
                        className={
                          selectedDoctorId === doctor.id
                            ? 'hspl-doctor-select selected'
                            : 'hspl-doctor-select'
                        }
                        onClick={() => setSelectedDoctorId(
                          selectedDoctorId === doctor.id ? '' : doctor.id
                        )}
                      >
                        {selectedDoctorId === doctor.id ? (
                          <><Check size={16} /> Selected</>
                        ) : (
                          <><Plus size={16} /> Select doctor</>
                        )}
                      </button>
                    </article>
                  ))}

                {availableDoctors.filter(doctor => {
                  const search = availableDoctorSearch.toLowerCase()
                  return (
                    doctor.full_name.toLowerCase().includes(search) ||
                    (doctor.department ?? '').toLowerCase().includes(search) ||
                    (doctor.qualification ?? '').toLowerCase().includes(search)
                  )
                }).length === 0 && (
                  <div className="hspl-empty-state">
                    <Search size={27} />
                    <h3>No doctors found</h3>
                    <p>Try another doctor name or speciality.</p>
                  </div>
                )}
              </div>
            </div>

            {/* Assignment panel */}
            <aside className="hspl-doctor-assign-panel">
              <div className="hspl-assign-icon">
                <UserRoundCog size={25} />
              </div>

              <span className="hspl-assign-eyebrow">DOCTOR ASSIGNMENT</span>
              <h3>Associate a doctor</h3>
              <p>
                Select a doctor and choose the department for this hospital.
              </p>

              <label>
                Selected doctor
                <select
                  value={selectedDoctorId}
                  onChange={event => setSelectedDoctorId(event.target.value)}
                >
                  <option value="">Choose a doctor</option>
                  {availableDoctors.map(doctor => (
                    <option key={doctor.id} value={doctor.id}>
                      {doctor.full_name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Hospital department
                <select
                  value={selectedDoctorDepartment}
                  onChange={event =>
                    setSelectedDoctorDepartment(event.target.value)
                  }
                >
                  <option value="">Choose department</option>
                  {departments.map(department => (
                    <option key={department.id} value={department.id}>
                      {department.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="hspl-assign-preview">
                <ShieldCheck size={18} />
                <span>
                  Doctor assignment preview. No changes will be saved in this prototype.
                </span>
              </div>

              <button
  type="button"
  className="hspl-doctor-assign-button"
  disabled={!selectedDoctorId || !selectedDoctorDepartment}
  onClick={async () => {
    try {
      setError('')
      setSuccess('')

      const { data: existing, error: checkError } = await supabase
        .from('ydhya_hospital_doctors')
        .select('id')
        .eq('hospital_id', hospitalId)
        .eq('doctor_id', selectedDoctorId)
        .maybeSingle()

      if (checkError) throw checkError

      if (existing) {
        setError('This doctor is already associated with the hospital.')
        return
      }

      const { error: insertError } = await supabase
        .from('ydhya_hospital_doctors')
        .insert({
          hospital_id: hospitalId,
          doctor_id: selectedDoctorId,
          department_id: selectedDoctorDepartment,
          employment_status: 'PENDING',
        })

      if (insertError) throw insertError

      setSuccess('Doctor assigned successfully!')
      await loadHospitalDoctors()
    } catch (err) {
      console.error('Doctor assignment error:', err)
      setError('Unable to assign doctor. Please try again.')
    }
  }}
>
  <Plus size={18} />
  Assign Doctor
</button>
            </aside>
          </div>
        </section>

        {/* Assigned doctors */}
        <section className="hspl-panel hspl-assigned-doctors">
          <div className="hspl-panel-heading">
            <div>
              <h3>Hospital medical team</h3>
              <p>Doctors currently associated with this hospital.</p>
            </div>
            <span className="hspl-record-count">
              {hospitalDoctors.length} assigned
            </span>
          </div>

          <label className="hspl-search hspl-doctor-search">
            <Search size={17} />
            <input
              type="search"
              value={doctorSearch}
              onChange={event => setDoctorSearch(event.target.value)}
              placeholder="Search assigned doctors..."
            />
          </label>

          {hospitalDoctors.filter(item =>
            item.doctor?.full_name
              ?.toLowerCase()
              .includes(doctorSearch.toLowerCase())
          ).length === 0 ? (
            <div className="hspl-empty-state">
              <div className="hspl-empty-icon">
                <Stethoscope size={30} />
              </div>
              <h3>No assigned doctors yet</h3>
              <p>Associated doctors will appear in this directory.</p>
            </div>
          ) : (
            <div className="hspl-assigned-list">
              {hospitalDoctors
                .filter(item =>
                  item.doctor?.full_name
                    ?.toLowerCase()
                    .includes(doctorSearch.toLowerCase())
                )
                .map(item => (
                  <article className="hspl-assigned-card" key={item.id}>
                    <div className="hspl-assigned-avatar">
                      {item.doctor?.profile_image_url ? (
                        <img
                          src={item.doctor.profile_image_url}
                          alt={item.doctor.full_name}
                        />
                      ) : (
                        <Stethoscope size={22} />
                      )}
                    </div>

                    <div className="hspl-assigned-copy">
                      <strong>
                        {item.doctor?.full_name || 'Doctor profile unavailable'}
                      </strong>
                      <span>
                        {item.doctor?.department || 'Speciality unavailable'}
                      </span>
                    </div>

                    <StatusBadge status={item.employment_status} />
                  </article>
                ))}
            </div>
          )}
        </section>
      </>
    )}
  </div>
)}
{activeTab === 'Appointments' && (
  <div className="hspl-doctors-page">
    <section className="hspl-panel">
      <div className="hspl-panel-heading">
        <div>
          <h2>Hospital Appointments</h2>
          <p>Appointments booked with your hospital doctors.</p>
        </div>
        <CalendarDays size={24} />
      </div>

      {appointmentsLoading ? (
        <p>Loading appointments...</p>
      ) : hospitalAppointments.length === 0 ? (
        <div className="hspl-empty-state">
          <CalendarDays size={30} />
          <h3>No appointments found</h3>
          <p>Patient bookings will appear here.</p>
        </div>
      ) : (
        <div className="hspl-assigned-list">
          
{hospitalAppointments.map(appointment => (
  <article className="hspl-assigned-card" key={appointment.id}>
    <div className="hspl-assigned-copy">
      <strong>
        Patient: {appointment.patient_id.slice(0, 8)}
      </strong>
      <span>
        Doctor: {appointment.doctor_id.slice(0, 8)}
      </span>
      <span>
        Date: {appointment.appointment_date}
      </span>
      <span>
        Time: {appointment.start_time} - {appointment.end_time}
      </span>
      <span>Mode: {appointment.consultation_mode}</span>
    </div>

    <StatusBadge status={appointment.status} />

    <div className="hspl-appointment-actions">
      {appointment.status.toLowerCase() === 'pending' && (
        <>
          <button
            type="button"
            disabled={appointmentActionLoading === appointment.id}
            onClick={() =>
              updateAppointmentStatus(appointment.id, 'confirmed')
            }
          >
            Confirm
          </button>

          <button
  type="button"
  className="hspl-appointment-btn hspl-confirm-btn"
  disabled={appointmentActionLoading === appointment.id}
  onClick={() =>
    updateAppointmentStatus(appointment.id, 'confirmed')
  }
>
  <Check size={16} />
  Confirm
</button>
        </>
      )}
     

      {appointment.status.toLowerCase() === 'confirmed' && (
        <>
          <button
  type="button"
  className="hspl-appointment-btn hspl-complete-btn"
  disabled={appointmentActionLoading === appointment.id}
  onClick={() =>
    updateAppointmentStatus(appointment.id, 'completed')
  }
>
  <CheckCircle2 size={16} />
  Complete
</button>

          <button
  type="button"
  className="hspl-appointment-btn hspl-cancel-btn"
  disabled={appointmentActionLoading === appointment.id}
  onClick={() =>
    updateAppointmentStatus(appointment.id, 'cancelled')
  }
>
  Cancel
</button>
        </>
      )}

      {appointmentActionLoading === appointment.id && (
        <span>Updating...</span>
      )}
    </div>
  </article>
))}
        </div>
      )}
    </section>
  </div>
)}
 {activeTab === 'Patients' && (
  <div className="hspl-doctors-page">
    <section className="hspl-panel">
      <div className="hspl-panel-heading">
        <div>
          <h2>Hospital Patients</h2>
          <p>Patients who have appointments with your hospital doctors.</p>
        </div>
        <Users size={24} />
      </div>
      <div className="hspl-patient-filters">
        <input
  type="date"
  value={patientDateFilter}
  onChange={(e) => setPatientDateFilter(e.target.value)}
/>
  <input
    type="text"
    placeholder="Search patient name or phone..."
    value={patientSearch}
    onChange={(e) => setPatientSearch(e.target.value)}
  />

  <select
    value={patientStatusFilter}
    onChange={(e) => setPatientStatusFilter(e.target.value)}
  >
    <option value="ALL">All Statuses</option>
    <option value="PENDING">Pending</option>
    <option value="CONFIRMED">Confirmed</option>
    <option value="COMPLETED">Completed</option>
    <option value="CANCELLED">Cancelled</option>
  </select>
</div>

     
{patientsLoading ? (
  <p>Loading patients...</p>
) : patients.length === 0 ? (
  <div className="hspl-empty-state">
    <Users size={30} />
    <h3>No patients found</h3>
    <p>Patients with appointments will appear here.</p>
  </div>
) : (
  <>
    <p className="hspl-patient-count">
      Showing {
        patients.filter(patient => {
          const search = patientSearch.trim().toLowerCase()

          const matchesSearch =
            (patient.patient_name || '').toLowerCase().includes(search) ||
            (patient.patient_phone || '').toLowerCase().includes(search)

          const matchesStatus =
            patientStatusFilter === 'ALL' ||
            (patient.appointment_status || '').toUpperCase() === patientStatusFilter

          const matchesDate =
            !patientDateFilter ||
            patient.appointment_date === patientDateFilter

          return matchesSearch && matchesStatus && matchesDate
        }).length
      } appointments
    </p>

    <div className="hspl-assigned-list">
      {patients
        .filter(patient => {
          const search = patientSearch.trim().toLowerCase()

          const matchesSearch =
            (patient.patient_name || '').toLowerCase().includes(search) ||
            (patient.patient_phone || '').toLowerCase().includes(search)

          const matchesStatus =
            patientStatusFilter === 'ALL' ||
            (patient.appointment_status || '').toUpperCase() === patientStatusFilter

          const matchesDate =
            !patientDateFilter ||
            patient.appointment_date === patientDateFilter

          return matchesSearch && matchesStatus && matchesDate
        })
        .map(patient => (
          <article
            className="hspl-assigned-card"
            key={patient.appointment_id}
          >
            <div className="hspl-assigned-copy">
              <strong>{patient.patient_name || 'Name unavailable'}</strong>
              <span>Phone: {patient.patient_phone || 'Not provided'}</span>
              <span>Date: {patient.appointment_date}</span>
              <span>Time: {patient.start_time} - {patient.end_time}</span>
              <span>Reason: {patient.appointment_reason || 'Not provided'}</span>
            </div>

            <StatusBadge status={patient.appointment_status} />
          </article>
        ))}
       </div>
  </>
)}

    </section>
  </div>
)}


{/* HOSPITAL ROOMS AND BED MANAGEMENT */}
{activeTab === 'Beds' && (
  <section className="hspl-panel">

    <div className="hspl-section-header">
      <div>
        <h2>Hospital Rooms Management</h2>
        <p>Add rooms and manage individual beds.</p>
      </div>

      <button
        type="button"
        onClick={() => {
          void loadHospitalBeds()
          void loadHospitalRooms()
          void loadRoomImages()
        }}
        disabled={bedsLoading || roomsLoading}
      >
        {bedsLoading || roomsLoading ? 'Loading...' : 'Refresh'}
      </button>
    </div>

    <div className="hspl-room-form">

      <div className="hspl-section-header">
        <div>
          <h2>Manage Hospital Rooms</h2>
          <p>Register and manage your hospital rooms.</p>
        </div>

        <button
          type="button"
          onClick={() => setShowRoomForm(true)}
        >
          + Add Room
        </button>
      </div>

      {showRoomForm && (
        <div className="hspl-panel">
          <h3>
            {editingRoomId ? 'Edit Room' : 'Add New Room'}
          </h3>

          <div className="hspl-form-grid">

            <input
              placeholder="Room Number"
              value={roomForm.room_number}
              onChange={e =>
                setRoomForm({
                  ...roomForm,
                  room_number: e.target.value
                })
              }
            />

            <input
              placeholder="Room Name"
              value={roomForm.room_name}
              onChange={e =>
                setRoomForm({
                  ...roomForm,
                  room_name: e.target.value
                })
              }
            />

            <select
              value={roomForm.room_type}
              onChange={e =>
                setRoomForm({
                  ...roomForm,
                  room_type: e.target.value
                })
              }
            >
              {[
                'GENERAL',
                'SEMI_PRIVATE',
                'PRIVATE',
                'ICU',
                'NICU',
                'PICU',
                'MATERNITY',
                'EMERGENCY',
                'ISOLATION'
              ].map(type => (
                <option key={type} value={type}>
                  {type.replaceAll('_', ' ')}
                </option>
              ))}
            </select>

            <input
              placeholder="Floor Number"
              value={roomForm.floor_number}
              onChange={e =>
                setRoomForm({
                  ...roomForm,
                  floor_number: e.target.value
                })
              }
            />

            <input
              placeholder="Building Name"
              value={roomForm.building_name}
              onChange={e =>
                setRoomForm({
                  ...roomForm,
                  building_name: e.target.value
                })
              }
            />

            <div className="hspl-room-field">
              <label>Number of Beds *</label>
              <input
                type="number"
                min="1"
                value={roomForm.capacity}
                onChange={e =>
                  setRoomForm({
                    ...roomForm,
                    capacity: Number(e.target.value)
                  })
                }
              />
            </div>

            <div className="hspl-room-field">
              <label>Room Price Per Day (₹)</label>
              <input
                type="number"
                min="0"
                value={roomForm.price_per_day}
                onChange={e =>
                  setRoomForm({
                    ...roomForm,
                    price_per_day: Number(e.target.value)
                  })
                }
              />
            </div>

            <input
              placeholder="Facilities (comma separated)"
              value={roomForm.facilities}
              onChange={e =>
                setRoomForm({
                  ...roomForm,
                  facilities: e.target.value
                })
              }
            />

            <select
              value={roomForm.room_status}
              onChange={e =>
                setRoomForm({
                  ...roomForm,
                  room_status: e.target.value as
                    | 'ACTIVE'
                    | 'INACTIVE'
                    | 'MAINTENANCE'
                })
              }
            >
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="MAINTENANCE">Maintenance</option>
            </select>

            <textarea
              placeholder="Room Description"
              value={roomForm.description}
              onChange={e =>
                setRoomForm({
                  ...roomForm,
                  description: e.target.value
                })
              }
            />

          </div>

          <button
            type="button"
            onClick={() => void saveHospitalRoom()}
          >
            {editingRoomId ? 'Update Room' : 'Save Room'}
          </button>

          <button
            type="button"
            onClick={() => {
              setShowRoomForm(false)
              setEditingRoomId(null)
            }}
          >
            Cancel
          </button>
        </div>
      )}

      {/* ROOM STATISTICS */}
      <div className="hspl-room-stats">

        <div className="hspl-room-stat-card">
          <span>Total Registered Rooms</span>
          <strong>{hospitalRooms.length}</strong>
        </div>

        <div className="hspl-room-stat-card">
          <span>Total Bed Capacity</span>
          <strong>
            {hospitalRooms.reduce(
              (total, room) =>
                total + Number(room.capacity || 0),
              0
            )}
          </strong>
        </div>

        <div className="hspl-room-stat-card">
          <span>Total Registered Beds</span>
          <strong>{beds.length}</strong>
        </div>

      </div>

{/* BED OCCUPANCY DASHBOARD */}
<div className="hspl-room-stats">

  <div className="hspl-room-stat-card">
    <span>Total Beds</span>
    <strong>{beds.length}</strong>
  </div>

  <div className="hspl-room-stat-card">
    <span>Available Beds</span>
    <strong>
      {beds.filter(bed => bed.availability_status === 'AVAILABLE').length}
    </strong>
  </div>

  <div className="hspl-room-stat-card">
    <span>Occupied Beds</span>
    <strong>
      {beds.filter(bed => bed.availability_status === 'OCCUPIED').length}
    </strong>
  </div>

  <div className="hspl-room-stat-card">
    <span>Reserved Beds</span>
    <strong>
      {beds.filter(bed => bed.availability_status === 'RESERVED').length}
    </strong>
  </div>

  <div className="hspl-room-stat-card">
    <span>Maintenance Beds</span>
    <strong>
      {beds.filter(bed => bed.availability_status === 'MAINTENANCE').length}
    </strong>
  </div>

  <div className="hspl-room-stat-card">
    <span>Occupancy Rate</span>
    <strong>
      {beds.length > 0
        ? `${Math.round(
            (beds.filter(
              bed => bed.availability_status === 'OCCUPIED'
            ).length / beds.length) * 100
          )}%`
        : '0%'}
    </strong>
  </div>

</div>

{/* BED OCCUPANCY DASHBOARD */}
<div className="hspl-room-stats">

  <div className="hspl-room-stat-card">
    <span>Total Beds</span>
    <strong>{beds.length}</strong>
  </div>

  <div className="hspl-room-stat-card">
    <span>Available Beds</span>
    <strong>
      {beds.filter(bed => bed.availability_status === 'AVAILABLE').length}
    </strong>
  </div>

  <div className="hspl-room-stat-card">
    <span>Occupied Beds</span>
    <strong>
      {beds.filter(bed => bed.availability_status === 'OCCUPIED').length}
    </strong>
  </div>

  <div className="hspl-room-stat-card">
    <span>Reserved Beds</span>
    <strong>
      {beds.filter(bed => bed.availability_status === 'RESERVED').length}
    </strong>
  </div>

  <div className="hspl-room-stat-card">
    <span>Maintenance Beds</span>
    <strong>
      {beds.filter(bed => bed.availability_status === 'MAINTENANCE').length}
    </strong>
  </div>

  <div className="hspl-room-stat-card">
    <span>Occupancy Rate</span>
    <strong>
      {beds.length > 0
        ? `${Math.round(
            (beds.filter(
              bed => bed.availability_status === 'OCCUPIED'
            ).length / beds.length) * 100
          )}%`
        : '0%'}
    </strong>
  </div>

</div>


      {/* ROOM SELECTION - NO ROOM CARDS */}

      <div className="hspl-panel">

        <h3>Room Selection</h3>

        {roomsLoading ? (
          <p>Loading rooms...</p>
        ) : hospitalRooms.length === 0 ? (
          <p>No rooms registered yet.</p>
        ) : (
          <select
            value={selectedRoom || ''}
            onChange={e => setSelectedRoom(e.target.value || null)}
          >
            <option value="">Select a Room</option>

            {hospitalRooms.map(room => (
              <option
                key={room.id}
                value={room.room_number}
              >
                Room {room.room_number} - {room.room_name || room.room_type}
              </option>
            ))}
          </select>
        )}

        {/* ROOM IMAGE MANAGEMENT */}
        {selectedRoom && (
          <div className="hspl-room-image-container">

            {roomImageLoading ? (
              <p>Loading room images...</p>
            ) : (
              <>
                {roomImagesData.find(
                  image => image.room_number === selectedRoom
                ) ? (
                  <img
                    src={
                      roomImagesData.find(
                        image => image.room_number === selectedRoom
                      )?.image_url || ''
                    }
                    alt={`Room ${selectedRoom}`}
                    className="hspl-room-image"
                  />
                ) : (
                  <p>No room image uploaded.</p>
                )}

                <label className="hspl-room-upload-button">
                  {uploadingRoom === selectedRoom
                    ? 'Uploading...'
                    : roomImagesData.some(
                        image => image.room_number === selectedRoom
                      )
                      ? 'Change Image'
                      : 'Add Room Image'}

                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    disabled={uploadingRoom === selectedRoom}
                    onChange={event => {
                      const file = event.target.files?.[0]

                      if (file) {
                        void uploadRoomImage(selectedRoom, file)
                      }

                      event.target.value = ''
                    }}
                  />
                </label>

                {roomImagesData.some(
                  image => image.room_number === selectedRoom
                ) && (
                  <button
                    type="button"
                    onClick={() => void deleteRoomImage(selectedRoom)}
                  >
                    Remove Image
                  </button>
                )}
              </>
            )}

          </div>
        )}

      </div>

    </div>

  </section>
)}

{/* SELECTED ROOM DETAILS */}
{activeTab === 'Beds' && selectedRoom && (
  <section
    ref={roomDetailsRef}
    className="hspl-panel"
  >
    <div className="hspl-section-header">
      <div>
        <h2>Room {selectedRoom}</h2>
        <p>Individual bed details and availability.</p>
      </div>

      <button
        type="button"
        onClick={() => setSelectedRoom(null)}
      >
        Close
      </button>
    </div>

<div className="hspl-form-grid">
  <input
    type="text"
    placeholder="Search bed number..."
    value={bedSearch}
    onChange={e => setBedSearch(e.target.value)}
  />

  <select
    value={bedStatusFilter}
    onChange={e => setBedStatusFilter(e.target.value)}
  >
    <option value="ALL">All Bed Statuses</option>
    <option value="AVAILABLE">Available</option>
    <option value="OCCUPIED">Occupied</option>
    <option value="RESERVED">Reserved</option>
    <option value="MAINTENANCE">Maintenance</option>
  </select>
</div>


   
<div className="hspl-assigned-list">
  {beds
    .filter(bed => bed.room_number === selectedRoom)
    .map(bed => (
      <article className="hspl-assigned-card" key={bed.id}>
        <div className="hspl-assigned-copy">
          <strong>Bed {bed.bed_number}</strong>
          <span>Type: {bed.bed_type}</span>
          <span>Status: {bed.availability_status}</span>

          <span>
            Department: {
              departments.find(d => d.id === bed.department_id)?.name ||
              'Not assigned'
            }
          </span>

          <label>Change Bed Availability</label>
          <select
            value={bed.availability_status}
            onChange={e =>
              updateBedStatus(
                bed.id,
                e.target.value as
                  | 'AVAILABLE'
                  | 'OCCUPIED'
                  | 'MAINTENANCE'
              )
            }
          >
            <option value="AVAILABLE">Available</option>
            <option value="OCCUPIED">Occupied</option>
            <option value="MAINTENANCE">Maintenance</option>
            <option value="RESERVED">Reserved</option>
          </select>
        </div>
      </article>
    ))}
</div>
</section>
)}



                   {/* OTHER TABS */}
          {![
            'Overview',
            'Applications',
            'Profile Change Requests',
            'Hospital Profile',
            'Doctors',
            'Appointments',
            'Patients',
            'Beds',
            
            'Departments',
          ].includes(activeTab) && (
            <section className="hspl-panel hspl-coming-soon">
              <div className="hspl-empty-icon">
                {activeTab === 'Doctors' ? <Stethoscope size={30} /> :
                  activeTab === 'Beds' ? <BedDouble size={30} /> :
                    activeTab === 'Facilities' ? <Building2 size={30} /> :
                      <FileText size={30} />}
              </div>

              <h3>{activeTab} management</h3>

              <p>
                {hospital
                  ? `${activeTab} management for ${hospital.name} will be built in the next development stage.`
                  : 'Select an approved hospital to access this section.'}
              </p>

                  <span className="hspl-development-label">
                DEVELOPMENT IN PROGRESS
              </span>
            </section>
          )}
        </div>
      </main>
    </div>
  )
}