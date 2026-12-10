import type { Metadata } from 'next'
import { ProfilePageView } from '@/components/modules/profile'

export const metadata: Metadata = { title: 'Profile' }

export default function ProfilePage() {
  return <ProfilePageView />
}
