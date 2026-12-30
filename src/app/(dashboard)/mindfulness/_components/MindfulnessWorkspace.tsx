'use client'

import {
  startTransition,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  CHARACTER_TRAITS,
  type CharacterTrait,
  type DateString,
} from '@/types'
import { addDays, getTodayDateString } from '@/lib/dates'
import {
  buildHistoryEntries,
  buildSampleMindfulnessStore,
  computeTraitStreaks,
  copyPreviousDayActions,
  createEmptyStore,
  deleteDayFromStore,
  filterHistoryEntries,
  formatDateLong,
  formatDateShort,
  getDailyDraftMapForDate,
  getIntentionByDate,
  isValidDateString,
  readMindfulnessStore,
  saveDailyDraftMapInStore,
  upsertMorningIntentionInStore,
  upsertTraitLogInStore,
  writeMindfulnessStore,
  type MindfulnessLocalStore,
} from '../_lib/mindfulness-storage'
import { CharacterChecklistCard } from './CharacterChecklistCard'
import { MindfulnessHistoryCard } from './MindfulnessHistoryCard'
import { MindfulnessSkeleton } from './MindfulnessSkeleton'
import { MorningIntentionCard } from './MorningIntentionCard'

interface FeedbackNotice {
  tone: 'success' | 'info'
  text: string
}

