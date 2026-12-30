'use client'

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import Link from 'next/link'
import {
  CHARACTER_TRAITS,
  type CharacterHabitLog,
  type CharacterTrait,
  type DateString,
  type MorningIntention,
} from '@/types'
import { addDays, getLastNDates, getTodayDateString } from '@/lib/dates'
import {
  buildHistoryEntries,
  computeStreaksFromServerLogs,
  createEmptyDailyDraftMap,
  fetchCharacterHabits,
  fetchMorningIntentions,
  filterHistoryEntries,
  formatDateLong,
  formatDateShort,
  formatTimeShort,
  isValidDateString,
  logsToDraftMap,
  saveCharacterHabit,
  saveMorningIntention,
  type DailyTraitDraftMap,
  type SaveStatus,
} from '../_lib/mindfulness-storage'
import { CharacterChecklistCard } from './CharacterChecklistCard'
import { MindfulnessHistoryCard } from './MindfulnessHistoryCard'
import { MindfulnessSkeleton } from './MindfulnessSkeleton'
import { MorningIntentionCard } from './MorningIntentionCard'

interface FeedbackNotice {
  tone: 'success' | 'info' | 'error'
  text: string
}

interface PendingTraitPayload {
  date: DateString
  trait: CharacterTrait
  completed: boolean
  actionNote: string
  rev: number
}

function getTraitCompositeKey(date: DateString, trait: CharacterTrait): string {
  return `${date}:${trait}`
}

