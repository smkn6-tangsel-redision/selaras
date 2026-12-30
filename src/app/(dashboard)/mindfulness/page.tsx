import type { Metadata } from 'next'
import { Suspense } from 'react'
import { MindfulnessSkeleton } from './_components/MindfulnessSkeleton'
import { MindfulnessWorkspace } from './_components/MindfulnessWorkspace'

export const metadata: Metadata = {
  title: 'Jurnal Karakter & Mindfulness | Selaras',
  description:
    'Catat Morning Intention harian dan pantau checklist 9 nilai karakter beserta streak dan tindakan nyata.',
}

export default function MindfulnessPage() {
  return (
    <Suspense fallback={<MindfulnessSkeleton />}>
      <MindfulnessWorkspace />
    </Suspense>
  )
}
