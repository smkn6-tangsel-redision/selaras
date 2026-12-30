import {
  type ApiErrorResponse,
  type ApiResponse,
  type DateString,
  type PeriodKey,
  type PeriodicReflection,
  type ReflectionPeriodType,
  type SelfGrowthDailyLog,
  type SelfGrowthFocusItem,
} from '@/types'
import { addDays, getISOWeekKey, getMonthKey } from '@/lib/dates'

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

export type ApiResult<T> =
  | { ok: true; data: T; message?: string }
  | {
      ok: false
      unauthorized: boolean
      message: string
      details?: Partial<Record<string, string[]>>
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

export function formatTimeShort(date: Date): string {
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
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

export function dailyLogToDraft(log: SelfGrowthDailyLog): DailyDraftInput {
  return {
    morningPages: log.morningPages,
    futureSelfVisualization: log.futureSelfVisualization,
    focusItems: normalizeFocusItems(log.focusItems, log.id),
    emotionReflection: log.emotionReflection,
    gratitudeClosing: log.gratitudeClosing,
  }
}

export function periodicReflectionToDraft(
  reflection: PeriodicReflection
): PeriodicDraftInput {
  return {
    growthSummary: reflection.growthSummary,
    emotionalLessons: reflection.emotionalLessons,
    skillProgress: reflection.skillProgress,
    nextPeriodTarget: reflection.nextPeriodTarget,
  }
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

export function computePeriodDailyStats(
  dailyLogs: SelfGrowthDailyLog[],
  periodType: ReflectionPeriodType,
  periodKey: PeriodKey
): { daysLogged: number; focusCompleted: number; focusTotal: number } {
  let daysLogged = 0
  let focusCompleted = 0
  let focusTotal = 0

  for (const log of dailyLogs) {
    if (!hasDailyContent(dailyLogToDraft(log))) continue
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

// -----------------------------------------------------------------------------
// REST API Client (/api/self-growth/daily & /api/self-growth/reflections)
// -----------------------------------------------------------------------------

function formatApiErrorMessage(error: ApiErrorResponse['error']): string {
  if (error.details) {
    for (const messages of Object.values(error.details)) {
      if (messages && messages.length > 0 && messages[0]) {
        return messages[0]
      }
    }
  }
  return error.message || 'Terjadi kesalahan pada server.'
}

async function requestJson<T>(
  input: string,
  init?: RequestInit
): Promise<ApiResult<T>> {
  try {
    const response = await fetch(input, {
      cache: 'no-store',
      ...init,
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init?.headers ?? {}),
      },
    })

    let parsed: ApiResponse<T> | null = null
    try {
      parsed = (await response.json()) as ApiResponse<T>
    } catch {
      parsed = null
    }

    if (
      response.status === 401 ||
      (parsed && !parsed.success && parsed.error.code === 'UNAUTHORIZED')
    ) {
      return {
        ok: false,
        unauthorized: true,
        message:
          parsed && !parsed.success
            ? parsed.error.message
            : 'Sesi belum aktif. Silakan masuk terlebih dahulu.',
      }
    }

    if (!parsed) {
      return {
        ok: false,
        unauthorized: false,
        message: `Respons server tidak valid (HTTP ${response.status}).`,
      }
    }

    if (!response.ok || !parsed.success) {
      const errObj = !parsed.success
        ? parsed.error
        : { code: 'INTERNAL_ERROR' as const, message: `Permintaan gagal (HTTP ${response.status}).` }
      return {
        ok: false,
        unauthorized: false,
        message: formatApiErrorMessage(errObj),
        details: errObj.details,
      }
    }

    return {
      ok: true,
      data: parsed.data,
      message: parsed.message,
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return {
        ok: false,
        unauthorized: false,
        message: 'Permintaan dibatalkan.',
      }
    }
    return {
      ok: false,
      unauthorized: false,
      message: 'Gagal terhubung ke server. Periksa koneksi internetmu.',
    }
  }
}

export async function fetchSelfGrowthDailyLogs(
  signal?: AbortSignal
): Promise<ApiResult<SelfGrowthDailyLog[]>> {
  const result = await requestJson<SelfGrowthDailyLog[]>(
    '/api/self-growth/daily',
    { method: 'GET', signal }
  )
  if (!result.ok) return result
  return {
    ...result,
    data: result.data
      .map((log) => ({
        ...log,
        focusItems: normalizeFocusItems(log.focusItems, log.id),
      }))
      .sort((a, b) => b.date.localeCompare(a.date)),
  }
}

export async function saveSelfGrowthDailyLog(
  date: DateString,
  input: DailyDraftInput
): Promise<ApiResult<SelfGrowthDailyLog>> {
  const normalizedFocus = normalizeFocusItems(input.focusItems, `focus-${date}`).map(
    (item) => ({
      order: item.order,
      text: item.text,
      isDone: item.isDone,
    })
  )

  const result = await requestJson<SelfGrowthDailyLog>(
    '/api/self-growth/daily',
    {
      method: 'PUT',
      body: JSON.stringify({
        date,
        morningPages: input.morningPages,
        futureSelfVisualization: input.futureSelfVisualization,
        emotionReflection: input.emotionReflection,
        gratitudeClosing: input.gratitudeClosing,
        focusItems: normalizedFocus,
      }),
    }
  )
  if (!result.ok) return result
  return {
    ...result,
    data: {
      ...result.data,
      focusItems: normalizeFocusItems(result.data.focusItems, result.data.id),
    },
  }
}

export async function fetchPeriodicReflections(
  signal?: AbortSignal
): Promise<ApiResult<PeriodicReflection[]>> {
  const result = await requestJson<PeriodicReflection[]>(
    '/api/self-growth/reflections',
    { method: 'GET', signal }
  )
  if (!result.ok) return result
  return {
    ...result,
    data: [...result.data].sort((a, b) =>
      b.periodKey.localeCompare(a.periodKey)
    ),
  }
}

export async function savePeriodicReflection(
  periodType: ReflectionPeriodType,
  periodKey: PeriodKey,
  input: PeriodicDraftInput
): Promise<ApiResult<PeriodicReflection>> {
  return requestJson<PeriodicReflection>('/api/self-growth/reflections', {
    method: 'PUT',
    body: JSON.stringify({
      periodType,
      periodKey,
      growthSummary: input.growthSummary,
      emotionalLessons: input.emotionalLessons,
      skillProgress: input.skillProgress,
      nextPeriodTarget: input.nextPeriodTarget,
    }),
  })
}
