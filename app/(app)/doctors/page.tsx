import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Doctors } from '@/components/modules/doctors'

export const metadata: Metadata = { title: 'Doctors' }

export default function DoctorsPage() {
  return (
    <Suspense>
      <Doctors />
    </Suspense>
  )
}
