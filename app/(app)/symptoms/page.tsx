import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Symptoms } from '@/components/modules/symptoms'

export const metadata: Metadata = { title: 'Symptom Awareness' }

export default function SymptomsPage() {
  return (
    <Suspense>
      <Symptoms />
    </Suspense>
  )
}
