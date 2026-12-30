'use client'

import { startTransition, useEffect, useMemo, useRef, useState } from 'react'
import type {
  DateString,
  PeriodKey,
  ReflectionPeriodType,
} from '@/types'
import { getISOWeekKey, getMonthKey, getTodayDateString } from '@/lib/dates'
import {
  buildSampleSelfGrowthStore,
  countFilledDailySections,
  createEmptyDailyDraft,
  createEmptyPeriodicDraft,
  createEmptyStore,
  deleteDailyLogFromStore,
  deletePeriodicReflectionFromStore,
  formatDateShort,
  getDailyLogByDate,
  getPeriodicReflection,
  hasDailyContent,
  hasPeriodicContent,
  isValidDateString,
  isValidMonthKey,
  isValidWeekKey,
  readSelfGrowthStore,
  upsertDailyLogInStore,
  upsertPeriodicReflectionInStore,
  writeSelfGrowthStore,
  type DailyDraftInput,
  type PeriodicDraftInput,
  type SelfGrowthLocalStore,
} from '../_lib/self-growth-storage'
import { DailyFiveInOneSection } from './DailyFiveInOneSection'
import { PeriodicReflectionSection } from './PeriodicReflectionSection'
import { SelfGrowthSkeleton } from './SelfGrowthSkeleton'

type SelfGrowthTab = 'daily' | 'weekly' | 'monthly'

interface FeedbackNotice {
  tone: 'success' | 'info'
  text: string
}

