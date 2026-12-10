'use client'

import { useSearchParams } from 'next/navigation'
import {
  Activity,
  AlertCircle,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileHeart,
  FileText,
  LayoutDashboard,
  LogOut,
  Search,
  Stethoscope,
  Users,
  Video,
} from 'lucide-react'
import { Suspense, useEffect, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { toast } from 'sonner'
import { PortalTopBar } from '@/components/portals/portal-shared'
import { Btn, Card, Chip, Eyebrow, Field, Modal, Tabs, inputClass } from '@/components/healix/ui'
import {
  DEMO_APPOINTMENT_REQUESTS,
  DEMO_DOCTOR_PATIENTS,
  DEMO_DOCTOR_PROFILE,
  DEMO_SHARED_REPORTS,
  DEMO_WEEKLY_CONSULTATIONS,
  type DemoAppointmentRequest,
  type DemoAppointmentStatus,
  type DemoDoctorPatient,
  type DemoSharedReport,
} from '@/lib/portals-demo-data'
import { cn } from '@/lib/utils'

type DoctorTab = 'overview' | 'requests' | 'reports' | 'patients' | 'status'
type AuthMode = 'signin' | 'signup'

type StoredDoctorAccount = {
  name: string
  email: string
  password: string
  regId: string
  specialty: string
  hospital: string
}

const DEFAULT_DOCTOR_ACCOUNTS: StoredDoctorAccount[] = [
  {
    name: DEMO_DOCTOR_PROFILE.name,
    email: 'doctor@healix.health',
    password: 'HealixDoc@2026',
    regId: DEMO_DOCTOR_PROFILE.regId,
    specialty: DEMO_DOCTOR_PROFILE.specialty,
    hospital: DEMO_DOCTOR_PROFILE.hospital,
  },
]

const STATUS_BADGE: Record<DemoAppointmentStatus, string> = {
  Pending: 'bg-accent/25 text-accent-foreground border-accent/40',
  Confirmed: 'bg-secondary text-primary border-primary/20',
  'In Consultation': 'bg-primary text-primary-foreground border-primary',
  Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Rescheduled: 'bg-muted text-muted-foreground border-border',
}

function initialsOf(name: string): string {
  const cleaned = name.replace(/^Dr\.?\s+/i, '').trim()
  const parts = cleaned.split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'DR'
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('')
}

function DoctorPortalInner() {
  const params = useSearchParams()
  const initialMode = params.get('mode') === 'signup' ? 'signup' : 'signin'
  const initialView = params.get('view') as DoctorTab | null

  const [authMode, setAuthMode] = useState<AuthMode>(initialMode)
  const [signedInDoctor, setSignedInDoctor] = useState<StoredDoctorAccount | null>(null)
  const [showPass, setShowPass] = useState(false)
  const [authError, setAuthError] = useState('')

  // Sign In fields
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')

  // Create Account fields
  const [signupForm, setSignupForm] = useState({
    name: '',
    email: '',
    regId: '',
    specialty: 'General Medicine',
    hospital: '',
    password: '',
  })

  const [tab, setTab] = useState<DoctorTab>(
    initialView && ['overview', 'requests', 'reports', 'patients', 'status'].includes(initialView)
      ? initialView
      : 'overview',
  )
  const [mounted, setMounted] = useState(false)

  const [requests, setRequests] = useState<DemoAppointmentRequest[]>(DEMO_APPOINTMENT_REQUESTS)
  const [reports, setReports] = useState<DemoSharedReport[]>(DEMO_SHARED_REPORTS)
  const [patients] = useState<DemoDoctorPatient[]>(DEMO_DOCTOR_PATIENTS)

  const [reqFilter, setReqFilter] = useState<'All' | DemoAppointmentStatus>('All')
  const [patientQuery, setPatientQuery] = useState('')
  const [activeReport, setActiveReport] = useState<DemoSharedReport | null>(null)
  const [reportDraftNote, setReportDraftNote] = useState('')
  const [activePatient, setActivePatient] = useState<DemoDoctorPatient | null>(null)

  useEffect(() => {
    setMounted(true)
    try {
      const saved = sessionStorage.getItem('healix:doctorSession')
      if (saved) setSignedInDoctor(JSON.parse(saved))
    } catch {
      // ignore storage errors
    }
  }, [])

  useEffect(() => {
    setAuthMode(params.get('mode') === 'signup' ? 'signup' : 'signin')
  }, [params])

  function getAccounts(): StoredDoctorAccount[] {
    try {
      const raw = localStorage.getItem('healix:doctorAccounts')
      if (raw) {
        const extra = JSON.parse(raw) as StoredDoctorAccount[]
        return [...DEFAULT_DOCTOR_ACCOUNTS, ...extra]
      }
    } catch {
      // ignore
    }
    return DEFAULT_DOCTOR_ACCOUNTS
  }

  function enterDoctorSession(account: StoredDoctorAccount) {
    setSignedInDoctor(account)
    setAuthError('')
    try {
      sessionStorage.setItem('healix:doctorSession', JSON.stringify(account))
    } catch {
      // ignore
    }
  }

  function handleDoctorLogin(e: React.FormEvent) {
    e.preventDefault()
    const email = loginEmail.trim().toLowerCase()
    const match = getAccounts().find((a) => a.email.toLowerCase() === email && a.password === loginPassword)
    if (!match) {
      setAuthError('Invalid email or password. Please check your credentials and try again.')
      return
    }
    enterDoctorSession(match)
    toast.success(`Welcome back, ${match.name}`)
  }

  function handleDoctorSignup(e: React.FormEvent) {
    e.preventDefault()
    const email = signupForm.email.trim().toLowerCase()
    if (!signupForm.name.trim() || !email || !signupForm.regId.trim() || signupForm.password.length < 6) {
      setAuthError('Please complete all fields (password must be at least 6 characters).')
      return
    }
    const existing = getAccounts()
    if (existing.some((a) => a.email.toLowerCase() === email)) {
      setAuthError('An account with this email already exists. Please sign in.')
      return
    }
    const created: StoredDoctorAccount = {
      name: signupForm.name.trim().startsWith('Dr.') ? signupForm.name.trim() : `Dr. ${signupForm.name.trim()}`,
      email,
      password: signupForm.password,
      regId: signupForm.regId.trim(),
      specialty: signupForm.specialty.trim() || 'General Medicine',
      hospital: signupForm.hospital.trim() || 'HEALIX Partner Clinic',
    }
    try {
      const raw = localStorage.getItem('healix:doctorAccounts')
      const prev = raw ? (JSON.parse(raw) as StoredDoctorAccount[]) : []
      localStorage.setItem('healix:doctorAccounts', JSON.stringify([...prev, created]))
    } catch {
      // ignore
    }
    enterDoctorSession(created)
    toast.success('Doctor account created successfully')
  }

  function signOutDoctor() {
    setSignedInDoctor(null)
    setLoginPassword('')
    try {
      sessionStorage.removeItem('healix:doctorSession')
    } catch {
      // ignore
    }
    toast('Signed out of Doctor Portal')
  }

  const pendingCount = requests.filter((r) => r.status === 'Pending').length
  const unreviewedCount = reports.filter((r) => !r.reviewed).length

  const filteredRequests = useMemo(
    () => (reqFilter === 'All' ? requests : requests.filter((r) => r.status === reqFilter)),
    [requests, reqFilter],
  )

  const filteredPatients = useMemo(() => {
    const q = patientQuery.trim().toLowerCase()
    if (!q) return patients
    return patients.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.conditionFocus.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q),
    )
  }, [patients, patientQuery])

  function updateRequestStatus(id: string, nextStatus: DemoAppointmentStatus) {
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status: nextStatus } : r)))
    toast.success(`Appointment ${id} updated to "${nextStatus}"`)
  }

  function openReportInspect(report: DemoSharedReport) {
    setActiveReport(report)
    setReportDraftNote(report.doctorNote)
  }

  function saveReportReview(markReviewed: boolean) {
    if (!activeReport) return
    setReports((prev) =>
      prev.map((rep) =>
        rep.id === activeReport.id
          ? { ...rep, reviewed: markReviewed, doctorNote: reportDraftNote.trim() }
          : rep,
      ),
    )
    toast.success(
      markReviewed ? `Marked ${activeReport.id} as reviewed` : `Saved clinical note on ${activeReport.id}`,
    )
    setActiveReport(null)
  }

  if (!signedInDoctor) {
    return (
      <div className="min-h-dvh bg-background text-foreground">
        <PortalTopBar activePortal="doctor" />
        <main className="mx-auto grid max-w-6xl gap-10 px-5 py-10 md:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:py-16">
          <div className="flex flex-col justify-center gap-6">
            <Eyebrow>Healix Doctor Portal</Eyebrow>
            <h1 className="text-display text-4xl text-balance text-primary sm:text-5xl">
              Clinical clarity for <em className="text-accent-foreground/85 italic">every consultation.</em>
            </h1>
            <p className="max-w-lg leading-relaxed text-pretty text-muted-foreground">
              Manage incoming patient appointment requests, review shared blood reports and vitals trends, and keep every follow-up organized in one calm workspace.
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <Card className="bg-secondary/35 p-4 md:p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">Shared Health Reports</p>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  Review blood panels, 7-day vitals logs, and 3D symptom summaries before each visit begins.
                </p>
              </Card>
              <Card className="bg-card p-4 md:p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-accent-foreground">Live Status Workflow</p>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  Confirm appointment requests, transition active consultations, and add physician remarks smoothly.
                </p>
              </Card>
            </div>
          </div>

          <Card className="p-6 md:p-8">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                  <Stethoscope className="size-5" />
                </span>
                <div>
                  <h2 className="font-serif text-2xl text-primary">
                    {authMode === 'signin' ? 'Doctor Sign In' : 'Create Account'}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {authMode === 'signin' ? 'Access your clinical workspace' : 'Register as a verified clinician on Healix'}
                  </p>
                </div>
              </div>
            </div>

            <Tabs
              tabs={[
                { id: 'signin' as AuthMode, label: 'Sign In' },
                { id: 'signup' as AuthMode, label: 'Create Account' },
              ]}
              value={authMode}
              onChange={(v) => {
                setAuthMode(v)
                setAuthError('')
              }}
              className="mb-5 w-full [&>button]:flex-1"
            />

            {authError && (
              <p role="alert" className="mb-4 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
                {authError}
              </p>
            )}

            {authMode === 'signin' ? (
              <form onSubmit={handleDoctorLogin} className="flex flex-col gap-4">
                <Field label="Email Address" htmlFor="doc-email">
                  <input
                    id="doc-email"
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="doctor@healix.health"
                    required
                    className={inputClass}
                  />
                </Field>

                <Field label="Password" htmlFor="doc-pass">
                  <div className="relative">
                    <input
                      id="doc-pass"
                      type={showPass ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      required
                      className={cn(inputClass, 'pr-11')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
                    >
                      {showPass ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </Field>

                <Btn type="submit" size="lg" className="mt-2 w-full">
                  Sign In
                </Btn>
              </form>
            ) : (
              <form onSubmit={handleDoctorSignup} className="flex flex-col gap-3.5">
                <Field label="Full Name" htmlFor="doc-name">
                  <input
                    id="doc-name"
                    type="text"
                    value={signupForm.name}
                    onChange={(e) => setSignupForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="Dr. Rajeshwari Kulkarni"
                    required
                    className={inputClass}
                  />
                </Field>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Email Address" htmlFor="doc-up-email">
                    <input
                      id="doc-up-email"
                      type="email"
                      value={signupForm.email}
                      onChange={(e) => setSignupForm((f) => ({ ...f, email: e.target.value }))}
                      placeholder="name@clinic.com"
                      required
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Medical Council Reg. ID" htmlFor="doc-up-reg">
                    <input
                      id="doc-up-reg"
                      type="text"
                      value={signupForm.regId}
                      onChange={(e) => setSignupForm((f) => ({ ...f, regId: e.target.value }))}
                      placeholder="MH-MMC-51024"
                      required
                      className={inputClass}
                    />
                  </Field>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Specialty" htmlFor="doc-up-spec">
                    <input
                      id="doc-up-spec"
                      type="text"
                      value={signupForm.specialty}
                      onChange={(e) => setSignupForm((f) => ({ ...f, specialty: e.target.value }))}
                      placeholder="Cardiology / Physician"
                      required
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Clinic / Hospital" htmlFor="doc-up-hosp">
                    <input
                      id="doc-up-hosp"
                      type="text"
                      value={signupForm.hospital}
                      onChange={(e) => setSignupForm((f) => ({ ...f, hospital: e.target.value }))}
                      placeholder="City Care Hospital · Pune"
                      className={inputClass}
                    />
                  </Field>
                </div>

                <Field label="Password" htmlFor="doc-up-pass">
                  <input
                    id="doc-up-pass"
                    type="password"
                    value={signupForm.password}
                    onChange={(e) => setSignupForm((f) => ({ ...f, password: e.target.value }))}
                    placeholder="At least 6 characters"
                    required
                    className={inputClass}
                  />
                </Field>

                <Btn type="submit" size="lg" className="mt-2 w-full">
                  Create Account
                </Btn>
              </form>
            )}
          </Card>
        </main>
      </div>
    )
  }

  const navItems: Array<{ id: DoctorTab; label: string; icon: typeof LayoutDashboard; badge?: number }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'requests', label: 'Appointment Requests', icon: CalendarCheck2, badge: pendingCount },
    { id: 'reports', label: 'Shared Health Reports', icon: FileHeart, badge: unreviewedCount },
    { id: 'patients', label: 'Patient List', icon: Users },
    { id: 'status', label: 'Appointment Status', icon: Activity },
  ]

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <PortalTopBar
        activePortal="doctor"
        rightSlot={
          <Btn size="sm" variant="outline" onClick={signOutDoctor}>
            <LogOut className="size-3.5" /> Sign Out
          </Btn>
        }
      />

      <div className="mx-auto grid max-w-7xl gap-6 px-5 py-6 md:px-8 lg:grid-cols-[260px_1fr]">
        <aside className="flex flex-col gap-4 self-start">
          <Card className="p-4 md:p-5">
            <div className="flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-secondary font-serif text-lg text-primary">
                {initialsOf(signedInDoctor.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate font-serif text-base text-primary">{signedInDoctor.name}</p>
                <p className="truncate text-xs text-muted-foreground">{signedInDoctor.specialty}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between rounded-2xl bg-muted px-3 py-2 text-[11px] text-muted-foreground">
              <span>{signedInDoctor.regId}</span>
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-primary">Verified</span>
            </div>
          </Card>

          <nav
            aria-label="Doctor workspace navigation"
            className="no-scrollbar flex flex-row gap-1 overflow-x-auto rounded-3xl border border-border bg-card p-2 lg:flex-col"
          >
            {navItems.map((item) => {
              const Icon = item.icon
              const active = tab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={cn(
                    'flex shrink-0 cursor-pointer items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left text-xs font-medium transition',
                    active
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="size-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                        active ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-secondary text-primary',
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>
        </aside>

        <main className="flex min-w-0 flex-col gap-6">
          {tab === 'overview' && (
            <>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <Eyebrow>Clinical Overview</Eyebrow>
                  <h1 className="mt-1 font-serif text-3xl text-primary md:text-4xl">
                    Welcome, {signedInDoctor.name.split(',')[0]}
                  </h1>
                </div>
                <span className="rounded-full border border-border bg-card px-4 py-1.5 text-xs text-muted-foreground">
                  {signedInDoctor.hospital}
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  {
                    label: "Today's Appointments",
                    value: String(requests.length),
                    sub: `${requests.filter((r) => r.mode === 'Video Consult').length} video · ${requests.filter((r) => r.mode === 'In-Clinic').length} clinic`,
                    tint: 'bg-secondary text-primary',
                    icon: CalendarCheck2,
                  },
                  {
                    label: 'Pending Requests',
                    value: String(pendingCount),
                    sub: 'Awaiting slot confirmation',
                    tint: 'bg-accent/35 text-accent-foreground',
                    icon: Clock,
                  },
                  {
                    label: 'Shared Health Reports',
                    value: String(reports.length),
                    sub: `${unreviewedCount} unreviewed patient uploads`,
                    tint: 'bg-secondary text-primary',
                    icon: FileHeart,
                  },
                  {
                    label: 'Active Patient Panel',
                    value: String(patients.length),
                    sub: 'Ongoing care & follow-ups',
                    tint: 'bg-muted text-primary',
                    icon: Users,
                  },
                ].map((kpi) => {
                  const Icon = kpi.icon
                  return (
                    <Card key={kpi.label} className="p-5">
                      <span className={`flex size-10 items-center justify-center rounded-2xl ${kpi.tint}`}>
                        <Icon className="size-5" />
                      </span>
                      <p className="mt-4 font-serif text-3xl text-primary">{kpi.value}</p>
                      <p className="mt-1 text-xs font-medium text-foreground">{kpi.label}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{kpi.sub}</p>
                    </Card>
                  )
                })}
              </div>

              <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
                <Card>
                  <div>
                    <h2 className="font-serif text-2xl text-primary">Weekly Consultations</h2>
                    <p className="text-xs text-muted-foreground">In-Clinic vs Telehealth Video</p>
                  </div>
                  <div className="mt-4 h-60 w-full">
                    {mounted && (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={DEMO_WEEKLY_CONSULTATIONS} barGap={6}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e6e3dc" />
                          <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#5f6b64' }} />
                          <YAxis tick={{ fontSize: 12, fill: '#5f6b64' }} />
                          <Tooltip />
                          <Bar dataKey="inClinic" name="In-Clinic" fill="#254c3b" radius={[6, 6, 0, 0]} />
                          <Bar dataKey="video" name="Video Consult" fill="#d8a18a" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </Card>

                <Card>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-serif text-2xl text-primary">Priority Requests</h2>
                    <button
                      type="button"
                      onClick={() => setTab('requests')}
                      className="cursor-pointer text-xs font-medium text-primary hover:underline"
                    >
                      View all
                    </button>
                  </div>
                  <div className="mt-4 flex flex-col gap-3">
                    {requests.slice(0, 3).map((req) => (
                      <div key={req.id} className="rounded-2xl border border-border bg-background p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold text-foreground">{req.patientName}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {req.requestedSlot} · {req.mode}
                            </p>
                          </div>
                          <span className={cn('rounded-full border px-2.5 py-0.5 text-[10px] font-medium', STATUS_BADGE[req.status])}>
                            {req.status}
                          </span>
                        </div>
                        <p className="mt-2 text-xs text-muted-foreground">{req.reason}</p>
                        {req.status === 'Pending' && (
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            <Btn size="sm" onClick={() => updateRequestStatus(req.id, 'Confirmed')}>
                              Confirm Slot
                            </Btn>
                            <Btn size="sm" variant="outline" onClick={() => setTab('reports')}>
                              Reports ({req.sharedReportCount})
                            </Btn>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </>
          )}

          {tab === 'requests' && (
            <section className="flex flex-col gap-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <Eyebrow>Scheduling</Eyebrow>
                  <h1 className="mt-1 font-serif text-3xl text-primary">Appointment Requests</h1>
                  <p className="text-xs text-muted-foreground">
                    Review incoming booking requests and update consultation status.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['All', 'Pending', 'Confirmed', 'In Consultation', 'Completed', 'Rescheduled'] as const).map((st) => (
                    <Chip key={st} active={reqFilter === st} onClick={() => setReqFilter(st)} className="h-8 px-3 text-xs">
                      {st}
                    </Chip>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3">
                {filteredRequests.map((req) => (
                  <Card key={req.id} className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-medium text-primary">
                          {req.id}
                        </span>
                        <h3 className="font-serif text-xl text-primary">{req.patientName}</h3>
                        <span className="text-xs text-muted-foreground">
                          ({req.ageGender} · {req.city})
                        </span>
                        {req.urgency === 'Priority' && (
                          <span className="rounded-full bg-accent/35 px-2.5 py-0.5 text-[10px] font-medium text-accent-foreground">
                            Priority
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-foreground">{req.reason}</p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3.5 text-primary" /> {req.requestedSlot}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Video className="size-3.5 text-primary" /> {req.mode}
                        </span>
                        <span>
                          Vitals: <strong className="text-foreground">{req.vitalsPreview}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn('rounded-full border px-3 py-1 text-xs font-medium', STATUS_BADGE[req.status])}>
                        {req.status}
                      </span>
                      {req.status !== 'Confirmed' && req.status !== 'Completed' && (
                        <Btn size="sm" onClick={() => updateRequestStatus(req.id, 'Confirmed')}>
                          Confirm
                        </Btn>
                      )}
                      {req.status !== 'In Consultation' && req.status !== 'Completed' && (
                        <Btn size="sm" variant="secondary" onClick={() => updateRequestStatus(req.id, 'In Consultation')}>
                          Start Consult
                        </Btn>
                      )}
                      {req.status !== 'Completed' && (
                        <Btn size="sm" variant="outline" onClick={() => updateRequestStatus(req.id, 'Completed')}>
                          Complete
                        </Btn>
                      )}
                      {req.status === 'Pending' && (
                        <Btn size="sm" variant="ghost" onClick={() => updateRequestStatus(req.id, 'Rescheduled')}>
                          Reschedule
                        </Btn>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          )}

          {tab === 'reports' && (
            <section className="flex flex-col gap-5">
              <div>
                <Eyebrow>Patient Uploads</Eyebrow>
                <h1 className="mt-1 font-serif text-3xl text-primary">Patient-Shared Health Reports</h1>
                <p className="text-xs text-muted-foreground">
                  Consented labs, home vitals logs, and 3D symptom summaries shared prior to appointments.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {reports.map((rep) => (
                  <Card key={rep.id} className="flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-[11px] font-medium text-primary">
                          <FileText className="size-3.5" /> {rep.category}
                        </span>
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                            rep.reviewed ? 'bg-emerald-50 text-emerald-800' : 'bg-accent/35 text-accent-foreground',
                          )}
                        >
                          {rep.reviewed ? 'Reviewed' : 'Needs Review'}
                        </span>
                      </div>

                      <h3 className="mt-3 font-serif text-2xl text-primary">{rep.title}</h3>
                      <p className="mt-0.5 text-xs font-medium text-foreground">{rep.patientName}</p>
                      <p className="text-[11px] text-muted-foreground">{rep.sharedAt}</p>
                      <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">{rep.summary}</p>

                      {rep.flaggedFindings.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {rep.flaggedFindings.map((f) => (
                            <span
                              key={f}
                              className="inline-flex items-center gap-1 rounded-full bg-accent/25 px-2.5 py-0.5 text-[11px] font-medium text-accent-foreground"
                            >
                              <AlertCircle className="size-3" /> {f}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-3">
                      <span className="text-[11px] text-muted-foreground">{rep.metrics.length} key biomarkers</span>
                      <Btn size="sm" onClick={() => openReportInspect(rep)}>
                        <Eye className="size-3.5" /> Inspect Report
                      </Btn>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          )}

          {tab === 'patients' && (
            <section className="flex flex-col gap-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <Eyebrow>Clinical Roster</Eyebrow>
                  <h1 className="mt-1 font-serif text-3xl text-primary">Patient List</h1>
                  <p className="text-xs text-muted-foreground">Search patient records, latest vitals, and medicine adherence.</p>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={patientQuery}
                    onChange={(e) => setPatientQuery(e.target.value)}
                    placeholder="Search patient, city, condition..."
                    className={cn(inputClass, 'h-10 rounded-full pl-10 text-xs')}
                  />
                </div>
              </div>

              <Card className="overflow-hidden p-0 md:p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border bg-muted/60 text-[11px] uppercase tracking-wider text-muted-foreground">
                      <tr>
                        <th className="px-5 py-3.5 font-semibold">Patient</th>
                        <th className="px-5 py-3.5 font-semibold">Focus Area</th>
                        <th className="px-5 py-3.5 font-semibold">Latest Vitals</th>
                        <th className="px-5 py-3.5 font-semibold">Med Adherence</th>
                        <th className="px-5 py-3.5 font-semibold">Risk</th>
                        <th className="px-5 py-3.5 text-right font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {filteredPatients.map((p) => (
                        <tr key={p.id} className="hover:bg-muted/30">
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-foreground">{p.name}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {p.ageGender} · {p.location}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-foreground">{p.conditionFocus}</td>
                          <td className="px-5 py-3.5 text-muted-foreground">
                            BP <strong className="text-foreground">{p.bp}</strong> · HR {p.heartRate}
                            <span className="block text-[11px] text-primary">{p.hba1cOrSugar}</span>
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-2">
                              <div className="h-2 w-20 overflow-hidden rounded-full bg-secondary">
                                <div className="h-full rounded-full bg-primary" style={{ width: `${p.medicineAdherence}%` }} />
                              </div>
                              <span className="font-semibold text-primary">{p.medicineAdherence}%</span>
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            <span
                              className={cn(
                                'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                                p.risk === 'Low'
                                  ? 'bg-emerald-50 text-emerald-800'
                                  : p.risk === 'Moderate'
                                    ? 'bg-secondary text-primary'
                                    : 'bg-accent/35 text-accent-foreground',
                              )}
                            >
                              {p.risk}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <Btn size="sm" variant="outline" onClick={() => setActivePatient(p)}>
                              Open Chart
                            </Btn>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </section>
          )}

          {tab === 'status' && (
            <section className="flex flex-col gap-5">
              <div>
                <Eyebrow>Workflow</Eyebrow>
                <h1 className="mt-1 font-serif text-3xl text-primary">Appointment Status</h1>
                <p className="text-xs text-muted-foreground">
                  Manage consultations from Pending Request through Completion.
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {(['Pending', 'Confirmed', 'In Consultation', 'Completed'] as const).map((col) => {
                  const colItems = requests.filter((r) => r.status === col)
                  return (
                    <Card key={col} className="flex flex-col gap-3 p-4">
                      <div className="flex items-center justify-between">
                        <span className={cn('rounded-full border px-3 py-1 text-xs font-medium', STATUS_BADGE[col])}>
                          {col}
                        </span>
                        <span className="text-xs font-semibold text-muted-foreground">{colItems.length}</span>
                      </div>
                      <div className="flex flex-col gap-2.5">
                        {colItems.length === 0 ? (
                          <p className="rounded-2xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                            No items in {col}
                          </p>
                        ) : (
                          colItems.map((item) => (
                            <div key={item.id} className="rounded-2xl border border-border bg-background p-3">
                              <p className="text-xs font-semibold text-foreground">{item.patientName}</p>
                              <p className="mt-0.5 text-[11px] text-primary">{item.requestedSlot}</p>
                              <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">{item.reason}</p>
                              <div className="mt-2.5 flex flex-wrap gap-1.5">
                                {col !== 'Confirmed' && col !== 'Completed' && (
                                  <Btn size="sm" onClick={() => updateRequestStatus(item.id, 'Confirmed')} className="h-7 px-2.5 text-[11px]">
                                    Confirm
                                  </Btn>
                                )}
                                {col !== 'In Consultation' && col !== 'Completed' && (
                                  <Btn size="sm" variant="secondary" onClick={() => updateRequestStatus(item.id, 'In Consultation')} className="h-7 px-2.5 text-[11px]">
                                    Consult
                                  </Btn>
                                )}
                                {col !== 'Completed' && (
                                  <Btn size="sm" variant="outline" onClick={() => updateRequestStatus(item.id, 'Completed')} className="h-7 px-2.5 text-[11px]">
                                    Complete
                                  </Btn>
                                )}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </Card>
                  )
                })}
              </div>
            </section>
          )}
        </main>
      </div>

      <Modal
        open={Boolean(activeReport)}
        onClose={() => setActiveReport(null)}
        title={activeReport?.title || 'Shared Report'}
        description={activeReport ? `${activeReport.patientName} · ${activeReport.category}` : undefined}
        wide
      >
        {activeReport && (
          <div className="flex flex-col gap-4">
            <p className="text-sm leading-relaxed text-muted-foreground">{activeReport.summary}</p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {activeReport.metrics.map((m) => (
                <div key={m.label} className="rounded-2xl border border-border bg-background p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">{m.label}</span>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-medium',
                        m.status === 'Normal'
                          ? 'bg-emerald-50 text-emerald-800'
                          : m.status === 'Watch'
                            ? 'bg-secondary text-primary'
                            : 'bg-accent/35 text-accent-foreground',
                      )}
                    >
                      {m.status}
                    </span>
                  </div>
                  <p className="mt-1 font-serif text-xl text-primary">{m.value}</p>
                </div>
              ))}
            </div>

            <Field label="Physician Review Remark" htmlFor="doc-note">
              <textarea
                id="doc-note"
                rows={3}
                value={reportDraftNote}
                onChange={(e) => setReportDraftNote(e.target.value)}
                placeholder="Add follow-up guidance or prescription review notes..."
                className="w-full rounded-xl border border-input bg-background p-3 text-sm outline-none focus:border-primary"
              />
            </Field>

            <div className="flex flex-wrap justify-end gap-2">
              <Btn variant="outline" onClick={() => saveReportReview(false)}>
                Save Draft Note
              </Btn>
              <Btn onClick={() => saveReportReview(true)}>
                <CheckCircle2 className="size-4" /> Mark Reviewed
              </Btn>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(activePatient)}
        onClose={() => setActivePatient(null)}
        title={activePatient?.name || 'Patient Chart'}
        description={
          activePatient ? `${activePatient.ageGender} · ${activePatient.location} · Last visit ${activePatient.lastVisit}` : undefined
        }
      >
        {activePatient && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-background p-3">
                <p className="text-[11px] text-muted-foreground">Blood Pressure</p>
                <p className="font-serif text-lg text-primary">{activePatient.bp}</p>
              </div>
              <div className="rounded-2xl bg-background p-3">
                <p className="text-[11px] text-muted-foreground">Heart Rate</p>
                <p className="font-serif text-lg text-primary">{activePatient.heartRate}</p>
              </div>
              <div className="rounded-2xl bg-background p-3">
                <p className="text-[11px] text-muted-foreground">Glycemic</p>
                <p className="font-serif text-sm font-medium text-primary">{activePatient.hba1cOrSugar}</p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Active Medicines</p>
              <ul className="mt-2 space-y-1.5">
                {activePatient.activeMedicines.map((med) => (
                  <li key={med} className="rounded-xl bg-secondary/40 px-3 py-2 text-xs font-medium text-primary">
                    {med}
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex justify-end">
              <Btn onClick={() => setActivePatient(null)}>Close Chart</Btn>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

export function DoctorPortal() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <DoctorPortalInner />
    </Suspense>
  )
}
