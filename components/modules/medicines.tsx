'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ArrowLeft, Bell, BellOff, Camera, Check, Clock, Download, FileText, Loader2, MessageCircle, Pencil, Phone, Plus, ShieldAlert, Trash2, Upload, Volume2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ProgressRing } from '@/components/healix/progress-ring'
import { Btn, Card, Field, Modal, PageHeader, Tabs, inputClass } from '@/components/healix/ui'
import { ALARM_SOUNDS, ensureNotificationPermission, playAlarmSound, unlockAlarmAudio, type AlarmSoundId } from '@/lib/alarm'
import { dispatchHealixAlarmTest } from '@/components/healix/alarm-runner'
import { ApiError, apiFetch } from '@/lib/api'
import { shiftDate, type Medicine } from '@/lib/health'
import { getLangMeta } from '@/lib/i18n'
import { dosesFor, formatTime } from '@/lib/medicines'
import { useApp } from '@/lib/store'
import { cn } from '@/lib/utils'

type ScannedCandidate = {
  selected: boolean
  name: string
  strength: string
  dosage: string
  frequency: string
  instructions: string
  time: string
  confidence: 'high' | 'uncertain'
}

const emptyForm = (today: string) => ({
  name: '',
  dosage: '',
  frequency: 'Daily',
  times: ['08:00'],
  instructions: '',
  startDate: today,
  endDate: '',
  refillDate: '',
  remainingDoses: '',
})

