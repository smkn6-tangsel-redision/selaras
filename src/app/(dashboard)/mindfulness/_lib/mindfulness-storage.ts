import {
  CHARACTER_TRAITS,
  type CharacterHabitLog,
  type CharacterTrait,
  type DateString,
  type MorningIntention,
} from '@/types'
import { addDays, getLastNDates } from '@/lib/dates'

export const MINDFULNESS_STORAGE_KEY = 'selaras:mindfulness:v1'

export interface MindfulnessLocalStore {
  morningIntentions: MorningIntention[]
  characterHabitLogs: CharacterHabitLog[]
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

const VALID_TRAIT_SET = new Set<string>(CHARACTER_TRAITS.map((t) => t.key))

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

export function createClientId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function createEmptyStore(): MindfulnessLocalStore {
  return {
    morningIntentions: [],
    characterHabitLogs: [],
  }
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

function isMorningIntentionRecord(item: unknown): item is MorningIntention {
  if (!item || typeof item !== 'object') return false
  const record = item as Record<string, unknown>
  return (
    typeof record.id === 'string' &&
    typeof record.date === 'string' &&
    isValidDateString(record.date) &&
    typeof record.quoteOrPrinciple === 'string' &&
    typeof record.morningNote === 'string' &&
    typeof record.concreteApplication === 'string' &&
    typeof record.createdAt === 'string' &&
    typeof record.updatedAt === 'string'
  )
}

function isCharacterHabitLogRecord(item: unknown): item is CharacterHabitLog {
  if (!item || typeof item !== 'object') return false
  const record = item as Record<string, unknown>
  return (
    typeof record.id === 'string' &&
    typeof record.date === 'string' &&
    isValidDateString(record.date) &&
    typeof record.trait === 'string' &&
    VALID_TRAIT_SET.has(record.trait) &&
    typeof record.completed === 'boolean' &&
    typeof record.actionNote === 'string' &&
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

export function readMindfulnessStore(): MindfulnessLocalStore {
  if (typeof window === 'undefined') return createEmptyStore()
  try {
    const raw = window.localStorage.getItem(MINDFULNESS_STORAGE_KEY)
    if (!raw) return createEmptyStore()
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return createEmptyStore()
    const obj = parsed as Record<string, unknown>
    const morningIntentions = Array.isArray(obj.morningIntentions)
      ? dedupeByKey(
          obj.morningIntentions.filter(isMorningIntentionRecord),
          (item) => item.date
        )
      : []
    const characterHabitLogs = Array.isArray(obj.characterHabitLogs)
      ? dedupeByKey(
          obj.characterHabitLogs.filter(isCharacterHabitLogRecord),
          (log) => `${log.date}|${log.trait}`
        )
      : []
    return { morningIntentions, characterHabitLogs }
  } catch {
    return createEmptyStore()
  }
}

export function writeMindfulnessStore(store: MindfulnessLocalStore): boolean {
  if (typeof window === 'undefined') return false
  try {
    window.localStorage.setItem(MINDFULNESS_STORAGE_KEY, JSON.stringify(store))
    return true
  } catch {
    return false
  }
}

export function getIntentionByDate(
  store: MindfulnessLocalStore,
  date: DateString
): MorningIntention | null {
  return store.morningIntentions.find((item) => item.date === date) ?? null
}

export function getDailyDraftMapForDate(
  store: MindfulnessLocalStore,
  date: DateString
): DailyTraitDraftMap {
  const draft = createEmptyDailyDraftMap()
  for (const log of store.characterHabitLogs) {
    if (log.date === date) {
      draft[log.trait] = {
        completed: log.completed,
        actionNote: log.actionNote,
      }
    }
  }
  return draft
}

export function upsertMorningIntentionInStore(
  store: MindfulnessLocalStore,
  input: {
    date: DateString
    quoteOrPrinciple: string
    morningNote: string
    concreteApplication: string
  },
  nowIso: string
): MindfulnessLocalStore {
  const existing = store.morningIntentions.find((item) => item.date === input.date)
  const nextIntention: MorningIntention = existing
    ? {
        ...existing,
        quoteOrPrinciple: input.quoteOrPrinciple.trim(),
        morningNote: input.morningNote.trim(),
        concreteApplication: input.concreteApplication.trim(),
        updatedAt: nowIso,
      }
    : {
        id: createClientId('mi'),
        date: input.date,
        quoteOrPrinciple: input.quoteOrPrinciple.trim(),
        morningNote: input.morningNote.trim(),
        concreteApplication: input.concreteApplication.trim(),
        createdAt: nowIso,
        updatedAt: nowIso,
      }

  const remaining = store.morningIntentions.filter((item) => item.date !== input.date)
  return {
    ...store,
    morningIntentions: [...remaining, nextIntention],
  }
}

export function upsertTraitLogInStore(
  store: MindfulnessLocalStore,
  input: {
    date: DateString
    trait: CharacterTrait
    completed: boolean
    actionNote: string
  },
  nowIso: string
): MindfulnessLocalStore {
  const existing = store.characterHabitLogs.find(
    (log) => log.date === input.date && log.trait === input.trait
  )

  // Hapus entri kosong jika tidak dicentang dan tidak ada catatan aksi
  if (!input.completed && input.actionNote.trim() === '') {
    if (!existing) return store
    return {
      ...store,
      characterHabitLogs: store.characterHabitLogs.filter(
        (log) => !(log.date === input.date && log.trait === input.trait)
      ),
    }
  }

  const nextLog: CharacterHabitLog = existing
    ? {
        ...existing,
        completed: input.completed,
        actionNote: input.actionNote,
        updatedAt: nowIso,
      }
    : {
        id: createClientId('chl'),
        date: input.date,
        trait: input.trait,
        completed: input.completed,
        actionNote: input.actionNote,
        createdAt: nowIso,
        updatedAt: nowIso,
      }

  const remaining = store.characterHabitLogs.filter(
    (log) => !(log.date === input.date && log.trait === input.trait)
  )
  return {
    ...store,
    characterHabitLogs: [...remaining, nextLog],
  }
}

export function saveDailyDraftMapInStore(
  store: MindfulnessLocalStore,
  date: DateString,
  draftMap: DailyTraitDraftMap,
  nowIso: string
): MindfulnessLocalStore {
  let nextStore = store
  for (const traitMeta of CHARACTER_TRAITS) {
    const entry = draftMap[traitMeta.key]
    nextStore = upsertTraitLogInStore(
      nextStore,
      {
        date,
        trait: traitMeta.key,
        completed: entry.completed,
        actionNote: entry.actionNote,
      },
      nowIso
    )
  }
  return nextStore
}

/**
 * Menghitung streak aktif berturut-turut untuk setiap Nilai Karakter hingga `today`.
 * Jika hari ini belum dicentang tetapi kemarin sudah dicentang, streak tetap dihitung
 * dari kemarin agar progres tidak langsung terlihat 0 sebelum user mengisi hari ini.
 */
export function computeTraitStreaks(
  logs: CharacterHabitLog[],
  today: DateString
): Record<CharacterTrait, number> {
  const result: Record<CharacterTrait, number> = {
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

  if (!isValidDateString(today)) return result

  const completedDatesByTrait = new Map<CharacterTrait, Set<DateString>>()
  for (const traitMeta of CHARACTER_TRAITS) {
    completedDatesByTrait.set(traitMeta.key, new Set())
  }

  for (const log of logs) {
    if (log.completed && log.date <= today) {
      completedDatesByTrait.get(log.trait)?.add(log.date)
    }
  }

  const yesterday = addDays(today, -1)

  for (const traitMeta of CHARACTER_TRAITS) {
    const dates = completedDatesByTrait.get(traitMeta.key)
    if (!dates || dates.size === 0) continue

    let cursor: DateString | null = null
    if (dates.has(today)) {
      cursor = today
    } else if (dates.has(yesterday)) {
      cursor = yesterday
    }

    if (!cursor) continue

    let streak = 0
    while (dates.has(cursor)) {
      streak += 1
      cursor = addDays(cursor, -1)
    }
    result[traitMeta.key] = streak
  }

  return result
}

export interface CopyPreviousActionsResult {
  previousDate: DateString
  nextDraftMap: DailyTraitDraftMap
  copiedCount: number
  preservedCount: number
  availablePreviousCount: number
}

/**
 * Menyalin kolom `actionNote` dari hari sebelumnya ke hari target hanya pada kolom
 * yang masih kosong agar catatan yang sudah ditulis tidak tertimpa secara tidak sengaja.
 */
export function copyPreviousDayActions(
  store: MindfulnessLocalStore,
  targetDate: DateString,
  currentDraftMap: DailyTraitDraftMap
): CopyPreviousActionsResult {
  const previousDate = addDays(targetDate, -1)
  const previousLogs = store.characterHabitLogs.filter(
    (log) => log.date === previousDate && log.actionNote.trim().length > 0
  )

  const prevNoteByTrait = new Map<CharacterTrait, string>()
  for (const log of previousLogs) {
    prevNoteByTrait.set(log.trait, log.actionNote.trim())
  }

  const nextDraftMap: DailyTraitDraftMap = { ...currentDraftMap }
  let copiedCount = 0
  let preservedCount = 0

  for (const traitMeta of CHARACTER_TRAITS) {
    const trait = traitMeta.key
    const prevNote = prevNoteByTrait.get(trait)
    if (!prevNote) continue

    const currentEntry = currentDraftMap[trait]
    if (currentEntry.actionNote.trim().length === 0) {
      nextDraftMap[trait] = {
        ...currentEntry,
        actionNote: prevNote,
      }
      copiedCount += 1
    } else {
      preservedCount += 1
    }
  }

  return {
    previousDate,
    nextDraftMap,
    copiedCount,
    preservedCount,
    availablePreviousCount: prevNoteByTrait.size,
  }
}

export function deleteDayFromStore(
  store: MindfulnessLocalStore,
  date: DateString
): MindfulnessLocalStore {
  return {
    morningIntentions: store.morningIntentions.filter((item) => item.date !== date),
    characterHabitLogs: store.characterHabitLogs.filter((log) => log.date !== date),
  }
}

function hasIntentionContent(intention: MorningIntention | null): boolean {
  if (!intention) return false
  return (
    intention.quoteOrPrinciple.trim().length > 0 ||
    intention.morningNote.trim().length > 0 ||
    intention.concreteApplication.trim().length > 0
  )
}

export function buildHistoryEntries(
  store: MindfulnessLocalStore
): MindfulnessHistoryEntry[] {
  const byDate = new Map<
    DateString,
    { intention: MorningIntention | null; logs: CharacterHabitLog[] }
  >()

  for (const intention of store.morningIntentions) {
    if (!hasIntentionContent(intention)) continue
    const bucket = byDate.get(intention.date) ?? { intention: null, logs: [] }
    bucket.intention = intention
    byDate.set(intention.date, bucket)
  }

  for (const log of store.characterHabitLogs) {
    if (!log.completed && log.actionNote.trim().length === 0) continue
    const bucket = byDate.get(log.date) ?? { intention: null, logs: [] }
    bucket.logs.push(log)
    byDate.set(log.date, bucket)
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

const SAMPLE_ACTIONS: Record<CharacterTrait, string[]> = {
  DISCIPLINE: [
    'Mulai sesi fokus pagi tepat pukul 08.30 tanpa menunda',
    'Menutup tab hiburan selama 2 jam kerja mendalam',
  ],
  EMPATHY: [
    'Menanyakan kabar teman kelompok yang terlihat kelelahan',
    'Mendengarkan cerita rekan tanpa langsung memberi penilaian',
  ],
  PATIENCE: [
    'Tetap tenang saat menghadapi error build berulang',
    'Menunggu giliran berbicara saat diskusi berlangsung',
  ],
  HONESTY: [
    'Menyampaikan progres sebenarnya saat evaluasi harian',
    'Mengakui keterbatasan waktu dan langsung menyusun ulang prioritas',
  ],
  FOCUS: [
    'Menyelesaikan satu tugas utama hingga tuntas sebelum berpindah',
    'Menaruh HP di ruangan terpisah selama sesi belajar',
  ],
  GRATITUDE: [
    'Menulis 3 hal sederhana yang berjalan baik hari ini',
    'Mengucapkan terima kasih ke rekan yang membantu review tugas',
  ],
  RESILIENCE: [
    'Kembali melanjutkan pengerjaan setelah istirahat 10 menit saat buntu',
    'Mencari sudut pandang baru ketika cara pertama belum berhasil',
  ],
  HUMILITY: [
    'Menerima masukan desain dengan pikiran terbuka',
    'Bertanya tanpa gengsi ketika ada konsep yang belum dipahami',
  ],
  RESPONSIBILITY: [
    'Mengirim pembaruan progres tepat waktu sesuai kesepakatan tim',
    'Merapikan catatan setelah sesi kerja selesai',
  ],
}

export function buildSampleMindfulnessStore(
  today: DateString,
  nowIso: string
): MindfulnessLocalStore {
  const dates = getLastNDates(7, today)
  const morningIntentions: MorningIntention[] = []
  const characterHabitLogs: CharacterHabitLog[] = []

  const notes = [
    'Mengawali pagi dengan napas tenang dan fokus hadir penuh pada satu prioritas.',
    'Menjaga ritme kerja agar tidak terburu-buru dan tetap ramah pada diri sendiri.',
    'Menyediakan ruang jeda di antara aktivitas supaya pikiran tetap jernih.',
  ]
  const applications = [
    'Mendengarkan rekan hingga selesai sebelum menanggapi saat rapat.',
    'Memecah pekerjaan besar menjadi 3 langkah kecil yang langsung dikerjakan.',
    'Menonaktifkan notifikasi non-darurat selama sesi fokus 90 menit.',
  ]

  dates.forEach((date, dayIndex) => {
    const isToday = dayIndex === dates.length - 1
    // Sisakan hari ini kosong agar user bisa langsung mencoba form & Salin Aksi Hari Sebelumnya
    if (!isToday) {
      morningIntentions.push({
        id: `demo-mi-${date}`,
        date,
        quoteOrPrinciple: QUOTE_PRESETS[dayIndex % QUOTE_PRESETS.length],
        morningNote: notes[dayIndex % notes.length],
        concreteApplication: applications[dayIndex % applications.length],
        createdAt: nowIso,
        updatedAt: nowIso,
      })
    }

    CHARACTER_TRAITS.forEach((traitMeta, tIdx) => {
      // Buat pola streak realistis di beberapa nilai karakter utama
      const isStreakTrait = tIdx === 0 || tIdx === 4 || tIdx === 5
      const completed = isToday
        ? tIdx === 0 || tIdx === 5
        : isStreakTrait
          ? true
          : (dayIndex + tIdx) % 3 !== 0

      const actionPool = SAMPLE_ACTIONS[traitMeta.key]
      const actionNote = isToday
        ? ''
        : completed
          ? actionPool[dayIndex % actionPool.length]
          : ''

      if (completed || actionNote.length > 0) {
        characterHabitLogs.push({
          id: `demo-chl-${date}-${traitMeta.key}`,
          date,
          trait: traitMeta.key,
          completed,
          actionNote,
          createdAt: nowIso,
          updatedAt: nowIso,
        })
      }
    })
  })

  return { morningIntentions, characterHabitLogs }
}
