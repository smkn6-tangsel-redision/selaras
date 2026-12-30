import {
  type DateString,
  type PeriodKey,
  type PeriodicReflection,
  type ReflectionPeriodType,
  type SelfGrowthDailyLog,
  type SelfGrowthFocusItem,
} from '@/types'
import {
  addDays,
  getISOWeekKey,
  getLastNDates,
  getMonthKey,
} from '@/lib/dates'

export const SELF_GROWTH_STORAGE_KEY = 'selaras:self-growth:v1'

export interface SelfGrowthLocalStore {
  dailyLogs: SelfGrowthDailyLog[]
  periodicReflections: PeriodicReflection[]
}

export interface DailyDraftInput {
  morningPages: string
  futureSelfVisualization: string
  focusItems: SelfGrowthFocusItem[]
  emotionReflection: string
  gratitudeClosing: string
}

export interface PeriodicDraftInput {
  growthSummary: string
  emotionalLessons: string
  skillProgress: string
  nextPeriodTarget: string
}

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const

const INDONESIAN_SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const

const INDONESIAN_WEEKDAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const

function formatUtcDate(date: Date): DateString {
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getIsoWeeksInYear(year: number): number {
  // Tahun ISO memiliki 53 minggu jika 28 Desember berada di minggu ke-53
  return getISOWeekKey(`${year}-12-28`).endsWith('-W53') ? 53 : 52
}

export function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const utc = new Date(Date.UTC(y, m - 1, d))
  return (
    utc.getUTCFullYear() === y &&
    utc.getUTCMonth() === m - 1 &&
    utc.getUTCDate() === d
  )
}

export function isValidWeekKey(value: string): boolean {
  const match = /^(\d{4})-W(0[1-9]|[1-4]\d|5[0-3])$/.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const week = Number(match[2])
  return week <= getIsoWeeksInYear(year)
}

