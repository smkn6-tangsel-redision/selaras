'use client'

import { useId, useState } from 'react'
import {
  CHARACTER_TRAITS,
  type CharacterTrait,
  type DateString,
} from '@/types'
import {
  formatDateLong,
  formatDateShort,
  type MindfulnessHistoryEntry,
} from '../_lib/mindfulness-storage'

interface MindfulnessHistoryCardProps {
  today: DateString
  selectedDate: DateString
  allEntries: MindfulnessHistoryEntry[]
  filteredEntries: MindfulnessHistoryEntry[]
  searchQuery: string
  traitFilter: CharacterTrait | 'ALL'
  scopeFilter: 'ALL' | 'WITH_INTENTION' | 'COMPLETED_ONLY'
  onSearchQueryChange: (value: string) => void
  onTraitFilterChange: (value: CharacterTrait | 'ALL') => void
  onScopeFilterChange: (
    value: 'ALL' | 'WITH_INTENTION' | 'COMPLETED_ONLY'
  ) => void
  onSelectDate: (date: DateString) => void
  onDeleteDate: (date: DateString) => void
  onLoadSampleData: () => void
}

const TRAIT_LABEL_MAP = new Map<CharacterTrait, string>(
  CHARACTER_TRAITS.map((t) => [t.key, t.label])
)

