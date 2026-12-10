import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Diet } from '@/components/modules/diet'

export const metadata: Metadata = { title: 'Diet & Lifestyle' }

export default function Page() {
  return (
    <Suspense>
      <Diet />
    </Suspense>
  )
}