export function isValidMonthKey(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

export function formatDateLong(dateStr: DateString): string {
  if (!isValidDateString(dateStr)) return dateStr
  const [y, m, d] = dateStr.split('-').map(Number)
  const utc = new Date(Date.UTC(y, m - 1, d))
  const weekday = INDONESIAN_WEEKDAYS[utc.getUTCDay()]
  const monthName = INDONESIAN_MONTHS[m - 1] ?? ''
  return `${weekday}, ${d} ${monthName} ${y}`
}

export function formatDateShort(dateStr: DateString): string {
  if (!isValidDateString(dateStr)) return dateStr
  const [y, m, d] = dateStr.split('-').map(Number)
  const monthName = INDONESIAN_SHORT_MONTHS[m - 1] ?? ''
  return `${d} ${monthName} ${y}`
}

export function formatMonthLabel(monthKey: PeriodKey): string {
  if (!isValidMonthKey(monthKey)) return monthKey
  const [y, m] = monthKey.split('-').map(Number)
  return `${INDONESIAN_MONTHS[m - 1] ?? ''} ${y}`
}

/** Mengembalikan tanggal Senin ("YYYY-MM-DD") untuk kunci ISO week "YYYY-Www". */
export function getISOWeekStartDate(weekKey: PeriodKey): DateString | null {
  if (!isValidWeekKey(weekKey)) return null
  const [yearStr, weekPart] = weekKey.split('-W')
  const isoYear = Number(yearStr)
  const weekNo = Number(weekPart)

  const jan4 = new Date(Date.UTC(isoYear, 0, 4))
  const jan4Day = jan4.getUTCDay() || 7
  const week1Monday = new Date(Date.UTC(isoYear, 0, 4 + (1 - jan4Day)))
  const targetMonday = new Date(
    week1Monday.getTime() + (weekNo - 1) * 7 * 86_400_000
  )
  return formatUtcDate(targetMonday)
}

export function getISOWeekRange(
  weekKey: PeriodKey
): { start: DateString; end: DateString } | null {
  const start = getISOWeekStartDate(weekKey)
  if (!start) return null
  return { start, end: addDays(start, 6) }
}

export function shiftISOWeekKey(weekKey: PeriodKey, deltaWeeks: number): PeriodKey {
  const start = getISOWeekStartDate(weekKey)
  if (!start) return weekKey
  return getISOWeekKey(addDays(start, deltaWeeks * 7))
}

export function shiftMonthKey(monthKey: PeriodKey, deltaMonths: number): PeriodKey {
  if (!isValidMonthKey(monthKey)) return monthKey
  const [y, m] = monthKey.split('-').map(Number)
  const utc = new Date(Date.UTC(y, m - 1 + deltaMonths, 1))
  return getMonthKey(formatUtcDate(utc))
}

export function formatWeekRangeLabel(weekKey: PeriodKey): string {
  const range = getISOWeekRange(weekKey)
  if (!range) return weekKey
  return `${formatDateShort(range.start)} – ${formatDateShort(range.end)}`
}

export function createClientId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function createEmptyStore(): SelfGrowthLocalStore {
  return {
    dailyLogs: [],
    periodicReflections: [],
  }
}

export function createDefaultFocusItems(
  seedPrefix = 'focus'
): SelfGrowthFocusItem[] {
  return [1, 2, 3].map((order) => ({
    id: `${seedPrefix}-${order}`,
    order,
    text: '',
    isDone: false,
  }))
}

export function normalizeFocusItems(
  items: SelfGrowthFocusItem[] | undefined,
  seedPrefix = 'focus'
): SelfGrowthFocusItem[] {
  const byOrder = new Map<number, SelfGrowthFocusItem>()
  if (Array.isArray(items)) {
    for (const item of items) {
      if (item.order >= 1 && item.order <= 3) {
        byOrder.set(item.order, item)
      }
    }
  }
  return [1, 2, 3].map((order) => {
    const existing = byOrder.get(order)
    return existing
      ? {
          id: existing.id,
          order,
          text: existing.text,
          isDone: existing.isDone,
        }
      : {
          id: `${seedPrefix}-${order}`,
          order,
          text: '',
          isDone: false,
        }
  })
}

export function createEmptyDailyDraft(date: DateString): DailyDraftInput {
  return {
    morningPages: '',
    futureSelfVisualization: '',
    focusItems: createDefaultFocusItems(`draft-${date || 'new'}`),
    emotionReflection: '',
    gratitudeClosing: '',
  }
}

export function createEmptyPeriodicDraft(): PeriodicDraftInput {
  return {
    growthSummary: '',
    emotionalLessons: '',
    skillProgress: '',
    nextPeriodTarget: '',
  }
}

function isFocusItemRecord(item: unknown): item is SelfGrowthFocusItem {
  if (!item || typeof item !== 'object') return false
  const record = item as Record<string, unknown>
  return (
    typeof record.id === 'string' &&
    typeof record.order === 'number' &&
    Number.isInteger(record.order) &&
    record.order >= 1 &&
    record.order <= 3 &&
    typeof record.text === 'string' &&
    typeof record.isDone === 'boolean'
  )
}

function isDailyLogRecord(item: unknown): item is SelfGrowthDailyLog {
  if (!item || typeof item !== 'object') return false
  const record = item as Record<string, unknown>
  return (
    typeof record.id === 'string' &&
    typeof record.date === 'string' &&
    isValidDateString(record.date) &&
    typeof record.morningPages === 'string' &&
    typeof record.futureSelfVisualization === 'string' &&
    Array.isArray(record.focusItems) &&
    record.focusItems.every(isFocusItemRecord) &&
    typeof record.emotionReflection === 'string' &&
    typeof record.gratitudeClosing === 'string' &&
    typeof record.createdAt === 'string' &&
    typeof record.updatedAt === 'string'
  )
}

function isPeriodicReflectionRecord(item: unknown): item is PeriodicReflection {
  if (!item || typeof item !== 'object') return false
  const record = item as Record<string, unknown>
  const validType =
    record.periodType === 'WEEKLY' || record.periodType === 'MONTHLY'
  if (!validType || typeof record.periodKey !== 'string') return false

  const validKey =
    record.periodType === 'WEEKLY'
      ? isValidWeekKey(record.periodKey)
      : isValidMonthKey(record.periodKey)

  return (
    validKey &&
    typeof record.id === 'string' &&
    typeof record.growthSummary === 'string' &&
    typeof record.emotionalLessons === 'string' &&
    typeof record.skillProgress === 'string' &&
    typeof record.nextPeriodTarget === 'string' &&
    typeof record.createdAt === 'string' &&
    typeof record.updatedAt === 'string'
  )
}

function dedupeByKey<T extends { updatedAt: string }>(
  items: T[],
  getKey: (item: T) => string
): T[] {
  const map = new Map<string, T>()
  for (const item of items) {
    const key = getKey(item)
    const prev = map.get(key)
    if (!prev || item.updatedAt.localeCompare(prev.updatedAt) >= 0) {
      map.set(key, item)
    }
  }
  return Array.from(map.values())
}

export function readSelfGrowthStore(): SelfGrowthLocalStore {
  if (typeof window === 'undefined') return createEmptyStore()
  try {
    const raw = window.localStorage.getItem(SELF_GROWTH_STORAGE_KEY)
    if (!raw) return createEmptyStore()
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return createEmptyStore()
    const obj = parsed as Record<string, unknown>
    const dailyLogs = Array.isArray(obj.dailyLogs)
      ? dedupeByKey(
          obj.dailyLogs.filter(isDailyLogRecord).map((log) => ({
            ...log,
            focusItems: normalizeFocusItems(log.focusItems, log.id),
          })),
          (log) => log.date
        )
      : []
    const periodicReflections = Array.isArray(obj.periodicReflections)
      ? dedupeByKey(
          obj.periodicReflections.filter(isPeriodicReflectionRecord),
          (r) => `${r.periodType}|${r.periodKey}`
        )
      : []
    return { dailyLogs, periodicReflections }
  } catch {
    return createEmptyStore()
  }
}

export function writeSelfGrowthStore(store: SelfGrowthLocalStore): boolean {
  if (typeof window === 'undefined') return false
  try {
    window.localStorage.setItem(SELF_GROWTH_STORAGE_KEY, JSON.stringify(store))
    return true
  } catch {
    return false
  }
}

export function getDailyLogByDate(
  store: SelfGrowthLocalStore,
  date: DateString
): SelfGrowthDailyLog | null {
  return store.dailyLogs.find((log) => log.date === date) ?? null
}

export function getPeriodicReflection(
  store: SelfGrowthLocalStore,
  periodType: ReflectionPeriodType,
  periodKey: PeriodKey
): PeriodicReflection | null {
  return (
    store.periodicReflections.find(
      (r) => r.periodType === periodType && r.periodKey === periodKey
    ) ?? null
  )
}

export function hasDailyContent(input: DailyDraftInput): boolean {
  return (
    input.morningPages.trim().length > 0 ||
    input.futureSelfVisualization.trim().length > 0 ||
    input.emotionReflection.trim().length > 0 ||
    input.gratitudeClosing.trim().length > 0 ||
    input.focusItems.some((item) => item.text.trim().length > 0 || item.isDone)
  )
}

export function hasPeriodicContent(input: PeriodicDraftInput): boolean {
  return (
    input.growthSummary.trim().length > 0 ||
    input.emotionalLessons.trim().length > 0 ||
    input.skillProgress.trim().length > 0 ||
    input.nextPeriodTarget.trim().length > 0
  )
}

export function countFilledDailySections(log: DailyDraftInput): number {
  let count = 0
  if (log.morningPages.trim().length > 0) count += 1
  if (log.futureSelfVisualization.trim().length > 0) count += 1
  if (log.focusItems.some((item) => item.text.trim().length > 0 || item.isDone)) {
    count += 1
  }
  if (log.emotionReflection.trim().length > 0) count += 1
  if (log.gratitudeClosing.trim().length > 0) count += 1
  return count
}

export function countWords(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).length
}

