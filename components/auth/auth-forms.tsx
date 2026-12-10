'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Eye, EyeOff, Loader2, MailCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { LanguageSwitcher } from '@/components/healix/language-switcher'
import { Logo } from '@/components/healix/logo'
import { Btn, Field, inputClass } from '@/components/healix/ui'
import { ApiError, apiFetch } from '@/lib/api'
import { useApp } from '@/lib/store'

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-5 py-6 md:px-12">
        <div className="flex items-center justify-between gap-2">
          <Logo />
          <div className="flex items-center gap-2">
            <Link
              href="/portals"
              className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-primary transition hover:border-primary/40"
            >
              Portals
            </Link>
            <LanguageSwitcher />
          </div>
        </div>
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 py-12">
          <div className="flex flex-col gap-2">
            <h1 className="text-display text-4xl text-balance text-primary md:text-5xl">{title}</h1>
            <p className="leading-relaxed text-muted-foreground">{subtitle}</p>
          </div>
          {children}
        </main>
      </div>
      <div className="relative hidden p-4 lg:block">
        <div className="relative h-full overflow-hidden rounded-[2.5rem]">
          <Image src="/images/auth.png" alt="A doctor kindly speaking with an elderly patient" fill priority sizes="50vw" className="object-cover" />
          <div className="absolute inset-x-6 bottom-6 rounded-3xl bg-card/90 p-6 backdrop-blur">
            <p className="font-serif text-2xl leading-snug text-primary text-balance">
              “Healix reminded me of my mother’s tablets and found a scheme we didn’t know we qualified for.”
            </p>
            <p className="mt-3 text-sm text-muted-foreground">Rekha, caregiver · Nashik</p>
          </div>
        </div>
      </div>
    </div>
  )
}

