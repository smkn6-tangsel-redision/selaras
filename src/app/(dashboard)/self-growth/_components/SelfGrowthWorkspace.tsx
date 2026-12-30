'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import type {
  DateString,
  PeriodKey,
  PeriodicReflection,
  ReflectionPeriodType,
  SelfGrowthDailyLog,
} from '@/types'
import { getISOWeekKey, getMonthKey, getTodayDateString } from '@/lib/dates'
import {
  countFilledDailySections,
  createEmptyDailyDraft,
  createEmptyPeriodicDraft,
  dailyLogToDraft,
  fetchPeriodicReflections,
  fetchSelfGrowthDailyLogs,
  formatDateShort,
  formatTimeShort,
  hasDailyContent,
  hasPeriodicContent,
  isValidDateString,
  isValidMonthKey,
  isValidWeekKey,
  periodicReflectionToDraft,
  savePeriodicReflection,
  saveSelfGrowthDailyLog,
  type DailyDraftInput,
  type PeriodicDraftInput,
  type SaveStatus,
} from '../_lib/self-growth-storage'
import { DailyFiveInOneSection } from './DailyFiveInOneSection'
import { PeriodicReflectionSection } from './PeriodicReflectionSection'
import { SelfGrowthSkeleton } from './SelfGrowthSkeleton'

type SelfGrowthTab = 'daily' | 'weekly' | 'monthly'

interface FeedbackNotice {
  tone: 'success' | 'info' | 'error'
  text: string
}

interface PendingDailyPayload {
  date: DateString
  input: DailyDraftInput
  rev: number
}

interface PendingPeriodicPayload {
  periodType: ReflectionPeriodType
  periodKey: PeriodKey
  input: PeriodicDraftInput
  rev: number
}

function getPeriodicKey(
  periodType: ReflectionPeriodType,
  periodKey: PeriodKey
): string {
  return `${periodType}:${periodKey}`
}