export function upsertDailyLogInStore(
  store: SelfGrowthLocalStore,
  date: DateString,
  input: DailyDraftInput,
  nowIso: string
): SelfGrowthLocalStore {
  const existing = getDailyLogByDate(store, date)

  if (!hasDailyContent(input)) {
    if (!existing) return store
    return {
      ...store,
      dailyLogs: store.dailyLogs.filter((log) => log.date !== date),
    }
  }

  const baseId = existing?.id ?? createClientId('sg-day')
  const normalizedItems = normalizeFocusItems(input.focusItems, `${baseId}-f`).map(
    (item) => ({
      ...item,
      id: item.id.startsWith('draft-') ? `${baseId}-f-${item.order}` : item.id,
    })
  )

  const nextLog: SelfGrowthDailyLog = existing
    ? {
        ...existing,
        morningPages: input.morningPages,
        futureSelfVisualization: input.futureSelfVisualization,
        focusItems: normalizedItems,
        emotionReflection: input.emotionReflection,
        gratitudeClosing: input.gratitudeClosing,
        updatedAt: nowIso,
      }
    : {
        id: baseId,
        date,
        morningPages: input.morningPages,
        futureSelfVisualization: input.futureSelfVisualization,
        focusItems: normalizedItems,
        emotionReflection: input.emotionReflection,
        gratitudeClosing: input.gratitudeClosing,
        createdAt: nowIso,
        updatedAt: nowIso,
      }

  const remaining = store.dailyLogs.filter((log) => log.date !== date)
  return {
    ...store,
    dailyLogs: [...remaining, nextLog].sort((a, b) =>
      b.date.localeCompare(a.date)
    ),
  }
}

