import type { Metadata } from 'next'
import { Schemes } from '@/components/modules/schemes'

export const metadata: Metadata = { title: 'Gov. Schemes' }

export default function SchemesPage() {
  return <Schemes />
}
