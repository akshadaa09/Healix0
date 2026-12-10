'use client'

import { useSearchParams } from 'next/navigation'
import {
  Activity,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCheck2,
  FilePlus2,
  LogOut,
  Search,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Users,
  XCircle,
} from 'lucide-react'
import { Suspense, useEffect, useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { toast } from 'sonner'
import { PortalTopBar } from '@/components/portals/portal-shared'
import { Btn, Card, Chip, Eyebrow, Field, Modal, inputClass } from '@/components/healix/ui'
import {
  DEMO_ADMIN_MONTHLY_ANALYTICS,
  DEMO_ADMIN_USERS,
  DEMO_DOCTOR_VERIFICATIONS,
  DEMO_HEALTH_CONTENT,
  DEMO_MODULE_ADOPTION,
  DEMO_REGISTERED_DOCTORS,
  type DemoHealthContentItem,
  type DemoPlatformUser,
  type DemoRegisteredDoctor,
  type DemoVerificationApplicant,
} from '@/lib/portals-demo-data'
import { cn } from '@/lib/utils'

type AdminTab = 'analytics' | 'verification' | 'doctors' | 'users' | 'content'

const ADMIN_CREDENTIAL = {
  email: 'admin@healix.health',
  password: 'HealixAdmin@2026',
  name: 'Operations Administrator',
}

function AdminPortalInner() {
  const params = useSearchParams()
  const initialTab = params.get('tab') as AdminTab | null

  const [signedInAdmin, setSignedInAdmin] = useState(false)
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [authError, setAuthError] = useState('')

  const [tab, setTab] = useState<AdminTab>(
    initialTab && ['analytics', 'verification', 'doctors', 'users', 'content'].includes(initialTab)
      ? initialTab
      : 'analytics',
  )
  const [mounted, setMounted] = useState(false)

  const [verifications, setVerifications] = useState<DemoVerificationApplicant[]>(DEMO_DOCTOR_VERIFICATIONS)
  const [doctors, setDoctors] = useState<DemoRegisteredDoctor[]>(DEMO_REGISTERED_DOCTORS)
  const [users, setUsers] = useState<DemoPlatformUser[]>(DEMO_ADMIN_USERS)
  const [content, setContent] = useState<DemoHealthContentItem[]>(DEMO_HEALTH_CONTENT)

  const [verFilter, setVerFilter] = useState<'All' | DemoVerificationApplicant['status']>('All')
  const [userQuery, setUserQuery] = useState('')
  const [userFilter, setUserFilter] = useState<'All' | DemoPlatformUser['status']>('All')
  const [docQuery, setDocQuery] = useState('')

  const [previewArticle, setPreviewArticle] = useState<DemoHealthContentItem | null>(null)
  const [addArticleOpen, setAddArticleOpen] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newCategory, setNewCategory] = useState<DemoHealthContentItem['category']>('Preventive Guide')
  const [newSummary, setNewSummary] = useState('')

  useEffect(() => {
    setMounted(true)
    try {
      if (sessionStorage.getItem('healix:adminSession') === '1') {
        setSignedInAdmin(true)
      }
    } catch {
      // ignore
    }
  }, [])

  function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault()
    if (
      loginEmail.trim().toLowerCase() === ADMIN_CREDENTIAL.email &&
      loginPassword === ADMIN_CREDENTIAL.password
    ) {
      setSignedInAdmin(true)
      setAuthError('')
      try {
        sessionStorage.setItem('healix:adminSession', '1')
      } catch {
        // ignore
      }
      toast.success('Signed into Admin Portal')
    } else {
      setAuthError('Invalid administrator email or password.')
    }
  }

  function signOutAdmin() {
    setSignedInAdmin(false)
    setLoginPassword('')
    try {
      sessionStorage.removeItem('healix:adminSession')
    } catch {
      // ignore
    }
    toast('Signed out of Admin Portal')
  }

  const pendingVerCount = verifications.filter((v) => v.status === 'Pending Review').length
  const totalRegisteredDocs = 408 + doctors.length
  const publishedContentCount = content.filter((c) => c.status === 'Published').length

  const filteredVerifications = useMemo(
    () => (verFilter === 'All' ? verifications : verifications.filter((v) => v.status === verFilter)),
    [verifications, verFilter],
  )

  const filteredDoctors = useMemo(() => {
    const q = docQuery.trim().toLowerCase()
    if (!q) return doctors
    return doctors.filter(
      (d) => d.name.toLowerCase().includes(q) || d.specialty.toLowerCase().includes(q) || d.city.toLowerCase().includes(q),
    )
  }, [doctors, docQuery])

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase()
    return users.filter((u) => {
      const matchFilter = userFilter === 'All' || u.status === userFilter
      const matchQ = !q || u.name.toLowerCase().includes(q) || u.city.toLowerCase().includes(q) || u.role.toLowerCase().includes(q)
      return matchFilter && matchQ
    })
  }, [users, userQuery, userFilter])

  function handleVerificationDecision(id: string, nextStatus: DemoVerificationApplicant['status']) {
    const applicant = verifications.find((v) => v.id === id)
    setVerifications((prev) => prev.map((v) => (v.id === id ? { ...v, status: nextStatus } : v)))

    if (nextStatus === 'Verified' && applicant) {
      setDoctors((prev) => {
        if (prev.some((d) => d.nmcRegNo === applicant.nmcRegNo)) return prev
        return [
          {
            id: `DOC-NEW-${prev.length + 1}`,
            name: applicant.name,
            specialty: applicant.specialty,
            city: applicant.city,
            nmcRegNo: applicant.nmcRegNo,
            consultsThisMonth: 0,
            rating: 5.0,
            whatsappConnected: true,
            status: 'Active',
          },
          ...prev,
        ]
      })
      toast.success(`${applicant.name} verified & added to Registered Doctors`)
    } else {
      toast(`${applicant?.name || id}: marked as "${nextStatus}"`)
    }
  }

  function toggleDoctorStatus(id: string) {
    setDoctors((prev) =>
      prev.map((d) => (d.id === id ? { ...d, status: d.status === 'Active' ? 'Paused' : 'Active' } : d)),
    )
    toast.success('Updated doctor directory status')
  }

  function setUserStatus(id: string, status: DemoPlatformUser['status']) {
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, status } : u)))
    toast.success(`User ${id} status changed to "${status}"`)
  }

  function toggleContentPublish(id: string) {
    setContent((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status: c.status === 'Published' ? 'Draft' : 'Published' } : c)),
    )
    toast.success('Updated content publication state')
  }

  function createContent(e: React.FormEvent) {
    e.preventDefault()
    if (!newTitle.trim()) return
    const item: DemoHealthContentItem = {
      id: `CNT-${100 + content.length + 1}`,
      title: newTitle.trim(),
      category: newCategory,
      languages: 23,
      updatedAt: 'Dec 2026',
      author: 'HEALIX Editorial Desk',
      status: 'Published',
      summary: newSummary.trim() || 'Reviewed healthcare guidance published across patient modules.',
    }
    setContent((prev) => [item, ...prev])
    setNewTitle('')
    setNewSummary('')
    setAddArticleOpen(false)
    toast.success('Published new healthcare content item')
  }

  if (!signedInAdmin) {
    return (
      <div className="min-h-dvh bg-background text-foreground">
        <PortalTopBar activePortal="admin" />
        <main className="mx-auto grid max-w-6xl gap-10 px-5 py-10 md:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:py-16">
          <div className="flex flex-col justify-center gap-6">
            <Eyebrow>Healix Admin Portal</Eyebrow>
            <h1 className="text-display text-4xl text-balance text-primary sm:text-5xl">
              Trusted oversight for <em className="text-accent-foreground/85 italic">healthcare operations.</em>
            </h1>
            <p className="max-w-lg leading-relaxed text-pretty text-muted-foreground">
              Verify clinician credentials, monitor platform analytics across patient modules, govern user safety, and curate verified healthcare guides.
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <Card className="bg-secondary/35 p-4 md:p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">Clinician Verification</p>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  Review NMC registration documents and approve qualified practitioners into Find Care.
                </p>
              </Card>
              <Card className="bg-card p-4 md:p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-accent-foreground">Analytics & CMS</p>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  Track patient growth trends and manage multilingual preventive guides and schemes.
                </p>
              </Card>
            </div>
          </div>

          <Card className="self-center p-6 md:p-8">
            <div className="mb-6 flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                <ShieldCheck className="size-5" />
              </span>
              <div>
                <h2 className="font-serif text-2xl text-primary">Admin Sign In</h2>
                <p className="text-xs text-muted-foreground">Authorized operations console access</p>
              </div>
            </div>

            {authError && (
              <p role="alert" className="mb-4 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
                {authError}
              </p>
            )}

            <form onSubmit={handleAdminLogin} className="flex flex-col gap-4">
              <Field label="Administrator Email" htmlFor="adm-email">
                <input
                  id="adm-email"
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="admin@healix.health"
                  required
                  className={inputClass}
                />
              </Field>

              <Field label="Password" htmlFor="adm-pass">
                <div className="relative">
                  <input
                    id="adm-pass"
                    type={showPass ? 'text' : 'password'}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter administrator password"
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
          </Card>
        </main>
      </div>
    )
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof BarChart3; badge?: number }> = [
    { id: 'analytics', label: 'Overview Analytics', icon: BarChart3 },
    { id: 'verification', label: 'Doctor Verification', icon: FileCheck2, badge: pendingVerCount },
    { id: 'doctors', label: 'Registered Doctors', icon: Stethoscope },
    { id: 'users', label: 'User Management', icon: Users },
    { id: 'content', label: 'Healthcare Content', icon: BookOpen },
  ]

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <PortalTopBar
        activePortal="admin"
        rightSlot={
          <Btn size="sm" variant="outline" onClick={signOutAdmin}>
            <LogOut className="size-3.5" /> Sign Out
          </Btn>
        }
      />

      <div className="mx-auto grid max-w-7xl gap-6 px-5 py-6 md:px-8 lg:grid-cols-[260px_1fr]">
        <aside className="flex flex-col gap-4 self-start">
          <Card className="p-4 md:p-5">
            <div className="flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                <ShieldCheck className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate font-serif text-base text-primary">{ADMIN_CREDENTIAL.name}</p>
                <p className="truncate text-xs text-muted-foreground">{ADMIN_CREDENTIAL.email}</p>
              </div>
            </div>
          </Card>

          <nav
            aria-label="Admin workspace navigation"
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
                        active ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-accent/35 text-accent-foreground',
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
          {tab === 'analytics' && (
            <>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <Eyebrow>Platform Governance</Eyebrow>
                  <h1 className="mt-1 font-serif text-3xl text-primary md:text-4xl">Admin Overview Analytics</h1>
                </div>
                <Btn variant="coral" size="sm" onClick={() => setTab('verification')}>
                  Review {pendingVerCount} Pending Doctors
                </Btn>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  {
                    label: 'Total Patients',
                    value: '14,820',
                    sub: '+12.3% vs Nov · 23 languages',
                    tint: 'bg-secondary text-primary',
                    icon: Users,
                  },
                  {
                    label: 'Registered Doctors',
                    value: String(totalRegisteredDocs),
                    sub: 'Verified pan-India clinicians',
                    tint: 'bg-primary text-primary-foreground',
                    icon: Stethoscope,
                  },
                  {
                    label: 'Pending Verifications',
                    value: String(pendingVerCount),
                    sub: 'NMC & clinic credentials in queue',
                    tint: 'bg-accent/35 text-accent-foreground',
                    icon: FileCheck2,
                  },
                  {
                    label: 'Published Health Guides',
                    value: `${64 + publishedContentCount}`,
                    sub: `${publishedContentCount} featured CMS items live`,
                    tint: 'bg-muted text-primary',
                    icon: Activity,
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

              <div className="grid gap-6 xl:grid-cols-2">
                <Card>
                  <div>
                    <h2 className="font-serif text-2xl text-primary">Monthly Platform Growth</h2>
                    <p className="text-xs text-muted-foreground">Registered Patients & Monthly Consults</p>
                  </div>
                  <div className="mt-4 h-64 w-full">
                    {mounted && (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={DEMO_ADMIN_MONTHLY_ANALYTICS}>
                          <defs>
                            <linearGradient id="healixForestArea" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#254c3b" stopOpacity={0.28} />
                              <stop offset="95%" stopColor="#254c3b" stopOpacity={0.02} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e6e3dc" />
                          <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#5f6b64' }} />
                          <YAxis tick={{ fontSize: 12, fill: '#5f6b64' }} />
                          <Tooltip />
                          <Area
                            type="monotone"
                            dataKey="patients"
                            name="Total Patients"
                            stroke="#254c3b"
                            strokeWidth={2.5}
                            fill="url(#healixForestArea)"
                          />
                          <Area
                            type="monotone"
                            dataKey="consults"
                            name="Consultations"
                            stroke="#d8a18a"
                            strokeWidth={2}
                            fill="#dce8df"
                            fillOpacity={0.45}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </Card>

                <Card>
                  <div>
                    <h2 className="font-serif text-2xl text-primary">HEALIX Module Adoption</h2>
                    <p className="text-xs text-muted-foreground">Active user engagement across patient modules</p>
                  </div>
                  <div className="mt-4 h-64 w-full">
                    {mounted && (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={DEMO_MODULE_ADOPTION} layout="vertical" margin={{ left: 16 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e6e3dc" />
                          <XAxis type="number" tick={{ fontSize: 11, fill: '#5f6b64' }} />
                          <YAxis type="category" dataKey="module" width={145} tick={{ fontSize: 11, fill: '#1f2a24' }} />
                          <Tooltip />
                          <Bar dataKey="users" name="Active Users" fill="#8fb39c" radius={[0, 8, 8, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </Card>
              </div>
            </>
          )}

          {tab === 'verification' && (
            <section className="flex flex-col gap-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <Eyebrow>Credential Audit</Eyebrow>
                  <h1 className="mt-1 font-serif text-3xl text-primary">Doctor Verification Queue</h1>
                  <p className="text-xs text-muted-foreground">
                    Inspect medical council registrations and approve qualified practitioners into the Healix directory.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['All', 'Pending Review', 'Verified', 'Clarification Requested', 'Rejected'] as const).map((st) => (
                    <Chip key={st} active={verFilter === st} onClick={() => setVerFilter(st)} className="h-8 px-3 text-xs">
                      {st}
                    </Chip>
                  ))}
                </div>
              </div>

              <div className="grid gap-4">
                {filteredVerifications.map((doc) => (
                  <Card key={doc.id} className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-medium text-primary">
                          {doc.nmcRegNo}
                        </span>
                        <h3 className="font-serif text-xl text-primary">{doc.name}</h3>
                        <span className="text-xs text-muted-foreground">· {doc.specialty}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {doc.hospital} · {doc.city} · {doc.experience} experience · Submitted {doc.submittedDate}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {doc.documents.map((d) => (
                          <span
                            key={d}
                            className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] font-medium text-primary"
                          >
                            <FileCheck2 className="size-3" /> {d}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          'rounded-full px-3 py-1 text-xs font-medium',
                          doc.status === 'Verified'
                            ? 'bg-emerald-50 text-emerald-800'
                            : doc.status === 'Rejected'
                              ? 'bg-destructive/10 text-destructive'
                              : doc.status === 'Clarification Requested'
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-secondary text-primary',
                        )}
                      >
                        {doc.status}
                      </span>
                      {doc.status !== 'Verified' && (
                        <Btn size="sm" onClick={() => handleVerificationDecision(doc.id, 'Verified')}>
                          <CheckCircle2 className="size-3.5" /> Approve & Verify
                        </Btn>
                      )}
                      {doc.status === 'Pending Review' && (
                        <>
                          <Btn size="sm" variant="outline" onClick={() => handleVerificationDecision(doc.id, 'Clarification Requested')}>
                            Request Docs
                          </Btn>
                          <Btn size="sm" variant="coral" onClick={() => handleVerificationDecision(doc.id, 'Rejected')}>
                            <XCircle className="size-3.5" /> Reject
                          </Btn>
                        </>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          )}

          {tab === 'doctors' && (
            <section className="flex flex-col gap-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <Eyebrow>Directory</Eyebrow>
                  <h1 className="mt-1 font-serif text-3xl text-primary">Registered Doctors Directory</h1>
                  <p className="text-xs text-muted-foreground">Overview of verified clinicians, consult volume & WhatsApp clinic bridge.</p>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={docQuery}
                    onChange={(e) => setDocQuery(e.target.value)}
                    placeholder="Search doctor, city, specialty..."
                    className={cn(inputClass, 'h-10 rounded-full pl-10 text-xs')}
                  />
                </div>
              </div>

              <Card className="overflow-hidden p-0 md:p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border bg-muted/60 text-[11px] uppercase tracking-wider text-muted-foreground">
                      <tr>
                        <th className="px-5 py-3.5 font-semibold">Doctor</th>
                        <th className="px-5 py-3.5 font-semibold">NMC Reg.</th>
                        <th className="px-5 py-3.5 font-semibold">Consults (Mo)</th>
                        <th className="px-5 py-3.5 font-semibold">WhatsApp Clinic</th>
                        <th className="px-5 py-3.5 font-semibold">Status</th>
                        <th className="px-5 py-3.5 text-right font-semibold">Toggle</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {filteredDoctors.map((d) => (
                        <tr key={d.id} className="hover:bg-muted/30">
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-foreground">{d.name}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {d.specialty} · {d.city}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 font-mono text-[11px] text-primary">{d.nmcRegNo}</td>
                          <td className="px-5 py-3.5 font-medium">
                            {d.consultsThisMonth} ({d.rating}★)
                          </td>
                          <td className="px-5 py-3.5">
                            <span
                              className={cn(
                                'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                                d.whatsappConnected ? 'bg-secondary text-primary' : 'bg-muted text-muted-foreground',
                              )}
                            >
                              {d.whatsappConnected ? 'Connected' : 'Pending setup'}
                            </span>
                          </td>
                          <td className="px-5 py-3.5">
                            <span
                              className={cn(
                                'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                                d.status === 'Active' ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800',
                              )}
                            >
                              {d.status}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <Btn size="sm" variant="outline" onClick={() => toggleDoctorStatus(d.id)}>
                              {d.status === 'Active' ? 'Pause' : 'Activate'}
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

          {tab === 'users' && (
            <section className="flex flex-col gap-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <Eyebrow>Accounts</Eyebrow>
                  <h1 className="mt-1 font-serif text-3xl text-primary">User Management</h1>
                  <p className="text-xs text-muted-foreground">Monitor patient & caregiver accounts, consent status, and moderation flags.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <input
                      value={userQuery}
                      onChange={(e) => setUserQuery(e.target.value)}
                      placeholder="Search users..."
                      className={cn(inputClass, 'h-9 w-52 rounded-full pl-9 text-xs')}
                    />
                  </div>
                  {(['All', 'Active', 'Flagged', 'Suspended'] as const).map((f) => (
                    <Chip key={f} active={userFilter === f} onClick={() => setUserFilter(f)} className="h-8 px-3 text-xs">
                      {f}
                    </Chip>
                  ))}
                </div>
              </div>

              <Card className="overflow-hidden p-0 md:p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border bg-muted/60 text-[11px] uppercase tracking-wider text-muted-foreground">
                      <tr>
                        <th className="px-5 py-3.5 font-semibold">User</th>
                        <th className="px-5 py-3.5 font-semibold">Role & City</th>
                        <th className="px-5 py-3.5 font-semibold">Consent</th>
                        <th className="px-5 py-3.5 font-semibold">Status</th>
                        <th className="px-5 py-3.5 text-right font-semibold">Moderation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {filteredUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-muted/30">
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-foreground">{u.name}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {u.id} · Joined {u.joinedDate}
                            </p>
                          </td>
                          <td className="px-5 py-3.5">
                            <span className="font-medium text-primary">{u.role}</span>
                            <span className="block text-[11px] text-muted-foreground">
                              {u.city} · {u.modulesUsed}/6 modules
                            </span>
                          </td>
                          <td className="px-5 py-3.5">
                            <span
                              className={cn(
                                'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                                u.consentGranted ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800',
                              )}
                            >
                              {u.consentGranted ? 'Granted' : 'Incomplete'}
                            </span>
                          </td>
                          <td className="px-5 py-3.5">
                            <span
                              className={cn(
                                'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                                u.status === 'Active'
                                  ? 'bg-secondary text-primary'
                                  : u.status === 'Flagged'
                                    ? 'bg-accent/35 text-accent-foreground'
                                    : 'bg-destructive/10 text-destructive',
                              )}
                            >
                              {u.status}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            {u.status === 'Active' ? (
                              <Btn size="sm" variant="coral" onClick={() => setUserStatus(u.id, 'Suspended')}>
                                Suspend
                              </Btn>
                            ) : (
                              <Btn size="sm" onClick={() => setUserStatus(u.id, 'Active')}>
                                Activate
                              </Btn>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </section>
          )}

          {tab === 'content' && (
            <section className="flex flex-col gap-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <Eyebrow>Editorial CMS</Eyebrow>
                  <h1 className="mt-1 font-serif text-3xl text-primary">Healthcare Content Management</h1>
                  <p className="text-xs text-muted-foreground">
                    Curate government health schemes, preventive guidance, and regional nutrition templates.
                  </p>
                </div>
                <Btn size="sm" onClick={() => setAddArticleOpen(true)}>
                  <FilePlus2 className="size-4" /> Add Content
                </Btn>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {content.map((item) => (
                  <Card key={item.id} className="flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-secondary px-3 py-1 text-[11px] font-medium text-primary">
                          {item.category}
                        </span>
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                            item.status === 'Published' ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800',
                          )}
                        >
                          {item.status}
                        </span>
                      </div>
                      <h3 className="mt-3 font-serif text-2xl text-primary">{item.title}</h3>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {item.author} · {item.languages} languages · Updated {item.updatedAt}
                      </p>
                      <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">{item.summary}</p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
                      <button
                        type="button"
                        onClick={() => setPreviewArticle(item)}
                        className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        <Eye className="size-3.5" /> Preview
                      </button>
                      <Btn size="sm" variant="outline" onClick={() => toggleContentPublish(item.id)}>
                        {item.status === 'Published' ? 'Move to Draft' : 'Publish Live'}
                      </Btn>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>

      <Modal
        open={Boolean(previewArticle)}
        onClose={() => setPreviewArticle(null)}
        title={previewArticle?.title || 'Content Preview'}
        description={previewArticle ? `${previewArticle.category} · ${previewArticle.status}` : undefined}
      >
        {previewArticle && (
          <div className="flex flex-col gap-4">
            <p className="text-sm leading-relaxed text-muted-foreground">{previewArticle.summary}</p>
            <p className="rounded-2xl bg-secondary/35 p-3 text-xs text-primary">
              <ShieldAlert className="mr-1 inline size-3.5" />
              Localized across {previewArticle.languages} supported Indian languages in Healix.
            </p>
            <div className="flex justify-end">
              <Btn onClick={() => setPreviewArticle(null)}>Done</Btn>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={addArticleOpen}
        onClose={() => setAddArticleOpen(false)}
        title="Add Healthcare Guide"
        description="Publish a new health article or scheme update to the Healix library."
      >
        <form onSubmit={createContent} className="flex flex-col gap-4">
          <Field label="Title" htmlFor="cms-title">
            <input
              id="cms-title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              required
              placeholder="e.g. Monsoon Hydration & Dengue Checklist"
              className={inputClass}
            />
          </Field>

          <Field label="Category" htmlFor="cms-cat">
            <select
              id="cms-cat"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as DemoHealthContentItem['category'])}
              className={inputClass}
            >
              <option value="Preventive Guide">Preventive Guide</option>
              <option value="Govt Scheme">Govt Scheme</option>
              <option value="Regional Diet">Regional Diet</option>
              <option value="Medicine Safety">Medicine Safety</option>
            </select>
          </Field>

          <Field label="Summary" htmlFor="cms-sum">
            <textarea
              id="cms-sum"
              rows={3}
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              placeholder="Concise summary for patients & caregivers..."
              className="w-full rounded-xl border border-input bg-card p-3 text-sm outline-none focus:border-primary"
            />
          </Field>

          <div className="flex justify-end gap-2">
            <Btn variant="outline" onClick={() => setAddArticleOpen(false)}>
              Cancel
            </Btn>
            <Btn type="submit">Publish Item</Btn>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export function AdminPortal() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <AdminPortalInner />
    </Suspense>
  )
}