export function deleteDailyLogFromStore(
  store: SelfGrowthLocalStore,
  date: DateString
): SelfGrowthLocalStore {
  return {
    ...store,
    dailyLogs: store.dailyLogs.filter((log) => log.date !== date),
  }
}

export function upsertPeriodicReflectionInStore(
  store: SelfGrowthLocalStore,
  periodType: ReflectionPeriodType,
  periodKey: PeriodKey,
  input: PeriodicDraftInput,
  nowIso: string
): SelfGrowthLocalStore {
  const existing = getPeriodicReflection(store, periodType, periodKey)

  if (!hasPeriodicContent(input)) {
    if (!existing) return store
    return {
      ...store,
      periodicReflections: store.periodicReflections.filter(
        (r) => !(r.periodType === periodType && r.periodKey === periodKey)
      ),
    }
  }

  const nextReflection: PeriodicReflection = existing
    ? {
        ...existing,
        growthSummary: input.growthSummary,
        emotionalLessons: input.emotionalLessons,
        skillProgress: input.skillProgress,
        nextPeriodTarget: input.nextPeriodTarget,
        updatedAt: nowIso,
      }
    : {
        id: createClientId('sg-per'),
        periodType,
        periodKey,
        growthSummary: input.growthSummary,
        emotionalLessons: input.emotionalLessons,
        skillProgress: input.skillProgress,
        nextPeriodTarget: input.nextPeriodTarget,
        createdAt: nowIso,
        updatedAt: nowIso,
      }

  const remaining = store.periodicReflections.filter(
    (r) => !(r.periodType === periodType && r.periodKey === periodKey)
  )
  return {
    ...store,
    periodicReflections: [...remaining, nextReflection].sort((a, b) =>
      b.periodKey.localeCompare(a.periodKey)
    ),
  }
}

export function deletePeriodicReflectionFromStore(
  store: SelfGrowthLocalStore,
  periodType: ReflectionPeriodType,
  periodKey: PeriodKey
): SelfGrowthLocalStore {
  return {
    ...store,
    periodicReflections: store.periodicReflections.filter(
      (r) => !(r.periodType === periodType && r.periodKey === periodKey)
    ),
  }
}

export function computePeriodDailyStats(
  dailyLogs: SelfGrowthDailyLog[],
  periodType: ReflectionPeriodType,
  periodKey: PeriodKey
): { daysLogged: number; focusCompleted: number; focusTotal: number } {
  let daysLogged = 0
  let focusCompleted = 0
  let focusTotal = 0

  for (const log of dailyLogs) {
    const matches =
      periodType === 'WEEKLY'
        ? getISOWeekKey(log.date) === periodKey
        : getMonthKey(log.date) === periodKey

    if (!matches) continue
    daysLogged += 1
    for (const item of log.focusItems) {
      if (item.text.trim().length > 0) {
        focusTotal += 1
        if (item.isDone) focusCompleted += 1
      }
    }
  }

  return { daysLogged, focusCompleted, focusTotal }
}