export function MindfulnessWorkspace() {
  const dateInputId = useId()
  const topAnchorRef = useRef<HTMLDivElement>(null)
  const notePersistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const latestStoreRef = useRef<MindfulnessLocalStore>(createEmptyStore())

  const [isReady, setIsReady] = useState(false)
  const [today, setToday] = useState<DateString>('')
  const [selectedDate, setSelectedDate] = useState<DateString>('')
  const [store, setStore] = useState<MindfulnessLocalStore>(createEmptyStore)
  const [formRevision, setFormRevision] = useState(0)

  const [searchQuery, setSearchQuery] = useState('')
  const [traitFilter, setTraitFilter] = useState<CharacterTrait | 'ALL'>('ALL')
  const [scopeFilter, setScopeFilter] = useState<
    'ALL' | 'WITH_INTENTION' | 'COMPLETED_ONLY'
  >('ALL')
  const [notice, setNotice] = useState<FeedbackNotice | null>(null)
  const [confirmClearAll, setConfirmClearAll] = useState(false)
  const [confirmLoadSample, setConfirmLoadSample] = useState(false)

  useEffect(() => {
    const todayStr = getTodayDateString()
    const loadedStore = readMindfulnessStore()
    latestStoreRef.current = loadedStore

    startTransition(() => {
      setToday(todayStr)
      setSelectedDate((prev) => (prev && isValidDateString(prev) ? prev : todayStr))
      setStore(loadedStore)
      setFormRevision((rev) => rev + 1)
      setIsReady(true)
    })

    return () => {
      if (notePersistTimerRef.current) {
        clearTimeout(notePersistTimerRef.current)
        notePersistTimerRef.current = null
        writeMindfulnessStore(latestStoreRef.current)
      }
    }
  }, [])

  function flushPendingWrite(nextStore?: MindfulnessLocalStore): boolean {
    if (notePersistTimerRef.current) {
      clearTimeout(notePersistTimerRef.current)
      notePersistTimerRef.current = null
    }
    const targetStore = nextStore ?? latestStoreRef.current
    latestStoreRef.current = targetStore
    return writeMindfulnessStore(targetStore)
  }

  function scheduleWrite(nextStore: MindfulnessLocalStore) {
    latestStoreRef.current = nextStore
    if (notePersistTimerRef.current) {
      clearTimeout(notePersistTimerRef.current)
    }
    notePersistTimerRef.current = setTimeout(() => {
      const ok = writeMindfulnessStore(latestStoreRef.current)
      notePersistTimerRef.current = null
      if (!ok) {
        setNotice({
          tone: 'info',
          text: 'Gagal menyimpan otomatis ke browser (penyimpanan penuh atau dibatasi).',
        })
      }
    }, 250)
  }

  const activeDate = selectedDate || today
  const previousDate = useMemo(
    () => (activeDate ? addDays(activeDate, -1) : ''),
    [activeDate]
  )

  const savedIntention = useMemo(
    () => (activeDate ? getIntentionByDate(store, activeDate) : null),
    [store, activeDate]
  )

  const draftMap = useMemo(
    () => getDailyDraftMapForDate(store, activeDate),
    [store, activeDate]
  )

  const streaks = useMemo(
    () => computeTraitStreaks(store.characterHabitLogs, today),
    [store.characterHabitLogs, today]
  )

  const hasPreviousDayActions = useMemo(() => {
    if (!previousDate) return false
    return store.characterHabitLogs.some(
      (log) => log.date === previousDate && log.actionNote.trim().length > 0
    )
  }, [store.characterHabitLogs, previousDate])

  const allHistoryEntries = useMemo(() => buildHistoryEntries(store), [store])

  const filteredHistoryEntries = useMemo(
    () =>
      filterHistoryEntries(
        allHistoryEntries,
        searchQuery,
        traitFilter,
        scopeFilter
      ),
    [allHistoryEntries, searchQuery, traitFilter, scopeFilter]
  )

  const highestStreak = useMemo(
    () => Math.max(0, ...CHARACTER_TRAITS.map((t) => streaks[t.key])),
    [streaks]
  )

  const completedOnSelectedDate = useMemo(
    () => CHARACTER_TRAITS.filter((t) => draftMap[t.key].completed).length,
    [draftMap]
  )

  function handleChangeDate(nextDate: DateString) {
    if (!isValidDateString(nextDate)) return
    flushPendingWrite()
    setSelectedDate(nextDate)
    setConfirmClearAll(false)
    setConfirmLoadSample(false)
    setNotice(null)
  }

  function handleSelectDateFromHistory(date: DateString) {
    handleChangeDate(date)
    topAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function handleSaveIntention(input: {
    quoteOrPrinciple: string
    morningNote: string
    concreteApplication: string
  }) {
    if (!activeDate) return
    const nowIso = new Date().toISOString()
    const nextStore = upsertMorningIntentionInStore(
      latestStoreRef.current,
      { date: activeDate, ...input },
      nowIso
    )
    setStore(nextStore)
    const saved = flushPendingWrite(nextStore)
    setNotice(
      saved
        ? {
            tone: 'success',
            text: `Morning Intention untuk ${formatDateShort(activeDate)} berhasil disimpan.`,
          }
        : {
            tone: 'info',
            text: 'Gagal menyimpan ke browser (penyimpanan penuh atau dibatasi). Perubahan hanya ada di sesi ini.',
          }
    )
  }

  function handleToggleTrait(trait: CharacterTrait, completed: boolean) {
    if (!activeDate) return
    const nowIso = new Date().toISOString()
    const currentNote =
      getDailyDraftMapForDate(latestStoreRef.current, activeDate)[trait].actionNote
    const nextStore = upsertTraitLogInStore(
      latestStoreRef.current,
      {
        date: activeDate,
        trait,
        completed,
        actionNote: currentNote,
      },
      nowIso
    )
    setStore(nextStore)
    const saved = flushPendingWrite(nextStore)
    if (!saved) {
      setNotice({
        tone: 'info',
        text: 'Gagal menyimpan perubahan ke browser (penyimpanan penuh atau dibatasi).',
      })
    }
  }

  function handleChangeActionNote(trait: CharacterTrait, actionNote: string) {
    if (!activeDate) return
    const nowIso = new Date().toISOString()
    const currentCompleted =
      getDailyDraftMapForDate(latestStoreRef.current, activeDate)[trait].completed
    const nextStore = upsertTraitLogInStore(
      latestStoreRef.current,
      {
        date: activeDate,
        trait,
        completed: currentCompleted,
        actionNote,
      },
      nowIso
    )
    setStore(nextStore)
    scheduleWrite(nextStore)
  }

  function handleCopyPreviousActions() {
    if (!activeDate) return
    const latestDraftMap = getDailyDraftMapForDate(
      latestStoreRef.current,
      activeDate
    )
    const result = copyPreviousDayActions(
      latestStoreRef.current,
      activeDate,
      latestDraftMap
    )

    if (result.availablePreviousCount === 0) {
      setNotice({
        tone: 'info',
        text: `Belum ada catatan tindakan nyata pada hari sebelumnya (${formatDateShort(result.previousDate)}).`,
      })
      return
    }

    if (result.copiedCount === 0) {
      setNotice({
        tone: 'info',
        text: `Semua kolom tindakan nyata yang tersedia dari ${formatDateShort(result.previousDate)} sudah terisi pada tanggal ini.`,
      })
      return
    }

    const nowIso = new Date().toISOString()
    const nextStore = saveDailyDraftMapInStore(
      latestStoreRef.current,
      activeDate,
      result.nextDraftMap,
      nowIso
    )
    setStore(nextStore)
    const saved = flushPendingWrite(nextStore)

    const preservedInfo =
      result.preservedCount > 0
        ? ` (${result.preservedCount} kolom yang sudah diisi tetap dipertahankan)`
        : ''

    setNotice(
      saved
        ? {
            tone: 'success',
            text: `Berhasil menyalin ${result.copiedCount} aksi dari ${formatDateShort(result.previousDate)}${preservedInfo}.`,
          }
        : {
            tone: 'info',
            text: 'Aksi disalin sementara, tetapi gagal disimpan ke browser (penyimpanan penuh atau dibatasi).',
          }
    )
  }

  function handleSaveChecklist() {
    if (!activeDate) return
    const nowIso = new Date().toISOString()
    const latestDraftMap = getDailyDraftMapForDate(
      latestStoreRef.current,
      activeDate
    )
    const nextStore = saveDailyDraftMapInStore(
      latestStoreRef.current,
      activeDate,
      latestDraftMap,
      nowIso
    )
    setStore(nextStore)
    const saved = flushPendingWrite(nextStore)
    setNotice(
      saved
        ? {
            tone: 'success',
            text: `Checklist 9 Nilai Karakter untuk ${formatDateShort(activeDate)} tersimpan.`,
          }
        : {
            tone: 'info',
            text: 'Gagal menyimpan checklist ke browser (penyimpanan penuh atau dibatasi).',
          }
    )
  }

  function handleDeleteDay(date: DateString) {
    const nextStore = deleteDayFromStore(latestStoreRef.current, date)
    setStore(nextStore)
    const saved = flushPendingWrite(nextStore)
    setFormRevision((rev) => rev + 1)
    setNotice({
      tone: 'info',
      text: saved
        ? `Catatan mindfulness tanggal ${formatDateShort(date)} telah dihapus.`
        : 'Catatan dihapus dari tampilan, tetapi gagal memperbarui penyimpanan browser.',
    })
  }

  function handleLoadSampleData() {
    const todayStr = today || getTodayDateString()
    const nowIso = new Date().toISOString()
    const sampleStore = buildSampleMindfulnessStore(todayStr, nowIso)
    setStore(sampleStore)
    const saved = flushPendingWrite(sampleStore)
    setSelectedDate(todayStr)
    setConfirmLoadSample(false)
    setConfirmClearAll(false)
    setFormRevision((rev) => rev + 1)
    setNotice(
      saved
        ? {
            tone: 'success',
            text: 'Contoh data 7 hari berhasil dimuat. Coba klik "Salin Aksi Hari Sebelumnya" atau cari di riwayat.',
          }
        : {
            tone: 'info',
            text: 'Contoh data dimuat sementara, tetapi gagal disimpan ke browser (penyimpanan penuh atau dibatasi).',
          }
    )
  }

  function handleClearAllData() {
    const empty = createEmptyStore()
    setStore(empty)
    const saved = flushPendingWrite(empty)
    setFormRevision((rev) => rev + 1)
    setConfirmClearAll(false)
    setConfirmLoadSample(false)
    setNotice({
      tone: 'info',
      text: saved
        ? 'Seluruh data lokal mindfulness berhasil dikosongkan.'
        : 'Data dikosongkan di tampilan, tetapi gagal memperbarui penyimpanan browser.',
    })
  }

  if (!isReady || !activeDate) {
    return <MindfulnessSkeleton />
  }

  const isViewingToday = activeDate === today

  return (
    <div ref={topAnchorRef} className="space-y-6">
        {/* Header & Navigasi Tanggal */}
        <header className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/60">
                  Modul Karakter & Mindfulness
                </span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  Mode Penyimpanan Lokal
                </span>
              </div>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-3xl">
                Jurnal Karakter & Mindfulness
              </h1>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                Mulai hari dengan niat yang jernih dan latih 9 nilai karakter melalui tindakan nyata setiap hari.
              </p>
            </div>

            {/* Pemilih Tanggal */}
            <div className="flex flex-col gap-2 sm:items-end">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleChangeDate(addDays(activeDate, -1))}
                  aria-label="Tanggal sebelumnya"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-zinc-700 transition hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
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
                    <path d="m15 18-6-6 6-6" />
                  </svg>
                </button>

                <label htmlFor={dateInputId} className="sr-only">
                  Pilih tanggal jurnal mindfulness
                </label>
                <input
                  id={dateInputId}
                  type="date"
                  value={activeDate}
                  onChange={(e) => {
                    if (e.target.value) handleChangeDate(e.target.value)
                  }}
                  className="h-10 rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm font-medium text-zinc-800 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:bg-zinc-900"
                />

                <button
                  type="button"
                  onClick={() => handleChangeDate(addDays(activeDate, 1))}
                  aria-label="Tanggal berikutnya"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-zinc-700 transition hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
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
                    <path d="m9 18 6-6-6-6" />
                  </svg>
                </button>

                {!isViewingToday && (
                  <button
                    type="button"
                    onClick={() => handleChangeDate(today)}
                    className="h-10 rounded-xl bg-emerald-600 px-3.5 text-xs font-medium text-white transition hover:bg-emerald-700"
                  >
                    Hari Ini
                  </button>
                )}
              </div>

              <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                {formatDateLong(activeDate)}
                {isViewingToday ? ' • Hari Ini' : ''}
              </p>
            </div>
          </div>

          {/* Ringkasan Metrik Singkat */}
          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-stone-100 pt-4 dark:border-zinc-800 sm:grid-cols-4">
            <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 dark:bg-zinc-950/60">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Karakter Tanggal Ini
              </p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                {completedOnSelectedDate}/9
              </p>
            </div>
            <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 dark:bg-zinc-950/60">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Streak Terpanjang
              </p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                {highestStreak} hari
              </p>
            </div>
            <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 dark:bg-zinc-950/60">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Morning Intention
              </p>
              <p className="mt-0.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {savedIntention ? 'Sudah Terisi' : 'Belum Diisi'}
              </p>
            </div>
            <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 dark:bg-zinc-950/60">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Total Hari Tercatat
              </p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                {allHistoryEntries.length} hari
              </p>
            </div>
          </div>
        </header>

        {/* Banner Notifikasi */}
        {notice && (
          <div
            role="status"
            aria-live="polite"
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
              notice.tone === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200'
                : 'border-stone-200 bg-white text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200'
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Tutup notifikasi"
              className="rounded-md px-2 py-0.5 text-xs opacity-70 hover:opacity-100"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Workspace Utama: Morning Intention + Checklist 9 Nilai Karakter */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <MorningIntentionCard
              key={`intention-${activeDate}-${formRevision}`}
              selectedDate={activeDate}
              isToday={isViewingToday}
              savedIntention={savedIntention}
              onSave={handleSaveIntention}
            />
          </div>

          <div className="lg:col-span-7">
            <CharacterChecklistCard
              selectedDate={activeDate}
              previousDate={previousDate}
              draftMap={draftMap}
              streaks={streaks}
              hasPreviousDayActions={hasPreviousDayActions}
              onToggleTrait={handleToggleTrait}
              onChangeActionNote={handleChangeActionNote}
              onBlurActionNote={() => flushPendingWrite()}
              onCopyPreviousActions={handleCopyPreviousActions}
              onSaveChecklist={handleSaveChecklist}
            />
          </div>
        </div>

        {/* Pencarian Riwayat */}
        <MindfulnessHistoryCard
          today={today}
          selectedDate={activeDate}
          allEntries={allHistoryEntries}
          filteredEntries={filteredHistoryEntries}
          searchQuery={searchQuery}
          traitFilter={traitFilter}
          scopeFilter={scopeFilter}
          onSearchQueryChange={setSearchQuery}
          onTraitFilterChange={setTraitFilter}
          onScopeFilterChange={setScopeFilter}
          onSelectDate={handleSelectDateFromHistory}
          onDeleteDate={handleDeleteDay}
          onLoadSampleData={handleLoadSampleData}
        />

        {/* Utilitas Data Lokal */}
        <footer className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white/80 px-5 py-3.5 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-400">
          <p>
            Struktur data mengikuti kontrak{' '}
            <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              MorningIntention
            </code>{' '}
            &{' '}
            <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              CharacterHabitLog
            </code>{' '}
            di <code className="font-mono">src/types/index.ts</code>.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {allHistoryEntries.length > 0 && (
              <>
                {confirmLoadSample ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleLoadSampleData}
                      className="rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-amber-700"
                    >
                      Timpa dengan Contoh?
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmLoadSample(false)}
                      className="rounded-lg border border-stone-200 px-2 py-1 text-xs text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmClearAll(false)
                      setConfirmLoadSample(true)
                    }}
                    className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                  >
                    Muat Contoh 7 Hari
                  </button>
                )}
                {confirmClearAll ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleClearAllData}
                      className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-700"
                    >
                      Konfirmasi Kosongkan
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(false)}
                      className="rounded-lg border border-stone-200 px-2 py-1 text-xs text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmLoadSample(false)
                      setConfirmClearAll(true)
                    }}
                    className="rounded-lg px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    Kosongkan Data Lokal
                  </button>
                )}
              </>
            )}
          </div>
        </footer>
    </div>
  )
}