export function Medicines() {
  const params = useSearchParams()
  const fromCare = params.get('fromCare') === '1'
  const fromAssistant = params.get('fromAssistant') === '1'
  const careProvider = (params.get('provider') || '').trim()
  const draftName = (params.get('name') || '').trim()
  const draftDosage = (params.get('dosage') || '').trim()
  const draftFrequency = (params.get('frequency') || '').trim()
  const draftTime = (params.get('time') || '').trim()
  const draftInstructions = (params.get('instructions') || '').trim()
  const { t, tr, lang, data, today, setDose, addMedicine, updateMedicine, removeMedicine, uploadDocument, deletePrescription, refreshMe, updateProfile } = useApp()
  const [tab, setTab] = useState<'schedule' | 'history' | 'cabinet'>('schedule')
  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [remindersOn, setRemindersOn] = useState(true)
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>('default')
  const [form, setForm] = useState(() => emptyForm(today))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const scanRef = useRef<HTMLInputElement>(null)
  const notifiedKeys = useRef<Set<string>>(new Set())
  const careInitRef = useRef(false)

  const [interactionCandidate, setInteractionCandidate] = useState('')
  const [interactionBusy, setInteractionBusy] = useState(false)
  const [interactionResult, setInteractionResult] = useState<{
    summary: string
    warnings: Array<{ severity: 'high' | 'moderate' | 'info'; title: string; detail: string }>
  } | null>(null)

  const [seForm, setSeForm] = useState({ medicineName: '', symptom: '', severity: 'Mild' as 'Mild' | 'Moderate' | 'Severe', notes: '' })
  const [seBusy, setSeBusy] = useState(false)
  const [caregiverName, setCaregiverName] = useState('')
  const [caregiverPhone, setCaregiverPhone] = useState('')

  useEffect(() => {
    const rsCareName = data?.profile.reminderSettings?.caregiverName
    const rsCarePhone = data?.profile.reminderSettings?.caregiverPhone
    if (rsCareName) setCaregiverName(rsCareName)
    else if (data?.profile.emergencyContactName) setCaregiverName(data.profile.emergencyContactName)
    try {
      const saved = localStorage.getItem('healix:caregiverPhone')
      if (rsCarePhone) setCaregiverPhone(rsCarePhone)
      else if (saved) setCaregiverPhone(saved)
      else if (data?.profile.emergencyContactPhone) setCaregiverPhone(data.profile.emergencyContactPhone)
    } catch {
      // ignore storage errors
    }
  }, [
    data?.profile.reminderSettings?.caregiverName,
    data?.profile.reminderSettings?.caregiverPhone,
    data?.profile.emergencyContactName,
    data?.profile.emergencyContactPhone,
  ])

  async function runInteractionCheck() {
    setInteractionBusy(true)
    try {
      const res = await apiFetch<{
        summary: string
        warnings: Array<{ severity: 'high' | 'moderate' | 'info'; title: string; detail: string }>
      }>('/api/medicines/interactions', {
        method: 'POST',
        json: { candidateName: interactionCandidate.trim() || undefined, lang },
      })
      setInteractionResult(res)
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : tr('Could not check interactions right now.'))
    } finally {
      setInteractionBusy(false)
    }
  }

  async function logSideEffect(e: React.FormEvent) {
    e.preventDefault()
    if (!seForm.medicineName.trim() || !seForm.symptom.trim()) {
      return toast.error(tr('Select a medicine and describe the side effect.'))
    }
    setSeBusy(true)
    try {
      await apiFetch('/api/medicines/side-effect', {
        method: 'POST',
        json: seForm,
      })
      await refreshMe()
      setSeForm({ medicineName: '', symptom: '', severity: 'Mild', notes: '' })
      toast.success(tr('Side effect saved to your Health History'))
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : tr('Could not save side effect.'))
    } finally {
      setSeBusy(false)
    }
  }

  useEffect(() => {
    if (!data || careInitRef.current) return
    if (!fromCare && !fromAssistant) return
    careInitRef.current = true
    setEditingId(null)
    setForm({
      ...emptyForm(today),
      name: fromAssistant ? draftName : '',
      dosage: fromAssistant ? draftDosage : '',
      frequency:
        fromAssistant && ['Daily', 'Twice daily', 'Weekly', 'As needed'].includes(draftFrequency)
          ? draftFrequency
          : 'Daily',
      times: fromAssistant && /^\d{2}:\d{2}$/.test(draftTime) ? [draftTime] : ['08:00'],
      instructions: fromCare && careProvider ? `Prescribed by ${careProvider}` : fromAssistant ? draftInstructions : '',
    })
    setErrors({})
    setOpen(true)
  }, [data, fromCare, fromAssistant, careProvider, draftName, draftDosage, draftFrequency, draftTime, draftInstructions, today])

  // Scanner state (mandatory verification before saving)
  const [scanning, setScanning] = useState(false)
  const [scanOpen, setScanOpen] = useState(false)
  const [scanCandidates, setScanCandidates] = useState<ScannedCandidate[]>([])
  const [scanWarnings, setScanWarnings] = useState<string[]>([])
  const [savingScan, setSavingScan] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPerm('unsupported')
    } else {
      setNotifPerm(Notification.permission)
    }
  }, [])

  useEffect(() => {
    if (!data || !remindersOn) return
    const checkDue = () => {
      const due = dosesFor(data, today).filter((d) => d.status === 'due')
      for (const d of due) {
        const key = `${d.med.id}|${today}|${d.time}`
        if (notifiedKeys.current.has(key)) continue
        notifiedKeys.current.add(key)
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          new Notification(`Healix Medicine Reminder: ${d.med.name}`, {
            body: `${d.med.dosage} · Scheduled at ${formatTime(d.time)}`,
          })
        }
      }
    }
    checkDue()
    const id = setInterval(checkDue, 60000)
    return () => clearInterval(id)
  }, [data, today, remindersOn])

  if (!data) return null

  const rs = data?.profile.reminderSettings || {}
  const medicineAlarmEnabled = rs.medicineAlarmEnabled ?? remindersOn
  const medicineSound: AlarmSoundId = (rs.medicineSound as AlarmSoundId) || 'medical-beep'
  const speakAlerts = rs.speakAlerts !== false
  const doses = dosesFor(data, today)
  const taken = doses.filter((d) => d.status === 'taken').length
  const historyDays = Array.from({ length: 7 }, (_, i) => shiftDate(today, -i - 1))
  const past = historyDays.flatMap((d) => dosesFor(data, d))
  const missed = past.filter((d) => d.status === 'missed')
  const adherence = past.length ? past.filter((d) => d.status === 'taken').length / past.length : 0

  const refillSoon = data.medicines.filter(
    (m) =>
      (typeof m.remainingDoses === 'number' && m.remainingDoses <= 5) ||
      (m.endDate && m.endDate <= shiftDate(today, 2)) ||
      (m.refillDate && m.refillDate <= shiftDate(today, 3)),
  )

  function openAdd() {
    setEditingId(null)
    setForm(emptyForm(today))
    setErrors({})
    setOpen(true)
  }

  function openEdit(m: Medicine) {
    setEditingId(m.id)
    setForm({
      name: m.name,
      dosage: m.dosage,
      frequency: m.frequency || 'Daily',
      times: m.times.length ? m.times : ['08:00'],
      instructions: m.instructions || '',
      startDate: m.startDate || today,
      endDate: m.endDate || '',
      refillDate: m.refillDate || '',
      remainingDoses: typeof m.remainingDoses === 'number' ? String(m.remainingDoses) : '',
    })
    setErrors({})
    setOpen(true)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (form.name.trim().length < 2) errs.name = 'Enter the medicine name.'
    if (!form.dosage.trim()) errs.dosage = 'Enter the prescribed dose, e.g. 500 mg · 1 tablet.'
    if (form.times.some((x) => !/^\d{2}:\d{2}$/.test(x))) errs.times = 'Set a valid time for each dose.'
    if (form.endDate && form.endDate < form.startDate) errs.endDate = 'End date cannot be before start date.'
    setErrors(errs)
    if (Object.keys(errs).length) return

    setSaving(true)
    const payload = {
      name: form.name.trim(),
      dosage: form.dosage.trim(),
      frequency: form.frequency,
      times: [...new Set(form.times)].sort(),
      instructions: form.instructions.trim(),
      startDate: form.startDate || today,
      endDate: form.endDate || undefined,
      refillDate: form.refillDate || undefined,
      remainingDoses: form.remainingDoses ? Math.max(0, Math.round(Number(form.remainingDoses))) : null,
      remindersEnabled: remindersOn,
    }
    const ok = editingId ? await updateMedicine(editingId, payload) : await addMedicine(payload)
    setSaving(false)
    if (ok) {
      toast.success(editingId ? `${form.name} updated` : `${form.name} added`, {
        description: `Reminders set for ${payload.times.map(formatTime).join(', ')}`,
      })
      setForm(emptyForm(today))
      setEditingId(null)
      setOpen(false)
    }
  }

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (!/\.(pdf|png|jpe?g)$/i.test(f.name)) return toast.error('Please upload a PDF, PNG or JPG')
    if (f.size > 10 * 1024 * 1024) return toast.error('File is larger than 10 MB')
    setUploading(true)
    const saved = await uploadDocument(f, 'prescription')
    setUploading(false)
    if (saved) toast.success('Prescription saved securely')
  }

  async function onScanFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (!/\.(pdf|png|jpe?g)$/i.test(f.name)) return toast.error('Upload a PDF, PNG or JPG of the prescription or medicine strip.')
    if (f.size > 10 * 1024 * 1024) return toast.error('File is larger than 10 MB')

    setScanning(true)
    try {
      const fd = new FormData()
      fd.append('file', f)
      fd.append('lang', lang)
      const res = await apiFetch<{
        candidates: Array<{
          name: string
          strength: string
          dosage: string
          frequency: string
          instructions: string
          confidence: 'high' | 'uncertain'
        }>
        warnings: string[]
      }>('/api/medicines/scan', { method: 'POST', body: fd })

      await refreshMe()
      setScanCandidates(
        (res.candidates || []).map((c) => ({
          ...c,
          selected: true,
          time: '08:00',
        })),
      )
      setScanWarnings(res.warnings || [])
      setScanOpen(true)
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not scan prescription')
    } finally {
      setScanning(false)
    }
  }

  async function confirmScannedMedicines(e: React.FormEvent) {
    e.preventDefault()
    const picked = scanCandidates.filter((c) => c.selected && c.name.trim())
    if (picked.length === 0) return toast.error('Select at least one verified medicine to save.')
    setSavingScan(true)
    let savedCount = 0
    for (const item of picked) {
      const doseText = [item.strength, item.dosage].filter(Boolean).join(' · ') || 'As prescribed'
      const ok = await addMedicine({
        name: item.name.trim(),
        dosage: doseText,
        frequency: item.frequency || 'Daily',
        times: [item.time || '08:00'],
        instructions: item.instructions.trim(),
        startDate: today,
        remindersEnabled: true,
      })
      if (ok) savedCount++
    }
    setSavingScan(false)
    if (savedCount > 0) {
      toast.success(`Saved ${savedCount} verified medicine(s) to your cabinet`)
      setScanOpen(false)
      setScanCandidates([])
    }
  }

  async function enableBrowserNotifications() {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return toast.error('Browser notifications are not supported here.')
    }
    const perm = await Notification.requestPermission()
    setNotifPerm(perm)
    if (perm === 'granted') {
      toast.success('Browser reminders enabled')
      new Notification('Healix Reminders Active', { body: 'You will receive alerts when a medicine dose is due.' })
    } else {
      toast('Browser notification permission was not granted — in-app reminders remain active.')
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow={t('nav.medicines')}
        title={t('med.title')}
        description="Every dose you log earns 5 wellness points. Scan prescriptions or medicine strips and verify every detail before saving."
        action={
          <div className="flex flex-wrap gap-2">
            <input ref={scanRef} type="file" accept=".pdf,.png,.jpg,.jpeg" className="sr-only" onChange={onScanFile} tabIndex={-1} />
            <Btn variant="secondary" disabled={scanning} onClick={() => scanRef.current?.click()}>
              {scanning ? <Loader2 className="animate-spin" /> : <Camera />}
              {scanning ? 'Scanning…' : 'Scan prescription'}
            </Btn>
            <Btn onClick={openAdd}>
              <Plus /> {t('med.addBtn')}
            </Btn>
          </div>
        }
      />

      {fromAssistant && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-primary/25 bg-secondary/40 text-sm">
          <div>
            <p className="font-medium text-primary">Review Medicine Reminder Draft from AI Assistant</p>
            <p className="text-xs text-muted-foreground">
              Verify or complete the medicine name, prescribed strength, dosage, and reminder timings from your label before saving.
            </p>
          </div>
          <Link
            href="/assistant"
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium text-foreground hover:border-primary/40"
          >
            <ArrowLeft className="size-3.5" /> Back to AI Assistant
          </Link>
        </Card>
      )}

      {fromCare && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-primary/25 bg-secondary/40 text-sm">
          <div>
            <p className="font-medium text-primary">
              Manual Prescription Entry{careProvider ? ` · ${careProvider}` : ''}
            </p>
            <p className="text-xs text-muted-foreground">
              Enter the exact medicine name, strength, dosage, and timings printed on your doctor&apos;s prescription.
            </p>
          </div>
          <Link
            href="/nearby"
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium text-foreground hover:border-primary/40"
          >
            <ArrowLeft className="size-3.5" /> Back to Find Care
          </Link>
        </Card>
      )}

      {refillSoon.length > 0 && (() => {
        const restockMsg = [
          `Healix Medicine Restock Alert:`,
          ...refillSoon.map((m) => {
            const stockNote =
              typeof m.remainingDoses === 'number'
                ? m.remainingDoses === 0
                  ? 'OUT OF STOCK (0 left)'
                  : `${m.remainingDoses} doses left`
                : m.endDate
                  ? `Course ends ${m.endDate}`
                  : `Refill due ${m.refillDate}`
            return `- ${m.name} (${m.dosage}) | From ${m.startDate}${m.endDate ? ` To ${m.endDate}` : ''} | ${stockNote}`
          }),
          `Please help restock these medicines soon.`,
        ].join('\n')
        const cleanDigits = caregiverPhone.replace(/\D/g, '').replace(/^0+/, '')
        const waPhone = /^[6-9]\d{9}$/.test(cleanDigits) ? `91${cleanDigits}` : cleanDigits
        const smsHref = `sms:${caregiverPhone.replace(/\s+/g, '')}?body=${encodeURIComponent(restockMsg)}`
        const waHref = waPhone
          ? `https://api.whatsapp.com/send?phone=${waPhone}&text=${encodeURIComponent(restockMsg)}`
          : `https://api.whatsapp.com/send?text=${encodeURIComponent(restockMsg)}`

        return (
          <Card className="flex flex-col gap-3 border-destructive/30 bg-destructive/5 text-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
                <div>
                  <p className="font-semibold text-destructive">
                    {tr('Automatic Medicine Restock & Course Completion Alert')}
                  </p>
                  <p className="mt-0.5 text-xs text-foreground">
                    {tr('Detected from your medicine database — notifications & sound alerts trigger automatically without clicking anything')}:
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-800">
                <Bell className="size-3.5" /> {tr('Auto-Alerts Active')}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {refillSoon.map((m) => {
                const isOut = typeof m.remainingDoses === 'number' && m.remainingDoses === 0
                const isEnded = Boolean(m.endDate) && m.endDate! <= today
                const statusLabel = isOut
                  ? tr('OUT OF STOCK · 0 left')
                  : isEnded
                    ? `${tr('DOSAGE COMPLETED')} · ${m.endDate}`
                    : typeof m.remainingDoses === 'number'
                      ? `${m.remainingDoses} ${tr('doses left')}`
                      : `${tr('Refill by')} ${m.refillDate || m.endDate}`
                return (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center gap-2 rounded-2xl border border-destructive/25 bg-card px-3 py-1.5 text-xs"
                  >
                    <span className="font-semibold text-foreground">{m.name}</span>
                    <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-medium text-destructive">
                      {statusLabel}
                    </span>
                    {typeof m.remainingDoses === 'number' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await updateMedicine(m.id, { remainingDoses: (m.remainingDoses || 0) + 10 })
                          toast.success(`${m.name}: +10 ${tr('doses restocked')}`)
                        }}
                        className="cursor-pointer rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-medium text-primary-foreground hover:opacity-90"
                      >
                        +10 {tr('Restock')}
                      </button>
                    )}
                  </div>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-card p-3">
              <input
                value={caregiverName}
                onChange={(e) => setCaregiverName(e.target.value)}
                placeholder={tr('Caregiver name')}
                className={cn(inputClass, 'h-9 min-w-[150px] flex-1 text-xs')}
              />
              <input
                type="tel"
                value={caregiverPhone}
                onChange={(e) => {
                  const val = e.target.value
                  setCaregiverPhone(val)
                  try {
                    localStorage.setItem('healix:caregiverPhone', val)
                  } catch {
                    // ignore
                  }
                }}
                placeholder={tr('Caregiver mobile number (e.g. +91 98765 43210)')}
                className={cn(inputClass, 'h-9 min-w-[200px] flex-1 text-xs')}
              />
              <Btn
                type="button"
                size="sm"
                variant="outline"
                onClick={async () => {
                  const ok = await updateProfile({
                    reminderSettings: { caregiverName: caregiverName.trim(), caregiverPhone: caregiverPhone.trim() },
                  })
                  if (ok) toast.success(tr('Caregiver restock contact saved'))
                }}
              >
                {tr('Save Caregiver')}
              </Btn>
              <a
                href={smsHref}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-medium text-primary-foreground"
              >
                <MessageCircle className="size-3.5" /> {tr('SMS Caregiver')}
              </a>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-primary/40 bg-secondary px-3.5 text-xs font-medium text-primary"
              >
                <MessageCircle className="size-3.5" /> {tr('WhatsApp Caregiver')}
              </a>
              {caregiverPhone.trim() && (
                <a
                  href={`tel:${caregiverPhone.trim()}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-xs font-medium text-foreground"
                >
                  <Phone className="size-3.5" /> {tr('Call Caregiver')}
                </a>
              )}
            </div>
          </Card>
        )
      })()}

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="flex items-center gap-5">
          <ProgressRing value={doses.length ? taken / doses.length : 0} size={84} stroke={8} label="Today’s doses">
            <span className="font-serif text-xl text-primary">{taken}/{doses.length}</span>
          </ProgressRing>
          <div><p className="text-sm text-muted-foreground">Today</p><p className="font-medium text-foreground">doses taken</p></div>
        </Card>
        <Card className="flex items-center gap-5">
          <ProgressRing value={adherence} size={84} stroke={8} color="var(--chart-3)" label="7-day adherence">
            <span className="font-serif text-xl text-primary">{Math.round(adherence * 100)}%</span>
          </ProgressRing>
          <div><p className="text-sm text-muted-foreground">Last 7 days</p><p className="font-medium text-foreground">logged as taken</p></div>
        </Card>
        <Card className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <p className="font-medium text-foreground">{tr('Medicine alarm & sound')}</p>
            <button
              type="button"
              role="switch"
              aria-checked={medicineAlarmEnabled}
              aria-label="Medicine reminders"
              onClick={async () => {
                unlockAlarmAudio()
                const nextOn = !medicineAlarmEnabled
                setRemindersOn(nextOn)
                const ok = await updateProfile({ reminderSettings: { medicineAlarmEnabled: nextOn } })
                if (!ok) return
                if (nextOn) {
                  await ensureNotificationPermission()
                  playAlarmSound(medicineSound, { repeatCount: 1 })
                  // Clear today's alarm locks so upcoming/grace-window doses ring properly
                  for (const item of doses) {
                    localStorage.removeItem(`healix:alarm:med:${item.med.id}:${today}:${item.time}`)
                  }
                }
                toast.success(nextOn ? tr('Medicine alarms enabled & saved') : tr('Medicine alarms paused'))
              }}
              className={cn('relative h-7 w-12 cursor-pointer rounded-full transition', medicineAlarmEnabled ? 'bg-primary' : 'bg-muted')}
            >
              <span className={cn('absolute top-1 size-5 rounded-full bg-card shadow transition-all', medicineAlarmEnabled ? 'left-6' : 'left-1')} />
            </button>
          </div>
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            {medicineAlarmEnabled ? <Bell className="size-4 text-primary" /> : <BellOff className="size-4" />}
            {medicineAlarmEnabled ? `${missed.length} ${tr('missed this week')}` : tr('Paused — no alarm sounds')}
          </p>
          <div className="flex items-center gap-2">
            <select
              aria-label={tr('Medicine alarm sound')}
              value={medicineSound}
              onChange={(e) => {
                const s = e.target.value as AlarmSoundId
                unlockAlarmAudio()
                void updateProfile({ reminderSettings: { medicineSound: s } })
                playAlarmSound(s, {
                  repeatCount: 1,
                  speak: speakAlerts,
                  voiceText: tr('Medicine reminder: please take your scheduled dose.'),
                  speechLang: getLangMeta(lang).speechLang,
                })
              }}
              className="h-9 min-w-0 flex-1 rounded-xl border border-input bg-card px-2.5 text-xs text-foreground"
            >
              {ALARM_SOUNDS.map((s) => (
                <option key={s.id} value={s.id}>
                  {tr(s.label)}
                </option>
              ))}
            </select>
            <Btn
              type="button"
              size="sm"
              variant="outline"
              onClick={async () => {
                unlockAlarmAudio()
                await ensureNotificationPermission()
                dispatchHealixAlarmTest({
                  kind: 'medicine',
                  title: tr('Time to take medicine'),
                  body: tr('Medicine reminder: please take your scheduled dose.'),
                  sound: medicineSound,
                  speak: speakAlerts,
                  speechLang: getLangMeta(lang).speechLang,
                })
              }}
            >
              <Volume2 className="size-3.5" /> {tr('Test')}
            </Btn>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-muted-foreground">
              <input
                type="checkbox"
                checked={speakAlerts}
                onChange={(e) => void updateProfile({ reminderSettings: { speakAlerts: e.target.checked } })}
                className="size-3.5 accent-[var(--primary)]"
              />
              <span>{tr('Speak medicine name aloud')}</span>
            </label>
            {notifPerm === 'default' && (
              <Btn variant="secondary" size="sm" onClick={enableBrowserNotifications}>
                {tr('Enable browser alerts')}
              </Btn>
            )}
          </div>
        </Card>
      </div>

      <Tabs
        tabs={[
          { id: 'schedule', label: t('med.tabSchedule') },
          { id: 'history', label: t('med.tabHistory') },
          { id: 'cabinet', label: t('med.tabCabinet') },
        ]}
        value={tab}
        onChange={setTab}
        className="self-start"
      />

      {tab === 'schedule' && (
        <div className="flex flex-col gap-4">
          {doses.length === 0 ? (
            <Card>
              <p className="py-4 text-sm text-muted-foreground">{t('dash.noMeds')}</p>
            </Card>
          ) : (
            <>
              <Card className="p-0 md:p-0">
                <div className="flex items-center justify-between border-b border-border px-5 py-3 md:px-6">
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                    {t('med.upcomingDue')} ({doses.filter((d) => d.status === 'upcoming' || d.status === 'due' || d.status === 'snoozed').length})
                  </p>
                  <span className="text-xs text-muted-foreground">{today}</span>
                </div>
                {doses.filter((d) => d.status === 'upcoming' || d.status === 'due' || d.status === 'snoozed').length === 0 ? (
                  <p className="px-5 py-5 text-sm text-muted-foreground md:px-6">
                    No remaining upcoming reminders for today.
                  </p>
                ) : (
                  <ol className="relative flex flex-col">
                    {doses
                      .filter((d) => d.status === 'upcoming' || d.status === 'due' || d.status === 'snoozed')
                      .map((d) => (
                        <li key={`${d.med.id}-${d.time}`} className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-4 last:border-0 md:px-6">
                          <span className="w-20 shrink-0 font-serif text-xl text-primary">{formatTime(d.time)}</span>
                          <div className="flex min-w-0 flex-1 flex-col">
                            <span className="font-medium text-foreground">
                              {d.med.name} <span className="text-sm font-normal text-muted-foreground">· {d.med.dosage}</span>
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {tr('Course')}: {tr('From')} {d.med.startDate} {d.med.endDate ? `→ ${tr('To')} ${d.med.endDate}` : `(${tr('Ongoing')})`}
                              {d.med.instructions ? ` · ${d.med.instructions}` : ''}
                            </span>
                          </div>
                          <span
                            className={cn(
                              'rounded-full px-2.5 py-0.5 text-xs font-medium',
                              {
                                taken: 'bg-secondary text-primary',
                                missed: 'bg-destructive/10 text-destructive',
                                snoozed: 'bg-muted text-foreground',
                                due: 'bg-accent/30 text-accent-foreground',
                                upcoming: 'bg-muted text-muted-foreground',
                              }[d.status],
                            )}
                          >
                            {{ taken: 'Taken', missed: 'Missed', snoozed: 'Snoozed 30m', due: 'Overdue', upcoming: 'Upcoming' }[d.status]}
                          </span>
                          <div className="flex gap-1.5">
                            <Btn
                              size="sm"
                              variant="outline"
                              onClick={async () => {
                                await setDose(d.med.id, d.time, 'taken')
                                toast.success(`${d.med.name} · +5 pts`)
                              }}
                              aria-label={`Mark ${d.med.name} taken`}
                            >
                              <Check />
                            </Btn>
                            <Btn
                              size="sm"
                              variant={d.status === 'snoozed' ? 'secondary' : 'outline'}
                              aria-pressed={d.status === 'snoozed'}
                              onClick={async () => {
                                await setDose(d.med.id, d.time, d.status === 'snoozed' ? null : 'snoozed')
                                if (d.status !== 'snoozed') toast(`${d.med.name} snoozed 30 min`)
                              }}
                              aria-label={`Snooze ${d.med.name}`}
                              title="Snooze 30 minutes"
                            >
                              <Clock />
                            </Btn>
                            <Btn
                              size="sm"
                              variant="outline"
                              onClick={() => setDose(d.med.id, d.time, 'missed')}
                              aria-label={`Mark ${d.med.name} missed`}
                            >
                              <X />
                            </Btn>
                          </div>
                        </li>
                      ))}
                  </ol>
                )}
              </Card>

              <Card className="p-0 md:p-0">
                <div className="flex items-center justify-between border-b border-border px-5 py-3 md:px-6">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {t('med.completedToday')} ({doses.filter((d) => d.status === 'taken' || d.status === 'missed').length})
                  </p>
                </div>
                {doses.filter((d) => d.status === 'taken' || d.status === 'missed').length === 0 ? (
                  <p className="px-5 py-5 text-sm text-muted-foreground md:px-6">No doses logged as taken or missed yet today.</p>
                ) : (
                  <ol className="relative flex flex-col">
                    {doses
                      .filter((d) => d.status === 'taken' || d.status === 'missed')
                      .map((d) => (
                        <li key={`${d.med.id}-${d.time}-done`} className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-4 last:border-0 md:px-6">
                          <span className="w-20 shrink-0 font-serif text-xl text-primary">{formatTime(d.time)}</span>
                          <div className="flex min-w-0 flex-1 flex-col">
                            <span className="font-medium text-foreground">
                              {d.med.name} <span className="text-sm font-normal text-muted-foreground">· {d.med.dosage}</span>
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {tr('Course')}: {tr('From')} {d.med.startDate} {d.med.endDate ? `→ ${tr('To')} ${d.med.endDate}` : `(${tr('Ongoing')})`}
                              {d.med.instructions ? ` · ${d.med.instructions}` : ''}
                            </span>
                          </div>
                          <span
                            className={cn(
                              'rounded-full px-2.5 py-0.5 text-xs font-medium',
                              d.status === 'taken' ? 'bg-secondary text-primary' : 'bg-destructive/10 text-destructive',
                            )}
                          >
                            {d.status === 'taken' ? 'Taken' : 'Missed'}
                          </span>
                          <Btn size="sm" variant="ghost" onClick={() => setDose(d.med.id, d.time, null)}>
                            Undo
                          </Btn>
                        </li>
                      ))}
                  </ol>
                )}
              </Card>
            </>
          )}
        </div>
      )}

      {tab === 'history' && (
        <Card className="flex flex-col gap-5 overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <caption className="sr-only">Medicine history for the last 7 days</caption>
            <thead>
              <tr className="text-left text-muted-foreground">
                <th scope="col" className="pb-3 font-medium">Medicine</th>
                {historyDays.slice().reverse().map((d) => {
                  const [y, m, dd] = d.split('-').map(Number)
                  return <th key={d} scope="col" className="pb-3 text-center font-medium">{new Date(y, m - 1, dd).toLocaleDateString('en-IN', { weekday: 'short' })}</th>
                })}
              </tr>
            </thead>
            <tbody>
              {data.medicines.flatMap((med) =>
                med.times.map((time) => (
                  <tr key={`${med.id}-${time}`} className="border-t border-border">
                    <th scope="row" className="py-3 text-left font-normal">
                      <span className="font-medium text-foreground">{med.name}</span> <span className="text-muted-foreground">{formatTime(time)}</span>
                    </th>
                    {historyDays.slice().reverse().map((d) => {
                      const st = med.startDate > d ? null : (data.doseLogs[`${med.id}|${d}|${time}`] ?? 'missed')
                      return (
                        <td key={d} className="py-3 text-center">
                          {st === null ? <span className="text-muted-foreground">–</span> : (
                            <button type="button" onClick={() => setDose(med.id, time, st === 'taken' ? 'missed' : 'taken', d)} className={cn('mx-auto flex size-8 cursor-pointer items-center justify-center rounded-full', st === 'taken' ? 'bg-primary text-primary-foreground' : 'bg-destructive/10 text-destructive')} aria-label={`${med.name} ${d}: ${st}. Toggle`}>
                              {st === 'taken' ? <Check className="size-3.5" /> : <X className="size-3.5" />}
                            </button>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                )),
              )}
            </tbody>
          </table>
          {missed.length > 0 && (
            <p className="rounded-2xl bg-accent/15 p-4 text-sm leading-relaxed text-foreground">
              {missed.length} dose{missed.length > 1 ? 's were' : ' was'} not logged this week. Tap a cell to correct it. If you often miss a particular time, ask your doctor whether it can move.
            </p>
          )}
        </Card>
      )}

      {tab === 'cabinet' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="flex flex-col gap-4">
            <h2 className="font-serif text-2xl text-primary">Your medicines</h2>
            {data.medicines.length === 0 && <p className="text-sm text-muted-foreground">No medicines added yet.</p>}
            <ul className="flex flex-col divide-y divide-border">
              {data.medicines.map((m) => (
                <li key={m.id} className="flex items-start gap-3 py-3">
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="font-medium text-foreground">{m.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {m.dosage} · {m.frequency || 'Daily'} · {m.times.map(formatTime).join(', ')}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {tr('Course')}: {tr('From')} {m.startDate}{m.endDate ? ` → ${tr('To')} ${m.endDate}` : ` (${tr('Ongoing')})`}
                      {typeof m.remainingDoses === 'number' && (
                        <span
                          className={cn(
                            'ml-2 inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold',
                            m.remainingDoses <= 5
                              ? 'bg-destructive/15 text-destructive'
                              : 'bg-secondary text-primary',
                          )}
                        >
                          {m.remainingDoses === 0
                            ? tr('Out of stock')
                            : m.remainingDoses <= 5
                              ? tr('Low stock')
                              : tr('In stock')}{' '}
                          · {m.remainingDoses} {tr('left')}
                        </span>
                      )}
                      {m.refillDate ? ` · Refill ${m.refillDate}` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {typeof m.remainingDoses === 'number' && (
                      <Btn
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          await updateMedicine(m.id, { remainingDoses: (m.remainingDoses || 0) + 10 })
                          toast.success(`${m.name}: +10 doses restocked`)
                        }}
                      >
                        +10
                      </Btn>
                    )}
                    <button type="button" onClick={() => openEdit(m)} className="flex size-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-primary" aria-label={`Edit ${m.name}`}>
                      <Pencil className="size-4" />
                    </button>
                    <button type="button" onClick={async () => { await removeMedicine(m.id); toast(`${m.name} removed`) }} className="flex size-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-destructive" aria-label={`Remove ${m.name}`}>
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex flex-col gap-2 rounded-2xl border border-border bg-secondary/35 p-3.5 text-xs">
              <p className="font-semibold text-primary">{tr('Caregiver Restock Contact Setup')}</p>
              <p className="text-muted-foreground">
                {tr('Save a caregiver’s name & phone here so you and your caregiver receive restock reminders when any medicine finishes or runs low.')}
              </p>
              <div className="flex flex-wrap gap-2">
                <input
                  value={caregiverName}
                  onChange={(e) => setCaregiverName(e.target.value)}
                  placeholder={tr('Caregiver name')}
                  className={cn(inputClass, 'h-9 min-w-[140px] flex-1 text-xs')}
                />
                <input
                  type="tel"
                  value={caregiverPhone}
                  onChange={(e) => setCaregiverPhone(e.target.value)}
                  placeholder={tr('Caregiver mobile number')}
                  className={cn(inputClass, 'h-9 min-w-[160px] flex-1 text-xs')}
                />
                <Btn
                  type="button"
                  size="sm"
                  onClick={async () => {
                    const ok = await updateProfile({
                      reminderSettings: { caregiverName: caregiverName.trim(), caregiverPhone: caregiverPhone.trim() },
                    })
                    if (ok) toast.success(tr('Caregiver contact saved for restock alerts'))
                  }}
                >
                  {tr('Save')}
                </Btn>
              </div>
            </div>
          </Card>
          <Card className="flex flex-col gap-4">
            <h2 className="font-serif text-2xl text-primary">Prescriptions & reports</h2>
            <input ref={fileRef} type="file" accept=".pdf,.png,.jpg,.jpeg" className="sr-only" onChange={onUpload} tabIndex={-1} aria-label="Upload prescription" />
            <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()} className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-border p-8 text-center transition hover:border-primary/40 hover:bg-secondary/30 disabled:opacity-50">
              <Upload className="size-6 text-primary" />
              <span className="text-sm font-medium text-foreground">{uploading ? 'Uploading…' : 'Upload a prescription'}</span>
              <span className="text-xs text-muted-foreground">PDF, PNG or JPG · up to 10 MB · private storage</span>
            </button>
            <ul className="flex flex-col gap-2">
              {data.prescriptions.map((p) => (
                <li key={p.id} className="flex items-center gap-2 rounded-xl bg-secondary/40 px-3 py-2.5 text-sm">
                  <FileText className="size-4 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1 truncate text-foreground">{p.name}</span>
                  <span className="text-xs text-muted-foreground">{p.date}</span>
                  <a
                    href={`/api/medicines/prescriptions/${p.id}/download`}
                    className="flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-card hover:text-primary"
                    aria-label={`Download ${p.name}`}
                  >
                    <Download className="size-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={async () => { await deletePrescription(p.id); toast('Document removed') }}
                    className="flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-card hover:text-destructive"
                    aria-label={`Delete ${p.name}`}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl text-primary">{tr('Interaction & Duplicate Check')}</h2>
                <p className="text-xs text-muted-foreground">
                  {tr('Checks active medicines for drug interactions, duplicate active ingredients, and allergy conflicts.')}
                </p>
              </div>
              <ShieldAlert className="size-5 shrink-0 text-primary" />
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                value={interactionCandidate}
                onChange={(e) => setInteractionCandidate(e.target.value)}
                placeholder={tr('Optional: new medicine to check (e.g. Ibuprofen)')}
                className={cn(inputClass, 'min-w-[200px] flex-1')}
              />
              <Btn type="button" size="sm" disabled={interactionBusy} onClick={runInteractionCheck}>
                {interactionBusy && <Loader2 className="size-3.5 animate-spin" />}
                {tr('Check interactions')}
              </Btn>
            </div>
            {interactionResult && (
              <div className="flex flex-col gap-2.5 rounded-2xl bg-secondary/40 p-4 text-xs">
                <p className="font-medium text-foreground">{interactionResult.summary}</p>
                {interactionResult.warnings.map((w, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      'rounded-xl border px-3 py-2',
                      w.severity === 'high'
                        ? 'border-destructive/40 bg-destructive/10 text-destructive'
                        : w.severity === 'moderate'
                          ? 'border-amber-500/40 bg-amber-500/10 text-foreground'
                          : 'border-border bg-card text-foreground',
                    )}
                  >
                    <p className="font-semibold">{w.title}</p>
                    <p className="mt-0.5 text-muted-foreground">{w.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="flex flex-col gap-4">
            <div>
              <h2 className="font-serif text-2xl text-primary">{tr('Side-Effect Journal')}</h2>
              <p className="text-xs text-muted-foreground">
                {tr('Log any side effects — entries automatically appear in your Profile Health History.')}
              </p>
            </div>
            <form onSubmit={logSideEffect} className="flex flex-col gap-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  list="med-names-list"
                  value={seForm.medicineName}
                  onChange={(e) => setSeForm((f) => ({ ...f, medicineName: e.target.value }))}
                  placeholder={tr('Medicine name')}
                  className={inputClass}
                />
                <datalist id="med-names-list">
                  {data.medicines.map((m) => (
                    <option key={m.id} value={m.name} />
                  ))}
                </datalist>
                <select
                  value={seForm.severity}
                  onChange={(e) => setSeForm((f) => ({ ...f, severity: e.target.value as 'Mild' | 'Moderate' | 'Severe' }))}
                  className={inputClass}
                >
                  {(['Mild', 'Moderate', 'Severe'] as const).map((sev) => (
                    <option key={sev} value={sev}>{tr(sev)}</option>
                  ))}
                </select>
              </div>
              <input
                value={seForm.symptom}
                onChange={(e) => setSeForm((f) => ({ ...f, symptom: e.target.value }))}
                placeholder={tr('Side effect experienced (e.g. Nausea, dizziness, rash)')}
                className={inputClass}
              />
              <Btn type="submit" size="sm" disabled={seBusy} className="self-start">
                {seBusy && <Loader2 className="size-3.5 animate-spin" />}
                {tr('Log side effect')}
              </Btn>
            </form>
            {(() => {
              const entries = (data.healthReadings || []).filter((r) => r.label?.startsWith('Side Effect'))
              if (entries.length === 0) return null
              return (
                <ul className="flex flex-col gap-1.5 border-t border-border pt-3 text-xs">
                  {entries.slice(0, 5).map((e) => (
                    <li key={e.id} className="flex items-center justify-between gap-2 rounded-xl bg-secondary/40 px-3 py-2">
                      <span className="font-medium text-foreground">{e.label}: {e.value}</span>
                      <span className="text-muted-foreground">{new Date(e.measuredAt).toLocaleDateString('en-IN')}</span>
                    </li>
                  ))}
                </ul>
              )
            })()}
          </Card>
        </div>
      )}

      {/* Add / Edit Medicine Modal */}
      <Modal open={open} onClose={() => setOpen(false)} title={editingId ? tr('Edit medicine') : t('med.addBtn')} description={tr('Copy the details from your prescription or medicine strip.')}>
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Field label={t('med.nameLabel')} htmlFor="med-name" error={errors.name}>
            <input id="med-name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className={inputClass} placeholder="e.g. Metformin" autoFocus />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('med.dosageLabel')} htmlFor="med-dose" error={errors.dosage}>
              <input id="med-dose" value={form.dosage} onChange={(e) => setForm((f) => ({ ...f, dosage: e.target.value }))} className={inputClass} placeholder="500 mg · 1 tablet" />
            </Field>
            <Field label={t('med.frequencyLabel')} htmlFor="med-freq">
              <select id="med-freq" value={form.frequency} onChange={(e) => setForm((f) => ({ ...f, frequency: e.target.value }))} className={inputClass}>
                {['Daily', 'Twice daily', 'Before meals', 'After meals', 'Weekly', 'As needed'].map((fr) => (
                  <option key={fr} value={fr}>
                    {tr(fr)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">{tr('Meal timing')}:</span>
            {(['Before meals', 'After meals', 'With meals'] as const).map((mt) => {
              const active = form.instructions.toLowerCase().includes(mt.toLowerCase())
              return (
                <button
                  key={mt}
                  type="button"
                  onClick={() =>
                    setForm((f) => {
                      const cleaned = f.instructions
                        .replace(/\b(Before meals|After meals|With meals)\b\s*·?\s*/gi, '')
                        .trim()
                      return {
                        ...f,
                        instructions: active ? cleaned : cleaned ? `${mt} · ${cleaned}` : mt,
                      }
                    })
                  }
                  className={cn(
                    'rounded-full border px-3 py-1 text-xs font-medium transition',
                    active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:border-primary/40',
                  )}
                >
                  {tr(mt)}
                </button>
              )
            })}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={tr('Dosage From (Start date)')} htmlFor="med-start">
              <input id="med-start" type="date" value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} className={inputClass} />
            </Field>
            <Field label={tr('Dosage To (End date)')} htmlFor="med-end" optional={t('onb.optional')} error={errors.endDate}>
              <input id="med-end" type="date" value={form.endDate} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} className={inputClass} />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={tr('Refill reminder date')} htmlFor="med-refill" optional={t('onb.optional')}>
              <input id="med-refill" type="date" value={form.refillDate} onChange={(e) => setForm((f) => ({ ...f, refillDate: e.target.value }))} className={inputClass} />
            </Field>
            <Field label={tr('Doses remaining')} htmlFor="med-rem" optional={t('onb.optional')}>
              <input id="med-rem" type="number" min={0} max={500} value={form.remainingDoses} onChange={(e) => setForm((f) => ({ ...f, remainingDoses: e.target.value }))} placeholder="e.g. 30" className={inputClass} />
            </Field>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium text-foreground">{t('med.timesLabel')}</legend>
            {form.times.map((time, i) => (
              <div key={i} className="flex items-center gap-2">
                <input type="time" value={time} aria-label={`Dose ${i + 1} time`} onChange={(e) => setForm((f) => ({ ...f, times: f.times.map((x, j) => (j === i ? e.target.value : x)) }))} className={inputClass} />
                {form.times.length > 1 && (
                  <Btn variant="ghost" size="sm" onClick={() => setForm((f) => ({ ...f, times: f.times.filter((_, j) => j !== i) }))} aria-label={`Remove dose ${i + 1}`}><X /></Btn>
                )}
              </div>
            ))}
            {errors.times && <p className="text-sm text-destructive">{errors.times}</p>}
            {form.times.length < 4 && (
              <Btn variant="outline" size="sm" className="self-start" onClick={() => setForm((f) => ({ ...f, times: [...f.times, '20:00'] }))}><Plus /> {tr('Add another time')}</Btn>
            )}
          </fieldset>
          <Field label={tr('Instructions')} htmlFor="med-ins" optional={t('onb.optional')}>
            <input id="med-ins" value={form.instructions} onChange={(e) => setForm((f) => ({ ...f, instructions: e.target.value }))} className={inputClass} placeholder={tr('After food')} />
          </Field>
          <div className="flex justify-end gap-2">
            <Btn variant="ghost" onClick={() => setOpen(false)}>{t('common.cancel')}</Btn>
            <Btn type="submit" disabled={saving}>{saving ? tr('Saving…') : t('common.save')}</Btn>
          </div>
        </form>
      </Modal>

      {/* Mandatory Verification Modal for Scanned Prescriptions / Strips */}
      <Modal
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        title="Verify extracted medicines"
        description="Carefully review every name, strength, and dosage against your physical prescription before saving."
        wide
      >
        <form onSubmit={confirmScannedMedicines} className="flex flex-col gap-4">
          {scanWarnings.length > 0 && (
            <div className="rounded-2xl border border-accent bg-accent/15 p-3 text-xs text-accent-foreground">
              <p className="font-semibold">Please check carefully:</p>
              <ul className="mt-1 list-disc pl-4">
                {scanWarnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {scanCandidates.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No medicines could be clearly read from this file. Please add them manually from your prescription.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {scanCandidates.map((c, idx) => (
                <div key={idx} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-foreground">
                      <input
                        type="checkbox"
                        checked={c.selected}
                        onChange={(e) =>
                          setScanCandidates((list) =>
                            list.map((x, i) => (i === idx ? { ...x, selected: e.target.checked } : x)),
                          )
                        }
                        className="size-4 accent-[var(--primary)]"
                      />
                      Include in cabinet
                    </label>
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                        c.confidence === 'high' ? 'bg-secondary text-primary' : 'bg-accent/30 text-accent-foreground',
                      )}
                    >
                      {c.confidence === 'high' ? 'Readable' : 'Uncertain — please verify'}
                    </span>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      value={c.name}
                      onChange={(e) =>
                        setScanCandidates((list) =>
                          list.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)),
                        )
                      }
                      placeholder="Medicine name"
                      className={inputClass}
                    />
                    <input
                      value={c.strength}
                      onChange={(e) =>
                        setScanCandidates((list) =>
                          list.map((x, i) => (i === idx ? { ...x, strength: e.target.value } : x)),
                        )
                      }
                      placeholder="Strength (e.g. 500 mg)"
                      className={inputClass}
                    />
                    <input
                      value={c.dosage}
                      onChange={(e) =>
                        setScanCandidates((list) =>
                          list.map((x, i) => (i === idx ? { ...x, dosage: e.target.value } : x)),
                        )
                      }
                      placeholder="Dosage (e.g. 1 tablet)"
                      className={inputClass}
                    />
                    <input
                      type="time"
                      value={c.time}
                      onChange={(e) =>
                        setScanCandidates((list) =>
                          list.map((x, i) => (i === idx ? { ...x, time: e.target.value } : x)),
                        )
                      }
                      className={inputClass}
                    />
                  </div>
                  <input
                    value={c.instructions}
                    onChange={(e) =>
                      setScanCandidates((list) =>
                        list.map((x, i) => (i === idx ? { ...x, instructions: e.target.value } : x)),
                      )
                    }
                    placeholder="Instructions (e.g. After food)"
                    className={inputClass}
                  />
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Btn variant="ghost" onClick={() => setScanOpen(false)}>
              {t('common.cancel')}
            </Btn>
            {scanCandidates.length > 0 && (
              <Btn type="submit" disabled={savingScan}>
                {savingScan ? 'Saving…' : 'Confirm & save to cabinet'}
              </Btn>
            )}
          </div>
        </form>
      </Modal>
    </div>
  )
}