export function SelfGrowthWorkspace() {
  const topAnchorRef = useRef<HTMLDivElement>(null)

  const dailyTimersRef = useRef<Map<DateString, ReturnType<typeof setTimeout>>>(
    new Map()
  )
  const pendingDailyRef = useRef<Map<DateString, PendingDailyPayload>>(
    new Map()
  )
  const dailyRevRef = useRef<Map<DateString, number>>(new Map())
  const dailyLogsRef = useRef<SelfGrowthDailyLog[]>([])
  const dailyDraftsRef = useRef<Record<DateString, DailyDraftInput>>({})

  const periodicTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  )
  const pendingPeriodicRef = useRef<Map<string, PendingPeriodicPayload>>(
    new Map()
  )
  const periodicRevRef = useRef<Map<string, number>>(new Map())
  const reflectionsRef = useRef<PeriodicReflection[]>([])
  const periodicDraftsRef = useRef<Record<string, PeriodicDraftInput>>({})

  const inFlightSavesRef = useRef(0)

  const [isLoading, setIsLoading] = useState(true)
  const [unauthorized, setUnauthorized] = useState(false)
  const [sessionExpired, setSessionExpired] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadNonce, setReloadNonce] = useState(0)

  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const [saveError, setSaveError] = useState<string | null>(null)
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null)

  const [activeTab, setActiveTab] = useState<SelfGrowthTab>('daily')

  const [today, setToday] = useState<DateString>('')
  const [currentWeekKey, setCurrentWeekKey] = useState<PeriodKey>('')
  const [currentMonthKey, setCurrentMonthKey] = useState<PeriodKey>('')

  const [selectedDate, setSelectedDate] = useState<DateString>('')
  const [selectedWeekKey, setSelectedWeekKey] = useState<PeriodKey>('')
  const [selectedMonthKey, setSelectedMonthKey] = useState<PeriodKey>('')

  const [dailyLogs, setDailyLogs] = useState<SelfGrowthDailyLog[]>([])
  const [periodicReflections, setPeriodicReflections] = useState<
    PeriodicReflection[]
  >([])
  const [dailyDrafts, setDailyDrafts] = useState<
    Record<DateString, DailyDraftInput>
  >({})
  const [periodicDrafts, setPeriodicDrafts] = useState<
    Record<string, PeriodicDraftInput>
  >({})

  const [notice, setNotice] = useState<FeedbackNotice | null>(null)

  const persistDaily = useCallback(
    async (
      date: DateString,
      input: DailyDraftInput,
      sentRev: number,
      explicit: boolean
    ) => {
      inFlightSavesRef.current += 1
      setSaveStatus('saving')
      setSaveError(null)

      const result = await saveSelfGrowthDailyLog(date, input)

      inFlightSavesRef.current = Math.max(0, inFlightSavesRef.current - 1)

      if (!result.ok) {
        setSaveStatus('error')
        setSaveError(result.message)
        if (result.unauthorized) {
          setSessionExpired(true)
        }
        if (explicit) {
          setNotice({ tone: 'error', text: result.message })
        }
        return
      }

      const savedLog = result.data
      setDailyLogs((prev) => {
        const next = [
          ...prev.filter((item) => item.date !== savedLog.date),
          savedLog,
        ].sort((a, b) => b.date.localeCompare(a.date))
        dailyLogsRef.current = next
        return next
      })

      if (explicit && (dailyRevRef.current.get(date) ?? 0) === sentRev) {
        setDailyDrafts((prev) => {
          const next = { ...prev }
          delete next[date]
          dailyDraftsRef.current = next
          return next
        })
      }

      const hasMorePending =
        inFlightSavesRef.current > 0 ||
        dailyTimersRef.current.size > 0 ||
        periodicTimersRef.current.size > 0

      if (!hasMorePending) {
        setSaveStatus('saved')
        setLastSavedAt(formatTimeShort(new Date()))
      }

      if (explicit) {
        setNotice({
          tone: 'success',
          text:
            result.message ??
            `Jurnal 5-in-1 untuk ${formatDateShort(date)} berhasil disimpan.`,
        })
      }
    },
    []
  )

  const persistPeriodic = useCallback(
    async (
      periodType: ReflectionPeriodType,
      periodKey: PeriodKey,
      input: PeriodicDraftInput,
      sentRev: number,
      explicit: boolean
    ) => {
      const compositeKey = getPeriodicKey(periodType, periodKey)
      inFlightSavesRef.current += 1
      setSaveStatus('saving')
      setSaveError(null)

      const result = await savePeriodicReflection(periodType, periodKey, input)

      inFlightSavesRef.current = Math.max(0, inFlightSavesRef.current - 1)

      if (!result.ok) {
        setSaveStatus('error')
        setSaveError(result.message)
        if (result.unauthorized) {
          setSessionExpired(true)
        }
        if (explicit) {
          setNotice({ tone: 'error', text: result.message })
        }
        return
      }

      const savedItem = result.data
      setPeriodicReflections((prev) => {
        const next = [
          ...prev.filter(
            (item) =>
              !(
                item.periodType === savedItem.periodType &&
                item.periodKey === savedItem.periodKey
              )
          ),
          savedItem,
        ].sort((a, b) => b.periodKey.localeCompare(a.periodKey))
        reflectionsRef.current = next
        return next
      })

      if (
        explicit &&
        (periodicRevRef.current.get(compositeKey) ?? 0) === sentRev
      ) {
        setPeriodicDrafts((prev) => {
          const next = { ...prev }
          delete next[compositeKey]
          periodicDraftsRef.current = next
          return next
        })
      }

      const hasMorePending =
        inFlightSavesRef.current > 0 ||
        dailyTimersRef.current.size > 0 ||
        periodicTimersRef.current.size > 0

      if (!hasMorePending) {
        setSaveStatus('saved')
        setLastSavedAt(formatTimeShort(new Date()))
      }

      if (explicit) {
        const label =
          periodType === 'WEEKLY' ? 'Refleksi Mingguan' : 'Refleksi Bulanan'
        setNotice({
          tone: 'success',
          text:
            result.message ??
            `${label} untuk periode ${periodKey} berhasil disimpan.`,
        })
      }
    },
    []
  )

  const flushDailyKey = useCallback(
    (date: DateString) => {
      const timer = dailyTimersRef.current.get(date)
      if (timer) {
        clearTimeout(timer)
        dailyTimersRef.current.delete(date)
      }
      const pending = pendingDailyRef.current.get(date)
      if (pending) {
        pendingDailyRef.current.delete(date)
        void persistDaily(pending.date, pending.input, pending.rev, false)
      }
    },
    [persistDaily]
  )

  const flushPeriodicKey = useCallback(
    (periodType: ReflectionPeriodType, periodKey: PeriodKey) => {
      const key = getPeriodicKey(periodType, periodKey)
      const timer = periodicTimersRef.current.get(key)
      if (timer) {
        clearTimeout(timer)
        periodicTimersRef.current.delete(key)
      }
      const pending = pendingPeriodicRef.current.get(key)
      if (pending) {
        pendingPeriodicRef.current.delete(key)
        void persistPeriodic(
          pending.periodType,
          pending.periodKey,
          pending.input,
          pending.rev,
          false
        )
      }
    },
    [persistPeriodic]
  )

  const flushAllPending = useCallback(() => {
    for (const date of Array.from(pendingDailyRef.current.keys())) {
      flushDailyKey(date)
    }
    for (const pending of Array.from(pendingPeriodicRef.current.values())) {
      flushPeriodicKey(pending.periodType, pending.periodKey)
    }
  }, [flushDailyKey, flushPeriodicKey])

  useEffect(() => {
    const controller = new AbortController()
    const todayStr = getTodayDateString()
    const weekKey = getISOWeekKey(todayStr)
    const monthKey = getMonthKey(todayStr)

    async function loadInitial() {
      const [dailyRes, reflectionsRes] = await Promise.all([
        fetchSelfGrowthDailyLogs(controller.signal),
        fetchPeriodicReflections(controller.signal),
      ])

      if (controller.signal.aborted) return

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

      if (
        (!dailyRes.ok && dailyRes.unauthorized) ||
        (!reflectionsRes.ok && reflectionsRes.unauthorized)
      ) {
        setUnauthorized(true)
        setLoadError(null)
        setIsLoading(false)
        return
      }

      if (!dailyRes.ok || !reflectionsRes.ok) {
        const msg = !dailyRes.ok
          ? dailyRes.message
          : !reflectionsRes.ok
            ? reflectionsRes.message
            : 'Gagal memuat data dari server.'
        setUnauthorized(false)
        setLoadError(msg)
        setIsLoading(false)
        return
      }

      dailyLogsRef.current = dailyRes.data
      reflectionsRef.current = reflectionsRes.data
      dailyDraftsRef.current = {}
      periodicDraftsRef.current = {}

      setUnauthorized(false)
      setSessionExpired(false)
      setLoadError(null)
      setDailyLogs(dailyRes.data)
      setPeriodicReflections(reflectionsRes.data)
      setDailyDrafts({})
      setPeriodicDrafts({})
      setSaveStatus('idle')
      setSaveError(null)
      setIsLoading(false)
    }

    void loadInitial()

    return () => {
      controller.abort()
    }
  }, [reloadNonce])

  useEffect(() => {
    const dailyTimers = dailyTimersRef.current
    const periodicTimers = periodicTimersRef.current
    return () => {
      for (const timer of dailyTimers.values()) clearTimeout(timer)
      dailyTimers.clear()
      for (const timer of periodicTimers.values()) clearTimeout(timer)
      periodicTimers.clear()
    }
  }, [])

  const activeDate = selectedDate || today
  const activeWeekKey = selectedWeekKey || currentWeekKey
  const activeMonthKey = selectedMonthKey || currentMonthKey

  const savedDailyLog = useMemo(
    () =>
      activeDate
        ? (dailyLogs.find((log) => log.date === activeDate) ?? null)
        : null,
    [dailyLogs, activeDate]
  )

  const activeDailyDraft = useMemo<DailyDraftInput>(() => {
    if (!activeDate) return createEmptyDailyDraft('')
    if (dailyDrafts[activeDate]) return dailyDrafts[activeDate]
    return savedDailyLog
      ? dailyLogToDraft(savedDailyLog)
      : createEmptyDailyDraft(activeDate)
  }, [activeDate, dailyDrafts, savedDailyLog])

  const savedWeeklyReflection = useMemo(
    () =>
      activeWeekKey
        ? (periodicReflections.find(
            (r) => r.periodType === 'WEEKLY' && r.periodKey === activeWeekKey
          ) ?? null)
        : null,
    [periodicReflections, activeWeekKey]
  )

  const activeWeeklyDraft = useMemo<PeriodicDraftInput>(() => {
    if (!activeWeekKey) return createEmptyPeriodicDraft()
    const key = getPeriodicKey('WEEKLY', activeWeekKey)
    if (periodicDrafts[key]) return periodicDrafts[key]
    return savedWeeklyReflection
      ? periodicReflectionToDraft(savedWeeklyReflection)
      : createEmptyPeriodicDraft()
  }, [activeWeekKey, periodicDrafts, savedWeeklyReflection])

  const savedMonthlyReflection = useMemo(
    () =>
      activeMonthKey
        ? (periodicReflections.find(
            (r) => r.periodType === 'MONTHLY' && r.periodKey === activeMonthKey
          ) ?? null)
        : null,
    [periodicReflections, activeMonthKey]
  )

  const activeMonthlyDraft = useMemo<PeriodicDraftInput>(() => {
    if (!activeMonthKey) return createEmptyPeriodicDraft()
    const key = getPeriodicKey('MONTHLY', activeMonthKey)
    if (periodicDrafts[key]) return periodicDrafts[key]
    return savedMonthlyReflection
      ? periodicReflectionToDraft(savedMonthlyReflection)
      : createEmptyPeriodicDraft()
  }, [activeMonthKey, periodicDrafts, savedMonthlyReflection])

  const weeklyReflections = useMemo(
    () =>
      periodicReflections
        .filter((r) => r.periodType === 'WEEKLY')
        .sort((a, b) => b.periodKey.localeCompare(a.periodKey)),
    [periodicReflections]
  )

  const monthlyReflections = useMemo(
    () =>
      periodicReflections
        .filter((r) => r.periodType === 'MONTHLY')
        .sort((a, b) => b.periodKey.localeCompare(a.periodKey)),
    [periodicReflections]
  )

  const nonEmptyDailyCount = useMemo(
    () =>
      dailyLogs.filter((log) => hasDailyContent(dailyLogToDraft(log))).length,
    [dailyLogs]
  )

  const nonEmptyWeeklyCount = useMemo(
    () =>
      weeklyReflections.filter((item) =>
        hasPeriodicContent(periodicReflectionToDraft(item))
      ).length,
    [weeklyReflections]
  )

  const nonEmptyMonthlyCount = useMemo(
    () =>
      monthlyReflections.filter((item) =>
        hasPeriodicContent(periodicReflectionToDraft(item))
      ).length,
    [monthlyReflections]
  )

  const activeLogSectionsCount = useMemo(
    () => countFilledDailySections(activeDailyDraft),
    [activeDailyDraft]
  )

  function handleRetryLoad() {
    setIsLoading(true)
    setLoadError(null)
    setUnauthorized(false)
    setReloadNonce((n) => n + 1)
  }

  function handleSwitchTab(nextTab: SelfGrowthTab) {
    flushAllPending()
    setActiveTab(nextTab)
    setNotice(null)
  }

  function handleChangeDate(nextDate: DateString) {
    if (!isValidDateString(nextDate)) return
    flushAllPending()
    setSelectedDate(nextDate)
    setNotice(null)
    topAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function handleUpdateDailyDraft(
    date: DateString,
    updater: (prev: DailyDraftInput) => DailyDraftInput,
    immediate: boolean
  ) {
    const existingServer =
      dailyLogsRef.current.find((log) => log.date === date) ?? null
    const prevDraft =
      dailyDraftsRef.current[date] ??
      (existingServer
        ? dailyLogToDraft(existingServer)
        : createEmptyDailyDraft(date))

    const nextInput = updater(prevDraft)
    const nextRev = (dailyRevRef.current.get(date) ?? 0) + 1
    dailyRevRef.current.set(date, nextRev)

    const nextDrafts = { ...dailyDraftsRef.current, [date]: nextInput }
    dailyDraftsRef.current = nextDrafts
    setDailyDrafts(nextDrafts)

    const existingTimer = dailyTimersRef.current.get(date)
    if (existingTimer) {
      clearTimeout(existingTimer)
      dailyTimersRef.current.delete(date)
    }

    if (immediate) {
      pendingDailyRef.current.delete(date)
      void persistDaily(date, nextInput, nextRev, false)
    } else {
      pendingDailyRef.current.set(date, { date, input: nextInput, rev: nextRev })
      setSaveStatus('saving')
      const timer = setTimeout(() => {
        dailyTimersRef.current.delete(date)
        const pending = pendingDailyRef.current.get(date)
        if (pending) {
          pendingDailyRef.current.delete(date)
          void persistDaily(pending.date, pending.input, pending.rev, false)
        }
      }, 750)
      dailyTimersRef.current.set(date, timer)
    }
  }

  function handleExplicitSaveDaily(date: DateString, input: DailyDraftInput) {
    const hadExisting = dailyLogsRef.current.some((log) => log.date === date)
    if (!hasDailyContent(input) && !hadExisting) {
      setNotice({
        tone: 'info',
        text: 'Isi minimal satu bagian refleksi 5-in-1 terlebih dahulu sebelum menyimpan.',
      })
      return
    }

    const existingTimer = dailyTimersRef.current.get(date)
    if (existingTimer) {
      clearTimeout(existingTimer)
      dailyTimersRef.current.delete(date)
    }
    pendingDailyRef.current.delete(date)

    const nextRev = (dailyRevRef.current.get(date) ?? 0) + 1
    dailyRevRef.current.set(date, nextRev)
    void persistDaily(date, input, nextRev, true)
  }

  function handleChangePeriodKey(
    periodType: ReflectionPeriodType,
    nextKey: PeriodKey
  ) {
    flushAllPending()
    if (periodType === 'WEEKLY') {
      setSelectedWeekKey(nextKey)
    } else {
      setSelectedMonthKey(nextKey)
    }
    setNotice(null)
    topAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function handleUpdatePeriodicDraft(
    periodType: ReflectionPeriodType,
    periodKey: PeriodKey,
    updater: (prev: PeriodicDraftInput) => PeriodicDraftInput,
    immediate: boolean
  ) {
    const compositeKey = getPeriodicKey(periodType, periodKey)
    const existingServer =
      reflectionsRef.current.find(
        (r) => r.periodType === periodType && r.periodKey === periodKey
      ) ?? null
    const prevDraft =
      periodicDraftsRef.current[compositeKey] ??
      (existingServer
        ? periodicReflectionToDraft(existingServer)
        : createEmptyPeriodicDraft())

    const nextInput = updater(prevDraft)
    const nextRev = (periodicRevRef.current.get(compositeKey) ?? 0) + 1
    periodicRevRef.current.set(compositeKey, nextRev)

    const nextDrafts = {
      ...periodicDraftsRef.current,
      [compositeKey]: nextInput,
    }
    periodicDraftsRef.current = nextDrafts
    setPeriodicDrafts(nextDrafts)

    const existingTimer = periodicTimersRef.current.get(compositeKey)
    if (existingTimer) {
      clearTimeout(existingTimer)
      periodicTimersRef.current.delete(compositeKey)
    }

    if (immediate) {
      pendingPeriodicRef.current.delete(compositeKey)
      void persistPeriodic(periodType, periodKey, nextInput, nextRev, false)
    } else {
      pendingPeriodicRef.current.set(compositeKey, {
        periodType,
        periodKey,
        input: nextInput,
        rev: nextRev,
      })
      setSaveStatus('saving')
      const timer = setTimeout(() => {
        periodicTimersRef.current.delete(compositeKey)
        const pending = pendingPeriodicRef.current.get(compositeKey)
        if (pending) {
          pendingPeriodicRef.current.delete(compositeKey)
          void persistPeriodic(
            pending.periodType,
            pending.periodKey,
            pending.input,
            pending.rev,
            false
          )
        }
      }, 750)
      periodicTimersRef.current.set(compositeKey, timer)
    }
  }

  function handleExplicitSavePeriodic(
    periodType: ReflectionPeriodType,
    periodKey: PeriodKey,
    input: PeriodicDraftInput
  ) {
    const label =
      periodType === 'WEEKLY' ? 'Refleksi Mingguan' : 'Refleksi Bulanan'
    const hadExisting = reflectionsRef.current.some(
      (r) => r.periodType === periodType && r.periodKey === periodKey
    )

    if (!hasPeriodicContent(input) && !hadExisting) {
      setNotice({
        tone: 'info',
        text: `Isi minimal satu kolom ${label.toLowerCase()} sebelum menyimpan.`,
      })
      return
    }

    const compositeKey = getPeriodicKey(periodType, periodKey)
    const existingTimer = periodicTimersRef.current.get(compositeKey)
    if (existingTimer) {
      clearTimeout(existingTimer)
      periodicTimersRef.current.delete(compositeKey)
    }
    pendingPeriodicRef.current.delete(compositeKey)

    const nextRev = (periodicRevRef.current.get(compositeKey) ?? 0) + 1
    periodicRevRef.current.set(compositeKey, nextRev)
    void persistPeriodic(periodType, periodKey, input, nextRev, true)
  }

  if (isLoading) {
    return <SelfGrowthSkeleton />
  }

  if (unauthorized) {
    return (
      <section className="rounded-2xl border border-stone-200/90 bg-white p-6 text-center shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-8">
        <span className="inline-flex items-center rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800/60">
          Autentikasi Diperlukan (401)
        </span>
        <h1 className="mt-3 text-xl font-semibold text-zinc-900 dark:text-zinc-50">
          Masuk untuk Membuka Jurnal Pengembangan Diri
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-zinc-600 dark:text-zinc-400">
          Data jurnal 5-in-1 dan refleksi berkalimu tersimpan aman di server. Silakan masuk atau aktifkan Mode Demo untuk melanjutkan.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/login"
            className="inline-flex items-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-emerald-700"
          >
            Masuk / Mode Demo
          </Link>
          <button
            type="button"
            onClick={handleRetryLoad}
            className="inline-flex items-center rounded-xl border border-stone-200 bg-stone-50 px-4 py-2.5 text-sm font-medium text-zinc-700 transition hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            Coba Muat Ulang
          </button>
        </div>
      </section>
    )
  }

  if (loadError || !activeDate || !activeWeekKey || !activeMonthKey) {
    return (
      <section
        role="alert"
        className="rounded-2xl border border-rose-200 bg-rose-50/70 p-6 text-center shadow-xs dark:border-rose-900/60 dark:bg-rose-950/30 sm:p-8"
      >
        <h1 className="text-lg font-semibold text-rose-900 dark:text-rose-200">
          Gagal Memuat Jurnal Pengembangan Diri
        </h1>
        <p className="mt-2 text-sm text-rose-700 dark:text-rose-300">
          {loadError ?? 'Terjadi kendala saat mengambil data dari server.'}
        </p>
        <button
          type="button"
          onClick={handleRetryLoad}
          className="mt-4 inline-flex items-center rounded-xl bg-rose-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-rose-700"
        >
          Muat Ulang
        </button>
      </section>
    )
  }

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
              <span
                role="status"
                aria-live="polite"
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  saveStatus === 'saving'
                    ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800/60'
                    : saveStatus === 'saved'
                      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/60'
                      : saveStatus === 'error'
                        ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800/60'
                        : 'bg-stone-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    saveStatus === 'saving'
                      ? 'animate-pulse bg-amber-500'
                      : saveStatus === 'saved'
                        ? 'bg-emerald-500'
                        : saveStatus === 'error'
                          ? 'bg-rose-500'
                          : 'bg-emerald-500'
                  }`}
                />
                {saveStatus === 'saving'
                  ? 'Saving... (Menyimpan)'
                  : saveStatus === 'saved'
                    ? `Saved${lastSavedAt ? ` · ${lastSavedAt}` : ''}`
                    : saveStatus === 'error'
                      ? 'Error · Gagal menyimpan'
                      : 'Tersinkron ke Server'}
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-3xl">
              Jurnal Pengembangan Diri
            </h1>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Ruang tenang untuk refleksi harian 5-in-1 serta evaluasi pertumbuhan mingguan dan bulanan.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRetryLoad}
            className="shrink-0 self-start rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            Muat Ulang Data
          </button>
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
              {nonEmptyDailyCount} hari
            </p>
          </div>
          <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 dark:bg-zinc-950/60">
            <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Refleksi Mingguan
            </p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {nonEmptyWeeklyCount} minggu
            </p>
          </div>
          <div className="rounded-xl bg-stone-50 px-3.5 py-2.5 dark:bg-zinc-950/60">
            <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Refleksi Bulanan
            </p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {nonEmptyMonthlyCount} bulan
            </p>
          </div>
        </div>
      </header>

      {/* Banner Sesi Berakhir atau Error Autosave */}
      {(sessionExpired || (saveStatus === 'error' && saveError)) && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
        >
          <span>
            {sessionExpired
              ? 'Sesi login berakhir (401). Perubahan belum tersimpan ke server.'
              : saveError}
          </span>
          {sessionExpired ? (
            <Link
              href="/login"
              className="shrink-0 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
            >
              Masuk ke /login
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setSaveError(null)}
              className="shrink-0 rounded-md px-2 py-0.5 text-xs opacity-75 hover:opacity-100"
            >
              Tutup
            </button>
          )}
        </div>
      )}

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
              {nonEmptyWeeklyCount}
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
              {nonEmptyMonthlyCount}
            </span>
          </button>
        </div>
      </nav>

      {/* Banner Notifikasi */}
      {notice && (
        <div
          role={notice.tone === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            notice.tone === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200'
              : notice.tone === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200'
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
          draft={activeDailyDraft}
          allDailyLogs={dailyLogs}
          isSaving={saveStatus === 'saving'}
          onChangeDate={handleChangeDate}
          onUpdateDraft={handleUpdateDailyDraft}
          onExplicitSave={handleExplicitSaveDaily}
          onBlurFlush={flushDailyKey}
        />
      )}

      {activeTab === 'weekly' && (
        <PeriodicReflectionSection
          periodType="WEEKLY"
          currentPeriodKey={currentWeekKey}
          selectedPeriodKey={activeWeekKey}
          draft={activeWeeklyDraft}
          allReflectionsOfType={weeklyReflections}
          allReflectionsStore={periodicReflections}
          dailyLogs={dailyLogs}
          isSaving={saveStatus === 'saving'}
          onChangePeriodKey={(key) => handleChangePeriodKey('WEEKLY', key)}
          onUpdateDraft={handleUpdatePeriodicDraft}
          onExplicitSave={handleExplicitSavePeriodic}
          onBlurFlush={flushPeriodicKey}
        />
      )}

      {activeTab === 'monthly' && (
        <PeriodicReflectionSection
          periodType="MONTHLY"
          currentPeriodKey={currentMonthKey}
          selectedPeriodKey={activeMonthKey}
          draft={activeMonthlyDraft}
          allReflectionsOfType={monthlyReflections}
          allReflectionsStore={periodicReflections}
          dailyLogs={dailyLogs}
          isSaving={saveStatus === 'saving'}
          onChangePeriodKey={(key) => handleChangePeriodKey('MONTHLY', key)}
          onUpdateDraft={handleUpdatePeriodicDraft}
          onExplicitSave={handleExplicitSavePeriodic}
          onBlurFlush={flushPeriodicKey}
        />
      )}

      {/* Footer Info Sinkronisasi */}
      <footer className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white/80 px-5 py-3.5 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-400">
        <p>
          Tersambung ke REST API{' '}
          <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            /api/self-growth/daily
          </code>{' '}
          &amp;{' '}
          <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            /api/self-growth/reflections
          </code>
          .
        </p>
        <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
          Backup &amp; pemulihan tersedia di{' '}
          <Link
            href="/settings"
            className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
          >
            Pengaturan
          </Link>
          .
        </span>
      </footer>
    </div>
  )
}
