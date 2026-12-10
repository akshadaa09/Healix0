import type { Metadata } from 'next'
import { ResetPage } from '@/components/auth/auth-pages'

export const metadata: Metadata = { title: 'Set new password' }

export default function ResetPasswordPage() {
  return <ResetPage />
}
