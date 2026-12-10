import type { Metadata } from 'next'
import { LoginPage } from '@/components/auth/auth-pages'

export const metadata: Metadata = { title: 'Log in' }

export default function Page() {
  return <LoginPage />
}
