import type { Metadata } from 'next'
import { NotificationCentre } from '@/components/modules/notifications'

export const metadata: Metadata = { title: 'Notification Centre' }

export default function NotificationsPage() {
  return <NotificationCentre />
}
