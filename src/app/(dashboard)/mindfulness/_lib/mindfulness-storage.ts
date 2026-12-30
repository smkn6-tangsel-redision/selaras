import {
  CHARACTER_TRAITS,
  type ApiErrorResponse,
  type ApiResponse,
  type CharacterHabitLog,
  type CharacterTrait,
  type DateString,
  type MorningIntention,
} from '@/types'

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

export type ApiResult<T> =
  | { ok: true; data: T; message?: string }
  | {
      ok: false
      unauthorized: boolean
      message: string
      details?: Partial<Record<string, string[]>>
    }

export interface DailyHabitDraft {
  completed: boolean
  actionNote: string
}

export type DailyTraitDraftMap = Record<CharacterTrait, DailyHabitDraft>

export interface MindfulnessHistoryEntry {
  date: DateString
  intention: MorningIntention | null
  logs: CharacterHabitLog[]
  completedCount: number
  notesCount: number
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

export const TRAIT_GUIDES: Record<
  CharacterTrait,
  { prompt: string; placeholder: string }
> = {
  DISCIPLINE: {
    prompt: 'Menepati jadwal & komitmen kecil tanpa menunda.',
    placeholder: 'Mis. Mulai blok fokus jam 08.30 tanpa buka media sosial',
  },
  EMPATHY: {
    prompt: 'Hadir memahami perasaan dan sudut pandang orang lain.',
    placeholder: 'Mis. Menanyakan kabar rekan yang terlihat kelelahan',
  },
  PATIENCE: {
    prompt: 'Tetap tenang saat proses lambat atau menghadapi kendala.',
    placeholder: 'Mis. Menarik napas 3 kali sebelum membalas pesan yang memicu emosi',
  },
  HONESTY: {
    prompt: 'Jujur pada diri sendiri dan terbuka dalam komunikasi.',
    placeholder: 'Mis. Menyampaikan progres apa adanya tanpa melebih-lebihkan',
  },
  FOCUS: {
    prompt: 'Mengerjakan satu hal penting secara utuh sebelum berpindah.',
    placeholder: 'Mis. Menaruh HP di luar jangkauan selama 45 menit kerja mendalam',
  },
  GRATITUDE: {
    prompt: 'Menyadari hal-hal kecil yang layak disyukuri hari ini.',
    placeholder: 'Mis. Mengucapkan terima kasih tulus ke orang yang membantu hari ini',
  },
  RESILIENCE: {
    prompt: 'Bangkit kembali dengan tenang setelah mengalami hambatan.',
    placeholder: 'Mis. Mencari alternatif solusi setelah pendekatan pertama gagal',
  },
  HUMILITY: {
    prompt: 'Terbuka menerima masukan dan mau belajar hal baru.',
    placeholder: 'Mis. Menerima saran perbaikan tanpa bersikap defensif',
  },
  RESPONSIBILITY: {
    prompt: 'Menuntaskan amanah dan mengakui dampak dari tindakan sendiri.',
    placeholder: 'Mis. Membereskan dokumentasi dan merapikan tugas sebelum tenggat',
  },
}

export const QUOTE_PRESETS: ReadonlyArray<string> = [
  'Konsistensi kecil yang jujur mengalahkan ambisi besar yang hanya sesekali.',
  'Tenang dalam merespons adalah bentuk kekuatan yang paling tahan lama.',
  'Selesaikan satu hal dengan utuh sebelum mengejar hal berikutnya.',
  'Jaga energimu seperti menjaga waktu — keduanya sama-sama terbatas.',
]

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

/** Memformat "YYYY-MM-DD" ke bahasa Indonesia secara deterministik (bebas geser timezone). */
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

export function formatTimeShort(date: Date): string {
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

export function createEmptyDailyDraftMap(): DailyTraitDraftMap {
  return {
    DISCIPLINE: { completed: false, actionNote: '' },
    EMPATHY: { completed: false, actionNote: '' },
    PATIENCE: { completed: false, actionNote: '' },
    HONESTY: { completed: false, actionNote: '' },
    FOCUS: { completed: false, actionNote: '' },
    GRATITUDE: { completed: false, actionNote: '' },
    RESILIENCE: { completed: false, actionNote: '' },
    HUMILITY: { completed: false, actionNote: '' },
    RESPONSIBILITY: { completed: false, actionNote: '' },
  }
}

export function createEmptyStreaksMap(): Record<CharacterTrait, number> {
  return {
    DISCIPLINE: 0,
    EMPATHY: 0,
    PATIENCE: 0,
    HONESTY: 0,
    FOCUS: 0,
    GRATITUDE: 0,
    RESILIENCE: 0,
    HUMILITY: 0,
    RESPONSIBILITY: 0,
  }
}

export function logsToDraftMap(logs: CharacterHabitLog[]): DailyTraitDraftMap {
  const draft = createEmptyDailyDraftMap()
  for (const log of logs) {
    draft[log.trait] = {
      completed: log.completed,
      actionNote: log.actionNote,
    }
  }
  return draft
}

/**
 * Menggabungkan streak dari respons server tanggal aktif dan tanggal kemarin.
 * Jika suatu trait belum punya baris log pada tanggal aktif, streak mewarisi
 * `currentStreak` kemarin hanya bila kemarin `completed === true` (selaras
 * dengan `computeStreak` di server).
 */
export function computeStreaksFromServerLogs(
  dayLogs: CharacterHabitLog[],
  prevLogs: CharacterHabitLog[]
): Record<CharacterTrait, number> {
  const result = createEmptyStreaksMap()
  const dayByTrait = new Map<CharacterTrait, CharacterHabitLog>()
  for (const log of dayLogs) {
    dayByTrait.set(log.trait, log)
  }
  const prevByTrait = new Map<CharacterTrait, CharacterHabitLog>()
  for (const log of prevLogs) {
    prevByTrait.set(log.trait, log)
  }

  for (const traitMeta of CHARACTER_TRAITS) {
    const dayLog = dayByTrait.get(traitMeta.key)
    if (dayLog && typeof dayLog.currentStreak === 'number') {
      result[traitMeta.key] = dayLog.currentStreak
      continue
    }
    const prevLog = prevByTrait.get(traitMeta.key)
    if (
      prevLog &&
      prevLog.completed &&
      typeof prevLog.currentStreak === 'number'
    ) {
      result[traitMeta.key] = prevLog.currentStreak
    }
  }

  return result
}

export function hasIntentionContent(intention: MorningIntention | null): boolean {
  if (!intention) return false
  return (
    intention.quoteOrPrinciple.trim().length > 0 ||
    intention.morningNote.trim().length > 0 ||
    intention.concreteApplication.trim().length > 0
  )
}

export function buildHistoryEntries(
  morningIntentions: MorningIntention[],
  habitsByDate: Record<DateString, CharacterHabitLog[]>
): MindfulnessHistoryEntry[] {
  const byDate = new Map<
    DateString,
    { intention: MorningIntention | null; logs: CharacterHabitLog[] }
  >()

  for (const intention of morningIntentions) {
    if (!hasIntentionContent(intention)) continue
    const bucket = byDate.get(intention.date) ?? { intention: null, logs: [] }
    bucket.intention = intention
    byDate.set(intention.date, bucket)
  }

  for (const logs of Object.values(habitsByDate)) {
    for (const log of logs) {
      if (!log.completed && log.actionNote.trim().length === 0) continue
      const bucket = byDate.get(log.date) ?? { intention: null, logs: [] }
      bucket.logs.push(log)
      byDate.set(log.date, bucket)
    }
  }

  const traitOrder = new Map<CharacterTrait, number>(
    CHARACTER_TRAITS.map((t, index) => [t.key, index])
  )

  const entries: MindfulnessHistoryEntry[] = []
  for (const [date, bucket] of byDate.entries()) {
    const sortedLogs = [...bucket.logs].sort(
      (a, b) => (traitOrder.get(a.trait) ?? 0) - (traitOrder.get(b.trait) ?? 0)
    )
    const completedCount = sortedLogs.filter((l) => l.completed).length
    const notesCount = sortedLogs.filter((l) => l.actionNote.trim().length > 0).length
    entries.push({
      date,
      intention: bucket.intention,
      logs: sortedLogs,
      completedCount,
      notesCount,
    })
  }

  return entries.sort((a, b) => b.date.localeCompare(a.date))
}

export function filterHistoryEntries(
  entries: MindfulnessHistoryEntry[],
  query: string,
  traitFilter: CharacterTrait | 'ALL',
  scopeFilter: 'ALL' | 'WITH_INTENTION' | 'COMPLETED_ONLY'
): MindfulnessHistoryEntry[] {
  const normalizedQuery = query.trim().toLowerCase()
  const traitLabelMap = new Map<CharacterTrait, string>(
    CHARACTER_TRAITS.map((t) => [t.key, `${t.label} ${t.shortLabel}`.toLowerCase()])
  )

  return entries.filter((entry) => {
    if (scopeFilter === 'WITH_INTENTION' && !entry.intention) {
      return false
    }
    if (scopeFilter === 'COMPLETED_ONLY' && entry.completedCount === 0) {
      return false
    }

    if (traitFilter !== 'ALL') {
      const hasTrait = entry.logs.some(
        (log) =>
          log.trait === traitFilter &&
          (log.completed || log.actionNote.trim().length > 0)
      )
      if (!hasTrait) return false
    }

    if (!normalizedQuery) return true

    const searchableParts: string[] = [
      entry.date.toLowerCase(),
      formatDateLong(entry.date).toLowerCase(),
      formatDateShort(entry.date).toLowerCase(),
    ]

    if (entry.intention) {
      searchableParts.push(
        entry.intention.quoteOrPrinciple.toLowerCase(),
        entry.intention.morningNote.toLowerCase(),
        entry.intention.concreteApplication.toLowerCase()
      )
    }

    for (const log of entry.logs) {
      if (log.completed || log.actionNote.trim().length > 0) {
        searchableParts.push(
          log.actionNote.toLowerCase(),
          traitLabelMap.get(log.trait) ?? ''
        )
      }
    }

    return searchableParts.some((part) => part.includes(normalizedQuery))
  })
}

// -----------------------------------------------------------------------------
// REST API Client (/api/mindfulness/intentions & /api/mindfulness/habits)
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
        : {
            code: 'INTERNAL_ERROR' as const,
            message: `Permintaan gagal (HTTP ${response.status}).`,
          }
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

export async function fetchMorningIntentions(
  signal?: AbortSignal
): Promise<ApiResult<MorningIntention[]>> {
  return requestJson<MorningIntention[]>('/api/mindfulness/intentions', {
    method: 'GET',
    signal,
  })
}

export async function saveMorningIntention(input: {
  date: DateString
  quoteOrPrinciple: string
  morningNote: string
  concreteApplication: string
}): Promise<ApiResult<MorningIntention>> {
  return requestJson<MorningIntention>('/api/mindfulness/intentions', {
    method: 'PUT',
    body: JSON.stringify(input),
  })
}

export async function fetchCharacterHabits(
  date: DateString,
  options?: { copyFrom?: DateString; signal?: AbortSignal }
): Promise<ApiResult<CharacterHabitLog[]>> {
  const params = new URLSearchParams({ date })
  if (options?.copyFrom) {
    params.set('copyFrom', options.copyFrom)
  }
  return requestJson<CharacterHabitLog[]>(
    `/api/mindfulness/habits?${params.toString()}`,
    {
      method: 'GET',
      signal: options?.signal,
    }
  )
}

export async function saveCharacterHabit(input: {
  date: DateString
  trait: CharacterTrait
  completed: boolean
  actionNote: string
}): Promise<ApiResult<CharacterHabitLog>> {
  return requestJson<CharacterHabitLog>('/api/mindfulness/habits', {
    method: 'PUT',
    body: JSON.stringify(input),
  })
}
