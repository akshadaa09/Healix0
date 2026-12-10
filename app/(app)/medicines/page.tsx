import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Medicines } from '@/components/modules/medicines'

export const metadata: Metadata = { title: 'Medicines' }

export default function Page() {
  return (
    <Suspense>
      <Medicines />
    </Suspense>
  )
}
