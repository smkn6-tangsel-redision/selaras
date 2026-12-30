import type { Metadata } from 'next'
import { Suspense } from 'react'
import { SelfGrowthSkeleton } from './_components/SelfGrowthSkeleton'
import { SelfGrowthWorkspace } from './_components/SelfGrowthWorkspace'

export const metadata: Metadata = {
  title: 'Jurnal Pengembangan Diri | Selaras',
  description:
    'Jurnal harian 5-in-1 dengan accordion serta refleksi mingguan dan bulanan.',
}

export default function SelfGrowthPage() {
  return (
    <Suspense fallback={<SelfGrowthSkeleton />}>
      <SelfGrowthWorkspace />
    </Suspense>
  )
}
