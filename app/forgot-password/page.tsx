import type { Metadata } from 'next'
import { ForgotPage } from '@/components/auth/auth-pages'

export const metadata: Metadata = { title: 'Reset password' }

export default function Page() {
  return <ForgotPage />
}