export function SelfGrowthWorkspace() {
  const topAnchorRef = useRef<HTMLDivElement>(null)
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const latestStoreRef = useRef<SelfGrowthLocalStore>(createEmptyStore())

  const [isReady, setIsReady] = useState(false)
  const [activeTab, setActiveTab] = useState<SelfGrowthTab>('daily')

  const [today, setToday] = useState<DateString>('')
  const [currentWeekKey, setCurrentWeekKey] = useState<PeriodKey>('')
  const [currentMonthKey, setCurrentMonthKey] = useState<PeriodKey>('')

  const [selectedDate, setSelectedDate] = useState<DateString>('')
  const [selectedWeekKey, setSelectedWeekKey] = useState<PeriodKey>('')
  const [selectedMonthKey, setSelectedMonthKey] = useState<PeriodKey>('')

  const [store, setStore] = useState<SelfGrowthLocalStore>(createEmptyStore)
  const [notice, setNotice] = useState<FeedbackNotice | null>(null)
  const [confirmClearAll, setConfirmClearAll] = useState(false)
  const [confirmLoadSample, setConfirmLoadSample] = useState(false)

  useEffect(() => {
    const todayStr = getTodayDateString()
    const weekKey = getISOWeekKey(todayStr)
    const monthKey = getMonthKey(todayStr)
    const loadedStore = readSelfGrowthStore()
    latestStoreRef.current = loadedStore

    startTransition(() => {
      setToday(todayStr)
      setCurrentWeekKey(weekKey)
      setCurrentMonthKey(monthKey)
      setSelectedDate((prev) =>
        prev && isValidDateString(prev) ? prev : todayStr
      )
      setSelectedWeekKey((prev) =>
        prev && isValidWeekKey(prev) ? prev : weekKey
      )
      setSelectedMonthKey((prev) =>
        prev && isValidMonthKey(prev) ? prev : monthKey
      )
      setStore(loadedStore)
      setIsReady(true)
    })

    return () => {
      if (persistTimerRef.current) {
        clearTimeout(persistTimerRef.current)
        persistTimerRef.current = null
        writeSelfGrowthStore(latestStoreRef.current)
      }
    }
  }, [])

  function flushPendingWrite(nextStore?: SelfGrowthLocalStore): boolean {
    if (persistTimerRef.current) {
      clearTimeout(persistTimerRef.current)
      persistTimerRef.current = null
    }
    const targetStore = nextStore ?? latestStoreRef.current
    latestStoreRef.current = targetStore
    return writeSelfGrowthStore(targetStore)
  }

  function scheduleWrite(nextStore: SelfGrowthLocalStore) {
    latestStoreRef.current = nextStore
    if (persistTimerRef.current) {
      clearTimeout(persistTimerRef.current)
    }
    persistTimerRef.current = setTimeout(() => {
      const ok = writeSelfGrowthStore(latestStoreRef.current)
      persistTimerRef.current = null
      if (!ok) {
        setNotice({
          tone: 'info',
          text: 'Gagal menyimpan otomatis ke browser (penyimpanan penuh atau dibatasi).',
        })
      }
    }, 250)
  }

  const activeDate = selectedDate || today
  const activeWeekKey = selectedWeekKey || currentWeekKey
  const activeMonthKey = selectedMonthKey || currentMonthKey

  const savedDailyLog = useMemo(
    () => (activeDate ? getDailyLogByDate(store, activeDate) : null),
    [store, activeDate]
  )

  const savedWeeklyReflection = useMemo(
    () =>
      activeWeekKey
        ? getPeriodicReflection(store, 'WEEKLY', activeWeekKey)
        : null,
    [store, activeWeekKey]
  )

  const savedMonthlyReflection = useMemo(
    () =>
      activeMonthKey
        ? getPeriodicReflection(store, 'MONTHLY', activeMonthKey)
        : null,
    [store, activeMonthKey]
  )

  const weeklyReflections = useMemo(
    () =>
      store.periodicReflections
        .filter((r) => r.periodType === 'WEEKLY')
        .sort((a, b) => b.periodKey.localeCompare(a.periodKey)),
    [store.periodicReflections]
  )

  const monthlyReflections = useMemo(
    () =>
      store.periodicReflections
        .filter((r) => r.periodType === 'MONTHLY')
        .sort((a, b) => b.periodKey.localeCompare(a.periodKey)),
    [store.periodicReflections]
  )

  const activeLogSectionsCount = useMemo(
    () => (savedDailyLog ? countFilledDailySections(savedDailyLog) : 0),
    [savedDailyLog]
  )

  function handleSwitchTab(nextTab: SelfGrowthTab) {
    flushPendingWrite()
    setActiveTab(nextTab)
    setConfirmClearAll(false)
    setConfirmLoadSample(false)
    setNotice(null)
  }

  function handleChangeDate(nextDate: DateString) {
    if (!isValidDateString(nextDate)) return
    flushPendingWrite()
    setSelectedDate(nextDate)
    setConfirmClearAll(false)
    setConfirmLoadSample(false)
    setNotice(null)
    topAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function handleUpdateDailyDraft(
    date: DateString,
    updater: (prev: DailyDraftInput) => DailyDraftInput,
    immediate: boolean
  ) {
    const existing = getDailyLogByDate(latestStoreRef.current, date)
    const prevDraft: DailyDraftInput = existing
      ? {
          morningPages: existing.morningPages,
          futureSelfVisualization: existing.futureSelfVisualization,
          focusItems: existing.focusItems,
          emotionReflection: existing.emotionReflection,
          gratitudeClosing: existing.gratitudeClosing,
        }
      : createEmptyDailyDraft(date)
    const nextInput = updater(prevDraft)
    const nowIso = new Date().toISOString()
    const nextStore = upsertDailyLogInStore(
      latestStoreRef.current,
      date,
      nextInput,
      nowIso
    )
    setStore(nextStore)
    if (immediate) {
      const saved = flushPendingWrite(nextStore)
      if (!saved) {
        setNotice({
          tone: 'info',
          text: 'Gagal menyimpan perubahan ke browser (penyimpanan penuh atau dibatasi).',
        })
      }
    } else {
      scheduleWrite(nextStore)
    }
  }

  function handleExplicitSaveDaily(date: DateString, input: DailyDraftInput) {
    if (!hasDailyContent(input)) {
      const hadExisting = Boolean(getDailyLogByDate(latestStoreRef.current, date))
      if (hadExisting) {
        const nextStore = deleteDailyLogFromStore(latestStoreRef.current, date)
        setStore(nextStore)
        const saved = flushPendingWrite(nextStore)
        setNotice({
          tone: 'info',
          text: saved
            ? `Catatan 5-in-1 tanggal ${formatDateShort(date)} dikosongkan.`
            : 'Catatan dikosongkan di tampilan, tetapi gagal memperbarui penyimpanan browser.',
        })
      } else {
        setNotice({
          tone: 'info',
          text: 'Isi minimal satu bagian refleksi 5-in-1 terlebih dahulu sebelum menyimpan.',
        })
      }
      return
    }

    const nowIso = new Date().toISOString()
    const nextStore = upsertDailyLogInStore(
      latestStoreRef.current,
      date,
      input,
      nowIso
    )
    setStore(nextStore)
    const saved = flushPendingWrite(nextStore)
    setNotice(
      saved
        ? {
            tone: 'success',
            text: `Jurnal 5-in-1 untuk ${formatDateShort(date)} berhasil disimpan.`,
          }
        : {
            tone: 'info',
            text: 'Gagal menyimpan ke browser (penyimpanan penuh atau dibatasi). Perubahan hanya ada di sesi ini.',
          }
    )
  }

  function handleDeleteDailyDate(date: DateString) {
    const nextStore = deleteDailyLogFromStore(latestStoreRef.current, date)
    setStore(nextStore)
    const saved = flushPendingWrite(nextStore)
    setNotice({
      tone: 'info',
      text: saved
        ? `Jurnal 5-in-1 tanggal ${formatDateShort(date)} telah dihapus.`
        : 'Jurnal dihapus dari tampilan, tetapi gagal memperbarui penyimpanan browser.',
    })
  }

  function handleChangePeriodKey(
    periodType: ReflectionPeriodType,
    nextKey: PeriodKey
  ) {
    flushPendingWrite()
    if (periodType === 'WEEKLY') {
      setSelectedWeekKey(nextKey)
    } else {
      setSelectedMonthKey(nextKey)
    }
    setConfirmClearAll(false)
    setConfirmLoadSample(false)
    setNotice(null)
    topAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function handleUpdatePeriodicDraft(
    periodType: ReflectionPeriodType,
    periodKey: PeriodKey,
    updater: (prev: PeriodicDraftInput) => PeriodicDraftInput,
    immediate: boolean
  ) {
    const existing = getPeriodicReflection(
      latestStoreRef.current,
      periodType,
      periodKey
    )
    const prevDraft: PeriodicDraftInput = existing
      ? {
          growthSummary: existing.growthSummary,
          emotionalLessons: existing.emotionalLessons,
          skillProgress: existing.skillProgress,
          nextPeriodTarget: existing.nextPeriodTarget,
        }
      : createEmptyPeriodicDraft()
    const nextInput = updater(prevDraft)
    const nowIso = new Date().toISOString()
    const nextStore = upsertPeriodicReflectionInStore(
      latestStoreRef.current,
      periodType,
      periodKey,
      nextInput,
      nowIso
    )
    setStore(nextStore)
    if (immediate) {
      const saved = flushPendingWrite(nextStore)
      if (!saved) {
        setNotice({
          tone: 'info',
          text: 'Gagal menyimpan perubahan ke browser (penyimpanan penuh atau dibatasi).',
        })
      }
    } else {
      scheduleWrite(nextStore)
    }
  }

  function handleExplicitSavePeriodic(
    periodType: ReflectionPeriodType,
    periodKey: PeriodKey,
    input: PeriodicDraftInput
  ) {
    const label =
      periodType === 'WEEKLY' ? 'Refleksi Mingguan' : 'Refleksi Bulanan'

    if (!hasPeriodicContent(input)) {
      const hadExisting = Boolean(
        getPeriodicReflection(latestStoreRef.current, periodType, periodKey)
      )
      if (hadExisting) {
        const nextStore = deletePeriodicReflectionFromStore(
          latestStoreRef.current,
          periodType,
          periodKey
        )
        setStore(nextStore)
        const saved = flushPendingWrite(nextStore)
        setNotice({
          tone: 'info',
          text: saved
            ? `${label} (${periodKey}) dikosongkan.`
            : `${label} dikosongkan di tampilan, tetapi gagal memperbarui penyimpanan browser.`,
        })
      } else {
        setNotice({
          tone: 'info',
          text: `Isi minimal satu kolom ${label.toLowerCase()} sebelum menyimpan.`,
        })
      }
      return
    }

    const nowIso = new Date().toISOString()
    const nextStore = upsertPeriodicReflectionInStore(
      latestStoreRef.current,
      periodType,
      periodKey,
      input,
      nowIso
    )
    setStore(nextStore)
    const saved = flushPendingWrite(nextStore)
    setNotice(
      saved
        ? {
            tone: 'success',
            text: `${label} untuk periode ${periodKey} berhasil disimpan.`,
          }
        : {
            tone: 'info',
            text: 'Gagal menyimpan ke browser (penyimpanan penuh atau dibatasi). Perubahan hanya ada di sesi ini.',
          }
    )
  }

  function handleDeletePeriodic(
    periodType: ReflectionPeriodType,
    periodKey: PeriodKey
  ) {
    const nextStore = deletePeriodicReflectionFromStore(
      latestStoreRef.current,
      periodType,
      periodKey
    )
    setStore(nextStore)
    const saved = flushPendingWrite(nextStore)
    setNotice({
      tone: 'info',
      text: saved
        ? `Arsip ${
            periodType === 'WEEKLY' ? 'refleksi mingguan' : 'refleksi bulanan'
          } (${periodKey}) telah dihapus.`
        : 'Arsip dihapus dari tampilan, tetapi gagal memperbarui penyimpanan browser.',
    })
  }

  function handleLoadSampleData() {
    const todayStr = today || getTodayDateString()
    const nowIso = new Date().toISOString()
    const sampleStore = buildSampleSelfGrowthStore(todayStr, nowIso)
    setStore(sampleStore)
    const saved = flushPendingWrite(sampleStore)
    setSelectedDate(todayStr)
    setSelectedWeekKey(getISOWeekKey(todayStr))
    setSelectedMonthKey(getMonthKey(todayStr))
    setConfirmClearAll(false)
    setConfirmLoadSample(false)
    setNotice(
      saved
        ? {
            tone: 'success',
            text: 'Contoh data 7 hari 5-in-1 beserta refleksi mingguan & bulanan berhasil dimuat.',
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
    setConfirmClearAll(false)
    setConfirmLoadSample(false)
    setNotice({
      tone: 'info',
      text: saved
        ? 'Seluruh data lokal pengembangan diri berhasil dikosongkan.'
        : 'Data dikosongkan di tampilan, tetapi gagal memperbarui penyimpanan browser.',
    })
  }

  if (!isReady || !activeDate || !activeWeekKey || !activeMonthKey) {
    return <SelfGrowthSkeleton />
  }

  const totalEntriesCount =
    store.dailyLogs.length + store.periodicReflections.length

  return (
    <div ref={topAnchorRef} className="space-y-6">
        {/* Header Modul */}
        <header className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/60">
                  Modul Pengembangan Diri
                </span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  Mode Penyimpanan Lokal
                </span>
              </div>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-3xl">
                Jurnal Pengembangan Diri
              </h1>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                Ruang tenang untuk refleksi harian 5-in-1 serta evaluasi pertumbuhan mingguan dan bulanan.
              </p>
            </div>
          </div>

          {/* Ringkasan Singkat */}
          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-stone-100 pt-4 dark:border-zinc-800 sm:grid-cols-4">
            <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 dark:bg-zinc-950/60">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                5-in-1 Tanggal Ini
              </p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                {activeLogSectionsCount}/5
              </p>
            </div>
            <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 dark:bg-zinc-950/60">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Total Jurnal Harian
              </p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                {store.dailyLogs.length} hari
              </p>
            </div>
            <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 dark:bg-zinc-950/60">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Refleksi Mingguan
              </p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                {weeklyReflections.length} minggu
              </p>
            </div>
            <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 dark:bg-zinc-950/60">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Refleksi Bulanan
              </p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                {monthlyReflections.length} bulan
              </p>
            </div>
          </div>
        </header>

        {/* Tab Navigasi Utama */}
        <nav
          aria-label="Navigasi bagian pengembangan diri"
          className="rounded-2xl border border-stone-200/90 bg-white p-1.5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div
            role="tablist"
            className="grid grid-cols-1 gap-1.5 sm:grid-cols-3"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'daily'}
              onClick={() => handleSwitchTab('daily')}
              className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                activeTab === 'daily'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-zinc-600 hover:bg-stone-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
              }`}
            >
              <span>Harian 5-in-1</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${
                  activeTab === 'daily'
                    ? 'bg-white/20 text-white'
                    : 'bg-stone-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                }`}
              >
                {activeLogSectionsCount}/5
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'weekly'}
              onClick={() => handleSwitchTab('weekly')}
              className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                activeTab === 'weekly'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-zinc-600 hover:bg-stone-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
              }`}
            >
              <span>Refleksi Mingguan</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${
                  activeTab === 'weekly'
                    ? 'bg-white/20 text-white'
                    : 'bg-stone-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                }`}
              >
                {weeklyReflections.length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'monthly'}
              onClick={() => handleSwitchTab('monthly')}
              className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                activeTab === 'monthly'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-zinc-600 hover:bg-stone-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
              }`}
            >
              <span>Refleksi Bulanan</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${
                  activeTab === 'monthly'
                    ? 'bg-white/20 text-white'
                    : 'bg-stone-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                }`}
              >
                {monthlyReflections.length}
              </span>
            </button>
          </div>
        </nav>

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

        {/* Isi Tab Aktif */}
        {activeTab === 'daily' && (
          <DailyFiveInOneSection
            today={today}
            selectedDate={activeDate}
            savedLog={savedDailyLog}
            allDailyLogs={store.dailyLogs}
            onChangeDate={handleChangeDate}
            onUpdateDraft={handleUpdateDailyDraft}
            onExplicitSave={handleExplicitSaveDaily}
            onBlurFlush={() => flushPendingWrite()}
            onDeleteDate={handleDeleteDailyDate}
            onLoadSampleData={handleLoadSampleData}
          />
        )}

        {activeTab === 'weekly' && (
          <PeriodicReflectionSection
            periodType="WEEKLY"
            currentPeriodKey={currentWeekKey}
            selectedPeriodKey={activeWeekKey}
            savedReflection={savedWeeklyReflection}
            allReflectionsOfType={weeklyReflections}
            allReflectionsStore={store.periodicReflections}
            dailyLogs={store.dailyLogs}
            onChangePeriodKey={(key) => handleChangePeriodKey('WEEKLY', key)}
            onUpdateDraft={handleUpdatePeriodicDraft}
            onExplicitSave={handleExplicitSavePeriodic}
            onBlurFlush={() => flushPendingWrite()}
            onDeleteReflection={handleDeletePeriodic}
            onLoadSampleData={handleLoadSampleData}
          />
        )}

        {activeTab === 'monthly' && (
          <PeriodicReflectionSection
            periodType="MONTHLY"
            currentPeriodKey={currentMonthKey}
            selectedPeriodKey={activeMonthKey}
            savedReflection={savedMonthlyReflection}
            allReflectionsOfType={monthlyReflections}
            allReflectionsStore={store.periodicReflections}
            dailyLogs={store.dailyLogs}
            onChangePeriodKey={(key) => handleChangePeriodKey('MONTHLY', key)}
            onUpdateDraft={handleUpdatePeriodicDraft}
            onExplicitSave={handleExplicitSavePeriodic}
            onBlurFlush={() => flushPendingWrite()}
            onDeleteReflection={handleDeletePeriodic}
            onLoadSampleData={handleLoadSampleData}
          />
        )}

        {/* Footer Utilitas Data Lokal */}
        <footer className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white/80 px-5 py-3.5 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-400">
          <p>
            Struktur data mengikuti kontrak{' '}
            <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              SelfGrowthDailyLog
            </code>{' '}
            &{' '}
            <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              PeriodicReflection
            </code>{' '}
            di <code className="font-mono">src/types/index.ts</code>.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {totalEntriesCount > 0 && (
              <>
                {confirmLoadSample ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleLoadSampleData}
                      className="rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-amber-700"
                    >
                      Timpa dengan Demo?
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
                    Muat Contoh Data Demo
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
