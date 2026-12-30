'use client'

import { useId } from 'react'
import {
  CHARACTER_TRAITS,
  type CharacterTrait,
  type DateString,
} from '@/types'
import {
  TRAIT_GUIDES,
  formatDateShort,
  type DailyTraitDraftMap,
} from '../_lib/mindfulness-storage'

interface CharacterChecklistCardProps {
  selectedDate: DateString
  previousDate: DateString
  draftMap: DailyTraitDraftMap
  streaks: Record<CharacterTrait, number>
  hasPreviousDayActions: boolean
  isLoadingDay: boolean
  isCopying: boolean
  isSavingChecklist: boolean
  onToggleTrait: (trait: CharacterTrait, completed: boolean) => void
  onChangeActionNote: (trait: CharacterTrait, actionNote: string) => void
  onBlurActionNote: (trait: CharacterTrait) => void
  onCopyPreviousActions: () => void
  onSaveChecklist: () => void
}

export function CharacterChecklistCard({
  selectedDate,
  previousDate,
  draftMap,
  streaks,
  hasPreviousDayActions,
  isLoadingDay,
  isCopying,
  isSavingChecklist,
  onToggleTrait,
  onChangeActionNote,
  onBlurActionNote,
  onCopyPreviousActions,
  onSaveChecklist,
}: CharacterChecklistCardProps) {
  const headingId = useId()
  const baseInputId = useId()

  const completedCount = CHARACTER_TRAITS.filter(
    (trait) => draftMap[trait.key].completed
  ).length
  const progressPercent = Math.round((completedCount / CHARACTER_TRAITS.length) * 100)

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-6"
    >
      <div className="flex flex-col gap-4 border-b border-stone-100 pb-4 dark:border-zinc-800 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M9 11l3 3L22 4" />
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
              </svg>
            </span>
            <h2
              id={headingId}
              className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-lg"
            >
              Checklist 9 Nilai Karakter
            </h2>
          </div>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Centang nilai yang dipraktikkan pada{' '}
            <span className="font-medium text-zinc-800 dark:text-zinc-200">
              {formatDateShort(selectedDate)}
            </span>{' '}
            dan tulis tindakan nyatanya.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isCopying || isLoadingDay}
            onClick={onCopyPreviousActions}
            title={`Salin catatan tindakan nyata dari ${formatDateShort(previousDate)}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-medium text-zinc-700 transition hover:border-teal-300 hover:bg-teal-50/70 hover:text-teal-900 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-200 dark:hover:border-teal-700 dark:hover:bg-teal-950/50 dark:hover:text-teal-200"
          >
            <svg
              className="h-3.5 w-3.5 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
              <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
            </svg>
            {isCopying ? 'Menyalin...' : 'Salin Aksi Hari Sebelumnya'}
          </button>
        </div>
      </div>

      {/* Progress Bar Harian */}
      <div className="mt-4 rounded-xl bg-stone-50 p-3.5 dark:bg-zinc-950/70">
        <div className="flex items-center justify-between text-xs font-medium">
          <span className="text-zinc-700 dark:text-zinc-300">
            {isLoadingDay
              ? 'Memuat checklist dari server...'
              : 'Capaian karakter tanggal ini'}
          </span>
          <span className="tabular-nums text-emerald-700 dark:text-emerald-400">
            {completedCount}/{CHARACTER_TRAITS.length} nilai ({progressPercent}%)
          </span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-zinc-800">
          <div
            className="h-full rounded-full bg-emerald-600 transition-all duration-300 dark:bg-emerald-500"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        {!isLoadingDay && !hasPreviousDayActions && (
          <p className="mt-2 text-[11px] text-zinc-500 dark:text-zinc-400">
            Catatan kemarin ({formatDateShort(previousDate)}) masih kosong — tombol salin akan mengisi kolom kosong saat kemarin memiliki tindakan tercatat.
          </p>
        )}
      </div>

      {/* Daftar 9 Nilai Karakter */}
      <div
        className={`mt-4 space-y-3 transition-opacity ${
          isLoadingDay ? 'pointer-events-none opacity-60' : ''
        }`}
      >
        {CHARACTER_TRAITS.map((traitMeta, index) => {
          const entry = draftMap[traitMeta.key]
          const streak = streaks[traitMeta.key]
          const guide = TRAIT_GUIDES[traitMeta.key]
          const checkboxId = `${baseInputId}-check-${traitMeta.key}`
          const noteInputId = `${baseInputId}-note-${traitMeta.key}`

          return (
            <div
              key={traitMeta.key}
              className={`rounded-xl border p-3.5 transition ${
                entry.completed
                  ? 'border-emerald-200/90 bg-emerald-50/35 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                  : 'border-stone-200/80 bg-white hover:border-stone-300 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <label
                  htmlFor={checkboxId}
                  className="flex min-w-0 flex-1 cursor-pointer items-start gap-3"
                >
                  <input
                    id={checkboxId}
                    type="checkbox"
                    checked={entry.completed}
                    onChange={(e) =>
                      onToggleTrait(traitMeta.key, e.target.checked)
                    }
                    className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded-md border-stone-300 text-emerald-600 accent-emerald-600 focus:ring-2 focus:ring-emerald-500/30 dark:border-zinc-600 dark:bg-zinc-800"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium tabular-nums text-zinc-400 dark:text-zinc-500">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span
                        className={`text-sm font-semibold ${
                          entry.completed
                            ? 'text-emerald-950 dark:text-emerald-100'
                            : 'text-zinc-900 dark:text-zinc-100'
                        }`}
                      >
                        {traitMeta.label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                      {guide.prompt}
                    </p>
                  </div>
                </label>

                <span
                  title="Streak aktif berturut-turut hingga tanggal ini"
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium tabular-nums ${
                    streak > 0
                      ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800/60'
                      : 'bg-stone-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
                  }`}
                >
                  <svg
                    className="h-3.5 w-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
                  </svg>
                  {streak} hari
                </span>
              </div>

              <div className="mt-3 pl-8">
                <label htmlFor={noteInputId} className="sr-only">
                  Tindakan nyata untuk {traitMeta.label}
                </label>
                <input
                  id={noteInputId}
                  type="text"
                  maxLength={2000}
                  value={entry.actionNote}
                  onChange={(e) =>
                    onChangeActionNote(traitMeta.key, e.target.value)
                  }
                  onBlur={() => onBlurActionNote(traitMeta.key)}
                  placeholder={guide.placeholder}
                  className="w-full rounded-lg border border-stone-200 bg-white/90 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700/80 dark:bg-zinc-950/80 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-500"
                />
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4 dark:border-zinc-800">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Centang dan tindakan nyata otomatis tersimpan ke server.
        </p>
        <button
          type="button"
          disabled={isSavingChecklist || isLoadingDay}
          onClick={onSaveChecklist}
          className="inline-flex items-center gap-2 rounded-xl border border-emerald-600/20 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-800 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-emerald-500/30 dark:bg-emerald-950/50 dark:text-emerald-200 dark:hover:bg-emerald-900/60"
        >
          {isSavingChecklist ? 'Menyimpan...' : 'Simpan Checklist'}
        </button>
      </div>
    </section>
  )
}
