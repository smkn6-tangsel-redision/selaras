export function MindfulnessSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-44 animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-96 animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 lg:col-span-5" />
        <div className="h-96 animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 lg:col-span-7" />
      </div>
      <div className="h-64 animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" />
    </div>
  )
}
