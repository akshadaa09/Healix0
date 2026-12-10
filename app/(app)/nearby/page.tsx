import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Nearby } from '@/components/modules/nearby'

export const metadata: Metadata = { title: 'Nearby Care' }

export default function NearbyPage() {
  return (
    <Suspense>
      <Nearby />
    </Suspense>
  )
}
