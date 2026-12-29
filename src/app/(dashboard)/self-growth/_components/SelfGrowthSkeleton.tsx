export function SelfGrowthSkeleton() {
  return (
    <div className="min-h-screen bg-stone-50 dark:bg-zinc-950">
      <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <div className="h-44 animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
        <div className="h-14 animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
        <div className="space-y-3">
          <div className="h-36 animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
          <div className="h-24 animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
          <div className="h-40 animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
        </div>
      </div>
    </div>
  )
}