export function buildSampleSelfGrowthStore(
  today: DateString,
  nowIso: string
): SelfGrowthLocalStore {
  const dates = getLastNDates(7, today)
  const focusTemplates = [
    'Selesaikan 1 modul prioritas dengan blok fokus 60 menit',
    'Review progres catatan harian & beri umpan balik jujur',
    'Jalan sore 15 menit tanpa gawai untuk menenangkan pikiran',
  ]

  const dailyLogs: SelfGrowthDailyLog[] = dates.map((date, idx) => {
    const isToday = idx === dates.length - 1
    const id = `demo-sg-${date}`
    return {
      id,
      date,
      morningPages:
        idx % 2 === 0
          ? 'Bangun dengan pikiran lebih jernih. Fokus menyelesaikan prioritas utama satu per satu tanpa terburu-buru.'
          : 'Mencatat hal-hal yang sempat mengganjal semalam agar kepala lebih ringan sebelum mulai bekerja.',
      futureSelfVisualization:
        'Diriku 6 bulan lagi lebih tenang menghadapi tenggat waktu, konsisten mencatat progres, dan berani menjaga batasan energi.',
      focusItems: [1, 2, 3].map((order) => ({
        id: `${id}-f-${order}`,
        order,
        text: focusTemplates[order - 1],
        isDone: isToday ? order <= 2 : (idx + order) % 4 !== 0,
      })),
      emotionReflection:
        idx % 2 === 0
          ? 'Sempat cemas soal beban tugas, tapi mereda setelah tugas dipecah menjadi langkah kecil yang realistis.'
          : 'Merasa cukup stabil meski agak lelah di sore hari; butuh jeda singkat sebelum lanjut aktivitas malam.',
      gratitudeClosing:
        'Bersyukur atas komunikasi tim yang terbuka, waktu istirahat yang cukup, dan progres kecil hari ini.',
      createdAt: nowIso,
      updatedAt: nowIso,
    }
  })

  const currentWeek = getISOWeekKey(today)
  const prevWeek = getISOWeekKey(addDays(today, -7))
  const currentMonth = getMonthKey(today)
  const prevMonth = shiftMonthKey(currentMonth, -1)

  const periodicReflections: PeriodicReflection[] = [
    {
      id: `demo-sg-w-${currentWeek}`,
      periodType: 'WEEKLY',
      periodKey: currentWeek,
      growthSummary:
        'Mulai konsisten menuliskan Morning Pages dan memecah target besar menjadi 3 fokus harian.',
      emotionalLessons:
        'Saat rasa cemas muncul di pagi hari, menuliskannya selama 5 menit membuat keputusan jauh lebih jernih.',
      skillProgress:
        'Lebih disiplin menjaga blok fokus 60 menit dan rutin meninjau progres akhir hari.',
      nextPeriodTarget:
        'Menjaga kebiasaan menulis refleksi 5-in-1 minimal 5 hari dalam minggu depan.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: `demo-sg-w-${prevWeek}`,
      periodType: 'WEEKLY',
      periodKey: prevWeek,
      growthSummary:
        'Berhasil menyusun ulang rutinitas pagi sehingga tidak langsung membuka media sosial saat bangun.',
      emotionalLessons:
        'Menyadari bahwa kelelahan sering berasal dari terlalu banyak berpindah tugas sekaligus.',
      skillProgress:
        'Semakin terbiasa menyusun 3 prioritas realistis setiap pagi.',
      nextPeriodTarget:
        'Memperdalam refleksi emosi di sore hari sebelum menutup aktivitas.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: `demo-sg-m-${currentMonth}`,
      periodType: 'MONTHLY',
      periodKey: currentMonth,
      growthSummary:
        'Dari pikiran yang mudah terpencar menjadi alur harian yang lebih tenang dan terukur.',
      emotionalLessons:
        'Konsistensi kecil setiap hari jauh lebih berdampak daripada mengejar kesempurnaan sesekali.',
      skillProgress:
        'Meningkat dalam manajemen fokus, regulasi emosi, dan evaluasi diri berkala.',
      nextPeriodTarget:
        'Mempertahankan ritual penutup hari dan meninjau target bulanan setiap akhir pekan.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: `demo-sg-m-${prevMonth}`,
      periodType: 'MONTHLY',
      periodKey: prevMonth,
      growthSummary:
        'Mulai membangun fondasi refleksi harian meski masih ada beberapa hari yang terlewat.',
      emotionalLessons:
        'Tidak perlu menyalahkan diri saat terlewat satu hari; cukup lanjutkan lagi esok paginya.',
      skillProgress:
        'Belajar mengenali pola pemicu stres dan kapan perlu mengambil jeda.',
      nextPeriodTarget:
        'Menjadikan 3 fokus utama sebagai kompas harian sebelum mengecek pesan masuk.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ]

  return {
    dailyLogs: dailyLogs.sort((a, b) => b.date.localeCompare(a.date)),
    periodicReflections: periodicReflections.sort((a, b) =>
      b.periodKey.localeCompare(a.periodKey)
    ),
  }
}