export function MindfulnessHistoryCard({
  today,
  selectedDate,
  allEntries,
  filteredEntries,
  searchQuery,
  traitFilter,
  scopeFilter,
  onSearchQueryChange,
  onTraitFilterChange,
  onScopeFilterChange,
  onSelectDate,
  onDeleteDate,
  onLoadSampleData,
}: MindfulnessHistoryCardProps) {
  const headingId = useId()
  const searchId = useId()
  const scopeId = useId()

  const [confirmDeleteDate, setConfirmDeleteDate] = useState<DateString | null>(
    null
  )

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    traitFilter !== 'ALL' ||
    scopeFilter !== 'ALL'

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 pb-4 dark:border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-stone-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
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
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
            </span>
            <h2
              id={headingId}
              className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-lg"
            >
              Pencarian Riwayat Mindfulness
            </h2>
          </div>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Telusuri kembali kutipan, niat pagi, atau catatan tindakan nyata dari hari-hari sebelumnya.
          </p>
        </div>

        <span className="inline-flex items-center rounded-full bg-stone-100 px-3 py-1 text-xs font-medium tabular-nums text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          {filteredEntries.length} dari {allEntries.length} hari
        </span>
      </div>

      {/* Kontrol Pencarian & Filter */}
      <div className="mt-4 space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="relative sm:col-span-8">
            <label htmlFor={searchId} className="sr-only">
              Cari riwayat mindfulness
            </label>
            <svg
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              id={searchId}
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Cari kutipan, niat pagi, tindakan nyata, atau tanggal..."
              className="w-full rounded-xl border border-stone-200 bg-stone-50/60 py-2.5 pr-9 pl-10 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-500 dark:focus:bg-zinc-900"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                onClick={() => onSearchQueryChange('')}
                aria-label="Hapus kata kunci pencarian"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md px-1.5 py-0.5 text-xs text-zinc-500 hover:bg-stone-200 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                ×
              </button>
            )}
          </div>

          <div className="sm:col-span-4">
            <label htmlFor={scopeId} className="sr-only">
              Filter jenis catatan
            </label>
            <select
              id={scopeId}
              value={scopeFilter}
              onChange={(e) =>
                onScopeFilterChange(
                  e.target.value as 'ALL' | 'WITH_INTENTION' | 'COMPLETED_ONLY'
                )
              }
              className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-3 py-2.5 text-sm text-zinc-800 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-emerald-500 dark:focus:bg-zinc-900"
            >
              <option value="ALL">Semua Catatan</option>
              <option value="WITH_INTENTION">Ada Morning Intention</option>
              <option value="COMPLETED_ONLY">Ada Karakter Tercentang</option>
            </select>
          </div>
        </div>

        {/* Pill Filter 9 Nilai Karakter */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onTraitFilterChange('ALL')}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              traitFilter === 'ALL'
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                : 'bg-stone-100 text-zinc-600 hover:bg-stone-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
            }`}
          >
            Semua Nilai
          </button>
          {CHARACTER_TRAITS.map((trait) => (
            <button
              key={trait.key}
              type="button"
              onClick={() =>
                onTraitFilterChange(
                  traitFilter === trait.key ? 'ALL' : trait.key
                )
              }
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                traitFilter === trait.key
                  ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950'
                  : 'bg-stone-100 text-zinc-600 hover:bg-stone-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
              }`}
            >
              {trait.shortLabel}
            </button>
          ))}
        </div>
      </div>

      {/* Hasil Riwayat */}
      <div className="mt-5 space-y-3">
        {allEntries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50/70 p-6 text-center dark:border-zinc-700 dark:bg-zinc-950/50">
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Belum ada riwayat mindfulness tersimpan.
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Isi Morning Intention atau checklist nilai karakter di atas, atau muat contoh data 7 hari untuk langsung mencoba fitur streak, salin aksi, dan pencarian riwayat.
            </p>
            <button
              type="button"
              onClick={onLoadSampleData}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Muat Contoh Data 7 Hari
            </button>
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50/70 p-6 text-center dark:border-zinc-700 dark:bg-zinc-950/50">
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Tidak ditemukan catatan yang cocok.
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Coba kata kunci lain atau bersihkan filter aktif.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  onSearchQueryChange('')
                  onTraitFilterChange('ALL')
                  onScopeFilterChange('ALL')
                }}
                className="mt-3 rounded-xl border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Reset Filter Pencarian
              </button>
            )}
          </div>
        ) : (
          filteredEntries.map((entry) => {
            const isSelected = entry.date === selectedDate
            const isTodayEntry = entry.date === today
            const isConfirmingDelete = confirmDeleteDate === entry.date
            const visibleLogs =
              traitFilter === 'ALL'
                ? entry.logs
                : entry.logs.filter((l) => l.trait === traitFilter)

            return (
              <article
                key={entry.date}
                className={`rounded-xl border p-4 transition ${
                  isSelected
                    ? 'border-emerald-300 bg-emerald-50/30 dark:border-emerald-800/70 dark:bg-emerald-950/20'
                    : 'border-stone-200/80 bg-stone-50/40 dark:border-zinc-800 dark:bg-zinc-950/40'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {formatDateLong(entry.date)}
                    </h3>
                    {isTodayEntry && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                        Hari Ini
                      </span>
                    )}
                    {isSelected && (
                      <span className="rounded-full bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-white dark:bg-zinc-100 dark:text-zinc-900">
                        Sedang Dibuka
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium tabular-nums text-zinc-700 ring-1 ring-stone-200 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-700">
                      {entry.completedCount}/9 nilai
                    </span>
                    {!isSelected && (
                      <button
                        type="button"
                        onClick={() => onSelectDate(entry.date)}
                        className="rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200 transition hover:bg-emerald-50 dark:bg-zinc-900 dark:text-emerald-400 dark:ring-emerald-800/70 dark:hover:bg-emerald-950/50"
                      >
                        Buka {formatDateShort(entry.date)}
                      </button>
                    )}

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteDate(entry.date)
                            setConfirmDeleteDate(null)
                          }}
                          className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-700"
                        >
                          Yakin hapus?
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteDate(null)}
                          className="rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs text-zinc-600 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteDate(entry.date)}
                        className="rounded-lg px-2 py-1 text-xs text-zinc-500 transition hover:bg-rose-50 hover:text-rose-700 dark:text-zinc-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                </div>

                {entry.intention && (
                  <div className="mt-3 space-y-2 rounded-lg border border-stone-200/70 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
                    {entry.intention.quoteOrPrinciple && (
                      <blockquote className="border-l-2 border-emerald-500 pl-3 text-xs italic text-zinc-700 dark:text-zinc-300">
                        “{entry.intention.quoteOrPrinciple}”
                      </blockquote>
                    )}
                    {entry.intention.morningNote && (
                      <p className="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                          Niat pagi:{' '}
                        </span>
                        {entry.intention.morningNote}
                      </p>
                    )}
                    {entry.intention.concreteApplication && (
                      <p className="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                          Aplikasi nyata:{' '}
                        </span>
                        {entry.intention.concreteApplication}
                      </p>
                    )}
                  </div>
                )}

                {visibleLogs.length > 0 && (
                  <ul className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {visibleLogs.map((log) => {
                      const label = TRAIT_LABEL_MAP.get(log.trait) ?? log.trait
                      return (
                        <li
                          key={log.id}
                          className="flex items-start gap-2 rounded-lg bg-white/80 px-2.5 py-2 text-xs ring-1 ring-stone-200/70 dark:bg-zinc-900/80 dark:ring-zinc-800"
                        >
                          <span
                            className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                              log.completed
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300'
                                : 'bg-stone-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500'
                            }`}
                            aria-label={log.completed ? 'Tercapai' : 'Belum dicentang'}
                          >
                            {log.completed ? '✓' : '·'}
                          </span>
                          <div className="min-w-0">
                            <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                              {label}
                            </span>
                            {log.actionNote.trim().length > 0 ? (
                              <p className="mt-0.5 text-zinc-600 dark:text-zinc-400">
                                {log.actionNote}
                              </p>
                            ) : (
                              <p className="mt-0.5 italic text-zinc-400 dark:text-zinc-500">
                                Tanpa catatan tindakan
                              </p>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </article>
            )
          })
        )}
      </div>
    </section>
  )
}
