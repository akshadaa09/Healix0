import type { Metadata } from 'next'
import { Suspense } from 'react'
import { WellnessLibrary } from '@/components/modules/wellness'

export const metadata: Metadata = { title: 'Wellness & Yoga' }

export default function WellnessPage() {
  return (
    <Suspense>
      <WellnessLibrary />
    </Suspense>
  )
}