export function MindfulnessWorkspace() {
  const dateInputId = useId()
  const topAnchorRef = useRef<HTMLDivElement>(null)

  const traitTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  )
  const pendingTraitRef = useRef<Map<string, PendingTraitPayload>>(new Map())
  const traitRevRef = useRef<Map<string, number>>(new Map())
  const habitsByDateRef = useRef<Record<DateString, CharacterHabitLog[]>>({})
  const draftsByDateRef = useRef<Record<DateString, DailyTraitDraftMap>>({})
  const loadedDatesRef = useRef<Set<DateString>>(new Set())
  const selectedDateRef = useRef<DateString>('')
  const inFlightSavesRef = useRef(0)

  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingDay, setIsLoadingDay] = useState(false)
  const [unauthorized, setUnauthorized] = useState(false)
  const [sessionExpired, setSessionExpired] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadNonce, setReloadNonce] = useState(0)

  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const [saveError, setSaveError] = useState<string | null>(null)
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null)
  const [isSavingIntention, setIsSavingIntention] = useState(false)
  const [isSavingChecklist, setIsSavingChecklist] = useState(false)
  const [isCopying, setIsCopying] = useState(false)

  const [today, setToday] = useState<DateString>('')
  const [selectedDate, setSelectedDate] = useState<DateString>('')
  const [intentions, setIntentions] = useState<MorningIntention[]>([])
  const [habitsByDate, setHabitsByDate] = useState<
    Record<DateString, CharacterHabitLog[]>
  >({})
  const [draftsByDate, setDraftsByDate] = useState<
    Record<DateString, DailyTraitDraftMap>
  >({})
  const [formRevision, setFormRevision] = useState(0)

  const [searchQuery, setSearchQuery] = useState('')
  const [traitFilter, setTraitFilter] = useState<CharacterTrait | 'ALL'>('ALL')
  const [scopeFilter, setScopeFilter] = useState<
    'ALL' | 'WITH_INTENTION' | 'COMPLETED_ONLY'
  >('ALL')
  const [notice, setNotice] = useState<FeedbackNotice | null>(null)

  const persistHabit = useCallback(
    async (
      date: DateString,
      trait: CharacterTrait,
      completed: boolean,
      actionNote: string,
      sentRev: number
    ): Promise<boolean> => {
      const key = getTraitCompositeKey(date, trait)
      inFlightSavesRef.current += 1
      setSaveStatus('saving')
      setSaveError(null)

      const result = await saveCharacterHabit({
        date,
        trait,
        completed,
        actionNote,
      })

      inFlightSavesRef.current = Math.max(0, inFlightSavesRef.current - 1)

      if (!result.ok) {
        setSaveStatus('error')
        setSaveError(result.message)
        if (result.unauthorized) {
          setSessionExpired(true)
        }
        return false
      }

      const savedLog = result.data
      setHabitsByDate((prev) => {
        const currentDay = prev[date] ?? []
        const nextDay = [
          ...currentDay.filter((item) => item.trait !== savedLog.trait),
          savedLog,
        ]
        const nextMap = { ...prev, [date]: nextDay }
        habitsByDateRef.current = nextMap
        return nextMap
      })
      // Invalidate cached dates after `date` so their server-computed streaks refresh on visit
      for (const cachedDate of Array.from(loadedDatesRef.current)) {
        if (cachedDate > date) {
          loadedDatesRef.current.delete(cachedDate)
        }
      }

      if (
        (traitRevRef.current.get(key) ?? 0) === sentRev &&
        inFlightSavesRef.current === 0 &&
        traitTimersRef.current.size === 0
      ) {
        setSaveStatus('saved')
        setLastSavedAt(formatTimeShort(new Date()))
      }

      return true
    },
    []
  )

  const flushTraitKey = useCallback(
    (date: DateString, trait: CharacterTrait) => {
      const key = getTraitCompositeKey(date, trait)
      const timer = traitTimersRef.current.get(key)
      if (timer) {
        clearTimeout(timer)
        traitTimersRef.current.delete(key)
      }
      const pending = pendingTraitRef.current.get(key)
      if (pending) {
        pendingTraitRef.current.delete(key)
        void persistHabit(
          pending.date,
          pending.trait,
          pending.completed,
          pending.actionNote,
          pending.rev
        )
      }
    },
    [persistHabit]
  )

  const flushAllPendingTraits = useCallback(() => {
    for (const pending of Array.from(pendingTraitRef.current.values())) {
      flushTraitKey(pending.date, pending.trait)
    }
  }, [flushTraitKey])

  // Initial load: all morning intentions + active date & yesterday habits, then hydrate last 7 days for history
  useEffect(() => {
    const controller = new AbortController()
    const todayStr = getTodayDateString()
    const currentSelected = selectedDateRef.current
    const initialDate =
      currentSelected && isValidDateString(currentSelected)
        ? currentSelected
        : todayStr
    const prevDate = addDays(initialDate, -1)

    async function loadInitial() {
      const [intentionsRes, activeHabitsRes, prevHabitsRes] = await Promise.all([
        fetchMorningIntentions(controller.signal),
        fetchCharacterHabits(initialDate, { signal: controller.signal }),
        fetchCharacterHabits(prevDate, { signal: controller.signal }),
      ])

      if (controller.signal.aborted) return

      setToday(todayStr)
      selectedDateRef.current = initialDate
      setSelectedDate(initialDate)

      if (
        (!intentionsRes.ok && intentionsRes.unauthorized) ||
        (!activeHabitsRes.ok && activeHabitsRes.unauthorized) ||
        (!prevHabitsRes.ok && prevHabitsRes.unauthorized)
      ) {
        setUnauthorized(true)
        setLoadError(null)
        setIsLoading(false)
        return
      }

      if (!intentionsRes.ok || !activeHabitsRes.ok || !prevHabitsRes.ok) {
        const msg = !intentionsRes.ok
          ? intentionsRes.message
          : !activeHabitsRes.ok
            ? activeHabitsRes.message
            : !prevHabitsRes.ok
              ? prevHabitsRes.message
              : 'Gagal memuat data mindfulness dari server.'
        setUnauthorized(false)
        setLoadError(msg)
        setIsLoading(false)
        return
      }

      const initialHabitsMap: Record<DateString, CharacterHabitLog[]> = {
        [initialDate]: activeHabitsRes.data,
        [prevDate]: prevHabitsRes.data,
      }
      habitsByDateRef.current = initialHabitsMap
      draftsByDateRef.current = {}
      loadedDatesRef.current = new Set([initialDate, prevDate])

      setUnauthorized(false)
      setSessionExpired(false)
      setLoadError(null)
      setIntentions(intentionsRes.data)
      setHabitsByDate(initialHabitsMap)
      setDraftsByDate({})
      setFormRevision((rev) => rev + 1)
      setSaveStatus('idle')
      setSaveError(null)
      setIsLoading(false)

      // Hydrate recent 7 days in background so history card has rich habit details
      const recentDates = getLastNDates(7, todayStr).filter(
        (d) => d !== initialDate && d !== prevDate
      )
      if (recentDates.length > 0) {
        const extraResults = await Promise.all(
          recentDates.map(async (d) => ({
            date: d,
            res: await fetchCharacterHabits(d, { signal: controller.signal }),
          }))
        )
        if (controller.signal.aborted) return
        setHabitsByDate((prev) => {
          const next = { ...prev }
          for (const item of extraResults) {
            if (item.res.ok) {
              next[item.date] = item.res.data
              loadedDatesRef.current.add(item.date)
            }
          }
          habitsByDateRef.current = next
          return next
        })
      }
    }

    void loadInitial()

    return () => {
      controller.abort()
    }
  }, [reloadNonce])

  // Cleanup timers on unmount
  useEffect(() => {
    const timers = traitTimersRef.current
    return () => {
      for (const timer of timers.values()) clearTimeout(timer)
      timers.clear()
    }
  }, [])

  const activeDate = selectedDate || today
  const previousDate = useMemo(
    () => (activeDate ? addDays(activeDate, -1) : ''),
    [activeDate]
  )

  // Fetch habits whenever user switches to a date not yet loaded
  useEffect(() => {
    if (isLoading || unauthorized || !activeDate || !previousDate) return
    const needActive = !loadedDatesRef.current.has(activeDate)
    const needPrev = !loadedDatesRef.current.has(previousDate)
    if (!needActive && !needPrev) return

    const controller = new AbortController()

    async function loadDayHabits() {
      if (needActive) {
        setIsLoadingDay(true)
      }

      const [activeRes, prevRes] = await Promise.all([
        needActive
          ? fetchCharacterHabits(activeDate, { signal: controller.signal })
          : Promise.resolve(null),
        needPrev
          ? fetchCharacterHabits(previousDate, { signal: controller.signal })
          : Promise.resolve(null),
      ])

      if (controller.signal.aborted) return
      setIsLoadingDay(false)

      if (
        (activeRes && !activeRes.ok && activeRes.unauthorized) ||
        (prevRes && !prevRes.ok && prevRes.unauthorized)
      ) {
        setSessionExpired(true)
        setSaveStatus('error')
        setSaveError('Sesi login berakhir (401).')
        return
      }

      if (activeRes && !activeRes.ok) {
        setSaveStatus('error')
        setSaveError(activeRes.message)
        return
      }

      setHabitsByDate((prev) => {
        const next = { ...prev }
        if (activeRes && activeRes.ok) {
          next[activeDate] = activeRes.data
          loadedDatesRef.current.add(activeDate)
        }
        if (prevRes && prevRes.ok) {
          next[previousDate] = prevRes.data
          loadedDatesRef.current.add(previousDate)
        }
        habitsByDateRef.current = next
        return next
      })
    }

    void loadDayHabits()

    return () => {
      controller.abort()
    }
  }, [activeDate, previousDate, isLoading, unauthorized])

  const savedIntention = useMemo(
    () =>
      activeDate
        ? (intentions.find((item) => item.date === activeDate) ?? null)
        : null,
    [intentions, activeDate]
  )

  const activeDayLogs = useMemo(
    () => (activeDate ? (habitsByDate[activeDate] ?? []) : []),
    [habitsByDate, activeDate]
  )

  const previousDayLogs = useMemo(
    () => (previousDate ? (habitsByDate[previousDate] ?? []) : []),
    [habitsByDate, previousDate]
  )

  const draftMap = useMemo<DailyTraitDraftMap>(() => {
    if (!activeDate) return createEmptyDailyDraftMap()
    return draftsByDate[activeDate] ?? logsToDraftMap(activeDayLogs)
  }, [activeDate, draftsByDate, activeDayLogs])

  const streaks = useMemo(
    () => computeStreaksFromServerLogs(activeDayLogs, previousDayLogs),
    [activeDayLogs, previousDayLogs]
  )

  const hasPreviousDayActions = useMemo(
    () => previousDayLogs.some((log) => log.actionNote.trim().length > 0),
    [previousDayLogs]
  )

  const allHistoryEntries = useMemo(
    () => buildHistoryEntries(intentions, habitsByDate),
    [intentions, habitsByDate]
  )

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

  function handleRetryLoad() {
    loadedDatesRef.current.clear()
    setIsLoading(true)
    setLoadError(null)
    setUnauthorized(false)
    setReloadNonce((n) => n + 1)
  }

  function handleChangeDate(nextDate: DateString) {
    if (!isValidDateString(nextDate)) return
    flushAllPendingTraits()
    selectedDateRef.current = nextDate
    setSelectedDate(nextDate)
    setNotice(null)
  }

  function handleSelectDateFromHistory(date: DateString) {
    handleChangeDate(date)
    topAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function handleSaveIntention(input: {
    quoteOrPrinciple: string
    morningNote: string
    concreteApplication: string
  }) {
    if (!activeDate) return
    setIsSavingIntention(true)
    setSaveStatus('saving')
    setSaveError(null)

    const result = await saveMorningIntention({
      date: activeDate,
      ...input,
    })

    setIsSavingIntention(false)

    if (!result.ok) {
      setSaveStatus('error')
      setSaveError(result.message)
      if (result.unauthorized) {
        setSessionExpired(true)
      }
      setNotice({ tone: 'error', text: result.message })
      return
    }

    const saved = result.data
    setIntentions((prev) =>
      [...prev.filter((item) => item.date !== saved.date), saved].sort((a, b) =>
        b.date.localeCompare(a.date)
      )
    )
    setFormRevision((rev) => rev + 1)
    setSaveStatus('saved')
    setLastSavedAt(formatTimeShort(new Date()))
    setNotice({
      tone: 'success',
      text:
        result.message ??
        `Morning Intention untuk ${formatDateShort(activeDate)} berhasil disimpan.`,
    })
  }

  function getCurrentDraftForDate(date: DateString): DailyTraitDraftMap {
    return (
      draftsByDateRef.current[date] ??
      logsToDraftMap(habitsByDateRef.current[date] ?? [])
    )
  }

  function handleToggleTrait(trait: CharacterTrait, completed: boolean) {
    if (!activeDate) return
    const currentDraft = getCurrentDraftForDate(activeDate)
    const currentNote = currentDraft[trait].actionNote
    const nextDraft: DailyTraitDraftMap = {
      ...currentDraft,
      [trait]: { completed, actionNote: currentNote },
    }
    const nextDrafts = { ...draftsByDateRef.current, [activeDate]: nextDraft }
    draftsByDateRef.current = nextDrafts
    setDraftsByDate(nextDrafts)

    const key = getTraitCompositeKey(activeDate, trait)
    const timer = traitTimersRef.current.get(key)
    if (timer) {
      clearTimeout(timer)
      traitTimersRef.current.delete(key)
    }
    pendingTraitRef.current.delete(key)

    const nextRev = (traitRevRef.current.get(key) ?? 0) + 1
    traitRevRef.current.set(key, nextRev)
    void persistHabit(activeDate, trait, completed, currentNote, nextRev)
  }

  function handleChangeActionNote(trait: CharacterTrait, actionNote: string) {
    if (!activeDate) return
    const currentDraft = getCurrentDraftForDate(activeDate)
    const currentCompleted = currentDraft[trait].completed
    const nextDraft: DailyTraitDraftMap = {
      ...currentDraft,
      [trait]: { completed: currentCompleted, actionNote },
    }
    const nextDrafts = { ...draftsByDateRef.current, [activeDate]: nextDraft }
    draftsByDateRef.current = nextDrafts
    setDraftsByDate(nextDrafts)

    const key = getTraitCompositeKey(activeDate, trait)
    const nextRev = (traitRevRef.current.get(key) ?? 0) + 1
    traitRevRef.current.set(key, nextRev)

    const existingTimer = traitTimersRef.current.get(key)
    if (existingTimer) {
      clearTimeout(existingTimer)
    }

    pendingTraitRef.current.set(key, {
      date: activeDate,
      trait,
      completed: currentCompleted,
      actionNote,
      rev: nextRev,
    })
    setSaveStatus('saving')

    const timer = setTimeout(() => {
      traitTimersRef.current.delete(key)
      const pending = pendingTraitRef.current.get(key)
      if (pending) {
        pendingTraitRef.current.delete(key)
        void persistHabit(
          pending.date,
          pending.trait,
          pending.completed,
          pending.actionNote,
          pending.rev
        )
      }
    }, 700)
    traitTimersRef.current.set(key, timer)
  }

  async function handleCopyPreviousActions() {
    if (!activeDate || !previousDate) return
    flushAllPendingTraits()
    setIsCopying(true)
    setSaveError(null)

    // Panggil endpoint resmi dengan ?copyFrom= untuk mengambil prefill aksi kemarin
    const prefillRes = await fetchCharacterHabits(activeDate, {
      copyFrom: previousDate,
    })

    if (!prefillRes.ok) {
      setIsCopying(false)
      setSaveStatus('error')
      setSaveError(prefillRes.message)
      if (prefillRes.unauthorized) {
        setSessionExpired(true)
      }
      setNotice({ tone: 'error', text: prefillRes.message })
      return
    }

    const prevActionByTrait = new Map<CharacterTrait, string>()
    for (const item of prefillRes.data) {
      if (item.id.startsWith('copy-') && item.actionNote.trim().length > 0) {
        prevActionByTrait.set(item.trait, item.actionNote.trim())
      }
    }
    // Lengkapi bila trait sudah tercentang hari ini tetapi actionNote-nya masih kosong
    for (const prevLog of habitsByDateRef.current[previousDate] ?? []) {
      if (
        !prevActionByTrait.has(prevLog.trait) &&
        prevLog.actionNote.trim().length > 0
      ) {
        prevActionByTrait.set(prevLog.trait, prevLog.actionNote.trim())
      }
    }

    if (prevActionByTrait.size === 0) {
      setIsCopying(false)
      setNotice({
        tone: 'info',
        text: `Belum ada catatan tindakan nyata pada hari sebelumnya (${formatDateShort(previousDate)}).`,
      })
      return
    }

    const currentDraft = getCurrentDraftForDate(activeDate)
    const nextDraft: DailyTraitDraftMap = { ...currentDraft }
    const traitsToPersist: Array<{
      trait: CharacterTrait
      completed: boolean
      actionNote: string
      rev: number
    }> = []
    let preservedCount = 0

    for (const traitMeta of CHARACTER_TRAITS) {
      const trait = traitMeta.key
      const prevNote = prevActionByTrait.get(trait)
      if (!prevNote) continue

      const currentEntry = currentDraft[trait]
      if (currentEntry.actionNote.trim().length === 0) {
        nextDraft[trait] = {
          ...currentEntry,
          actionNote: prevNote,
        }
        const key = getTraitCompositeKey(activeDate, trait)
        const nextRev = (traitRevRef.current.get(key) ?? 0) + 1
        traitRevRef.current.set(key, nextRev)
        traitsToPersist.push({
          trait,
          completed: currentEntry.completed,
          actionNote: prevNote,
          rev: nextRev,
        })
      } else {
        preservedCount += 1
      }
    }

    if (traitsToPersist.length === 0) {
      setIsCopying(false)
      setNotice({
        tone: 'info',
        text: `Semua kolom tindakan nyata yang tersedia dari ${formatDateShort(previousDate)} sudah terisi pada tanggal ini.`,
      })
      return
    }

    const nextDrafts = { ...draftsByDateRef.current, [activeDate]: nextDraft }
    draftsByDateRef.current = nextDrafts
    setDraftsByDate(nextDrafts)

    const results = await Promise.all(
      traitsToPersist.map((item) =>
        persistHabit(
          activeDate,
          item.trait,
          item.completed,
          item.actionNote,
          item.rev
        )
      )
    )

    setIsCopying(false)

    const allOk = results.every(Boolean)
    const preservedInfo =
      preservedCount > 0
        ? ` (${preservedCount} kolom yang sudah diisi tetap dipertahankan)`
        : ''

    setNotice(
      allOk
        ? {
            tone: 'success',
            text: `Berhasil menyalin & menyimpan ${traitsToPersist.length} aksi dari ${formatDateShort(previousDate)}${preservedInfo}.`,
          }
        : {
            tone: 'error',
            text: 'Sebagian aksi gagal disimpan ke server. Periksa status lalu klik Simpan Checklist untuk mencoba lagi.',
          }
    )
  }

  async function handleSaveChecklist() {
    if (!activeDate) return
    // Cancel pending timers for active date and save all relevant traits immediately
    for (const traitMeta of CHARACTER_TRAITS) {
      const key = getTraitCompositeKey(activeDate, traitMeta.key)
      const timer = traitTimersRef.current.get(key)
      if (timer) {
        clearTimeout(timer)
        traitTimersRef.current.delete(key)
      }
      pendingTraitRef.current.delete(key)
    }

    const currentDraft = getCurrentDraftForDate(activeDate)
    const existingServerTraits = new Set(
      (habitsByDateRef.current[activeDate] ?? []).map((l) => l.trait)
    )

    const targets = CHARACTER_TRAITS.filter((t) => {
      const entry = currentDraft[t.key]
      return (
        entry.completed ||
        entry.actionNote.trim().length > 0 ||
        existingServerTraits.has(t.key)
      )
    })

    if (targets.length === 0) {
      setNotice({
        tone: 'info',
        text: 'Centang atau tulis minimal satu tindakan nyata nilai karakter sebelum menyimpan.',
      })
      return
    }

    setIsSavingChecklist(true)
    const results = await Promise.all(
      targets.map((t) => {
        const entry = currentDraft[t.key]
        const key = getTraitCompositeKey(activeDate, t.key)
        const nextRev = (traitRevRef.current.get(key) ?? 0) + 1
        traitRevRef.current.set(key, nextRev)
        return persistHabit(
          activeDate,
          t.key,
          entry.completed,
          entry.actionNote,
          nextRev
        )
      })
    )
    setIsSavingChecklist(false)

    const allOk = results.every(Boolean)
    setNotice(
      allOk
        ? {
            tone: 'success',
            text: `Checklist 9 Nilai Karakter untuk ${formatDateShort(activeDate)} tersimpan ke server.`,
          }
        : {
            tone: 'error',
            text: 'Sebagian item checklist gagal disimpan ke server. Silakan coba lagi.',
          }
    )
  }

  if (isLoading) {
    return <MindfulnessSkeleton />
  }

  if (unauthorized) {
    return (
      <section className="rounded-2xl border border-stone-200/90 bg-white p-6 text-center shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-8">
        <span className="inline-flex items-center rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800/60">
          Autentikasi Diperlukan (401)
        </span>
        <h1 className="mt-3 text-xl font-semibold text-zinc-900 dark:text-zinc-50">
          Masuk untuk Membuka Jurnal Karakter &amp; Mindfulness
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-zinc-600 dark:text-zinc-400">
          Morning Intention, checklist 9 nilai karakter, dan streak harian tersimpan di server. Masuk atau aktifkan Mode Demo untuk melanjutkan.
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

  if (loadError || !activeDate) {
    return (
      <section
        role="alert"
        className="rounded-2xl border border-rose-200 bg-rose-50/70 p-6 text-center shadow-xs dark:border-rose-900/60 dark:bg-rose-950/30 sm:p-8"
      >
        <h1 className="text-lg font-semibold text-rose-900 dark:text-rose-200">
          Gagal Memuat Jurnal Mindfulness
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

  const isViewingToday = activeDate === today

  return (
    <div ref={topAnchorRef} className="space-y-6">
      {/* Header & Navigasi Tanggal */}
      <header className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/60">
                Modul Karakter &amp; Mindfulness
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
              Jurnal Karakter &amp; Mindfulness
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

      {/* Banner Sesi Berakhir atau Error */}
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

      {/* Workspace Utama: Morning Intention + Checklist 9 Nilai Karakter */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <MorningIntentionCard
            key={`intention-${activeDate}-${formRevision}`}
            selectedDate={activeDate}
            isToday={isViewingToday}
            savedIntention={savedIntention}
            isSaving={isSavingIntention}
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
            isLoadingDay={isLoadingDay}
            isCopying={isCopying}
            isSavingChecklist={isSavingChecklist}
            onToggleTrait={handleToggleTrait}
            onChangeActionNote={handleChangeActionNote}
            onBlurActionNote={(trait) => flushTraitKey(activeDate, trait)}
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
      />

      {/* Footer Info Sinkronisasi */}
      <footer className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-white/80 px-5 py-3.5 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-400">
        <p>
          Tersambung ke REST API{' '}
          <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            /api/mindfulness/intentions
          </code>{' '}
          &amp;{' '}
          <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            /api/mindfulness/habits
          </code>
          .
        </p>

        <button
          type="button"
          onClick={handleRetryLoad}
          className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 transition hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
        >
          Muat Ulang Data
        </button>
      </footer>
    </div>
  )
}