function PasswordInput({
  id,
  value,
  onChange,
  invalid,
  autoComplete,
}: {
  id: string
  value: string
  onChange: (v: string) => void
  invalid?: boolean
  autoComplete: string
}) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputClass} pr-11`}
        aria-invalid={invalid}
        autoComplete={autoComplete}
        required
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
        aria-label={show ? 'Hide password' : 'Show password'}
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  )
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function LoginForm() {
  const { t, login, session, data, hydrated } = useApp()
  const router = useRouter()
  const params = useSearchParams()
  const next = params.get('next')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (hydrated && session && data) {
      const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard'
      router.replace(data.onboarded ? safeNext : '/onboarding')
    }
  }, [hydrated, session, data, next, router])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!EMAIL_RE.test(email)) return setError(t('auth.errEmail'))
    if (!password) return setError(t('auth.errPassword'))
    setLoading(true)
    const res = await login(email, password, remember)
    if (!res.ok) {
      setError(res.error)
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Field label={t('auth.email')} htmlFor="email">
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
            autoComplete="email"
            placeholder="you@example.com"
            required
          />
        </Field>
        <Field label={t('auth.password')} htmlFor="password">
          <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="current-password" />
        </Field>
        <div className="flex items-center justify-between text-sm">
          <label className="flex cursor-pointer items-center gap-2 text-foreground">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4 accent-[var(--primary)]" />
            {t('auth.remember')}
          </label>
          <Link href="/forgot-password" className="font-medium text-primary underline-offset-4 hover:underline">
            {t('auth.forgot')}
          </Link>
        </div>
        {error && (
          <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        )}
        <Btn type="submit" size="lg" disabled={loading} className="mt-1 w-full">
          {loading && <Loader2 className="animate-spin" />}
          {t('auth.login')}
        </Btn>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        {t('auth.noAccount')}{' '}
        <Link href="/signup" className="font-medium text-primary underline-offset-4 hover:underline">
          {t('auth.signup')}
        </Link>
      </p>
    </div>
  )
}

export function SignupForm() {
  const { t, signup } = useApp()
  const router = useRouter()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }))

  const strength = [/.{8,}/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(form.password)).length

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (form.name.trim().length < 2) errs.name = t('auth.errName')
    if (!EMAIL_RE.test(form.email)) errs.email = t('auth.errEmail')
    if (form.password.length < 8) errs.password = t('auth.errPasswordLen')
    if (form.confirm !== form.password) errs.confirm = t('auth.errPasswordMatch')
    setErrors(errs)
    if (Object.keys(errs).length) return

    setLoading(true)
    const res = await signup(form.name.trim(), form.email, form.password)
    if (!res.ok) {
      setErrors({ email: res.error })
      setLoading(false)
      return
    }
    router.push('/onboarding')
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Field label={t('auth.fullName')} htmlFor="name" error={errors.name}>
          <input id="name" value={form.name} onChange={(e) => set('name')(e.target.value)} className={inputClass} autoComplete="name" aria-invalid={!!errors.name} required />
        </Field>
        <Field label={t('auth.email')} htmlFor="email" error={errors.email}>
          <input id="email" type="email" value={form.email} onChange={(e) => set('email')(e.target.value)} className={inputClass} autoComplete="email" aria-invalid={!!errors.email} required />
        </Field>
        <Field label={t('auth.password')} htmlFor="password" error={errors.password}>
          <PasswordInput id="password" value={form.password} onChange={set('password')} invalid={!!errors.password} autoComplete="new-password" />
          <div className="flex gap-1.5 pt-1" aria-label={`Password strength ${strength} of 4`}>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={`h-1 flex-1 rounded-full ${i < strength ? (strength > 2 ? 'bg-primary' : 'bg-accent') : 'bg-muted'}`} />
            ))}
          </div>
        </Field>
        <Field label={t('auth.confirmPassword')} htmlFor="confirm" error={errors.confirm}>
          <PasswordInput id="confirm" value={form.confirm} onChange={set('confirm')} invalid={!!errors.confirm} autoComplete="new-password" />
        </Field>
        <Btn type="submit" size="lg" disabled={loading} className="mt-1 w-full">
          {loading && <Loader2 className="animate-spin" />}
          {t('auth.signup')}
        </Btn>
      </form>
      <p className="text-center text-sm text-muted-foreground">
        {t('auth.haveAccount')}{' '}
        <Link href="/login" className="font-medium text-primary underline-offset-4 hover:underline">
          {t('auth.login')}
        </Link>
      </p>
    </div>
  )
}

export function ForgotForm() {
  const { t } = useApp()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null)

  if (sent)
    return (
      <div className="flex flex-col items-start gap-4 rounded-3xl bg-secondary p-6">
        <MailCheck className="size-8 text-primary" aria-hidden="true" />
        <p className="leading-relaxed text-foreground">
          {t('auth.resetSentPrefix')} <strong>{email}</strong>, {t('auth.resetSentSuffix')}
        </p>
        {devResetUrl && (
          <div className="w-full rounded-2xl border border-border bg-card p-3 text-xs">
            <p className="mb-1 font-medium text-primary">Local development reset link (no SMTP configured):</p>
            <Link href={devResetUrl.replace(/^https?:\/\/[^/]+/, '')} className="break-all text-primary underline">
              {devResetUrl}
            </Link>
          </div>
        )}
        <Link href="/login" className="font-medium text-primary underline-offset-4 hover:underline">
          {t('auth.backToLogin')}
        </Link>
      </div>
    )

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!EMAIL_RE.test(email)) return setError(t('auth.errEmail'))
    setLoading(true)
    try {
      const res = await apiFetch<{ ok: boolean; devResetUrl?: string }>('/api/auth/forgot-password', {
        method: 'POST',
        json: { email },
      })
      if (res.devResetUrl) setDevResetUrl(res.devResetUrl)
      setSent(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to request password reset.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <Field label={t('auth.email')} htmlFor="email" error={error}>
        <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} autoComplete="email" aria-invalid={!!error} required />
      </Field>
      <Btn type="submit" size="lg" disabled={loading} className="w-full">
        {loading && <Loader2 className="animate-spin" />}
        {t('auth.sendLink')}
      </Btn>
      <Link href="/login" className="text-center text-sm font-medium text-primary underline-offset-4 hover:underline">
        {t('auth.backToLogin')}
      </Link>
    </form>
  )
}

export function ResetPasswordForm() {
  const { t } = useApp()
  const params = useSearchParams()
  const router = useRouter()
  const token = params.get('token') || ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!token) return setError('Missing reset token. Please use the link from your reset request.')
    if (password.length < 8) return setError(t('auth.errPasswordLen'))
    if (password !== confirm) return setError(t('auth.errPasswordMatch'))

    setLoading(true)
    try {
      await apiFetch('/api/auth/reset-password', { method: 'POST', json: { token, password } })
      toast.success('Password updated', { description: 'You can now log in with your new password.' })
      router.replace('/login')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reset password.')
      setLoading(false)
    }
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <Field label={t('auth.password')} htmlFor="new-password">
        <PasswordInput id="new-password" value={password} onChange={setPassword} autoComplete="new-password" />
      </Field>
      <Field label={t('auth.confirmPassword')} htmlFor="confirm-new-password" error={error}>
        <PasswordInput id="confirm-new-password" value={confirm} onChange={setConfirm} autoComplete="new-password" />
      </Field>
      <Btn type="submit" size="lg" disabled={loading} className="w-full">
        {loading && <Loader2 className="animate-spin" />}
        {t('auth.resetAction')}
      </Btn>
      <Link href="/login" className="text-center text-sm font-medium text-primary underline-offset-4 hover:underline">
        {t('auth.backToLogin')}
      </Link>
    </form>
  )
}
