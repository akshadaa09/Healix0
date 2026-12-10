import type { Metadata } from 'next'
import { Journey } from '@/components/modules/journey'

export const metadata: Metadata = { title: 'Wellness Journey' }

export default function JourneyPage() {
  return <Journey />
}
