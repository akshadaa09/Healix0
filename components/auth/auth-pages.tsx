'use client'

import { Suspense } from 'react'
import { useApp } from '@/lib/store'
import { AuthShell, ForgotForm, LoginForm, ResetPasswordForm, SignupForm } from './auth-forms'

export function LoginPage() {
  const { t } = useApp()
  return (
    <AuthShell title={t('auth.welcomeBack')} subtitle={t('auth.loginSub')}>
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthShell>
  )
}

export function SignupPage() {
  const { t } = useApp()
  return (
    <AuthShell title={t('auth.createAccount')} subtitle={t('auth.signupSub')}>
      <SignupForm />
    </AuthShell>
  )
}

export function ForgotPage() {
  const { t } = useApp()
  return (
    <AuthShell title={t('auth.resetTitle')} subtitle={t('auth.resetSub')}>
      <ForgotForm />
    </AuthShell>
  )
}

export function ResetPage() {
  const { t } = useApp()
  return (
    <AuthShell title={t('auth.newPassTitle')} subtitle={t('auth.newPassSub')}>
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  )
}
