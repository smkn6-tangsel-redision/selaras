// =============================================================================
// REST API — Character Habit Logs (GET ?date=&copyFrom=, PUT upsert)
// Endpoint: /api/mindfulness/habits
// =============================================================================

import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, ok } from '@/lib/api-response'
import { addDays, getTodayDateString } from '@/lib/dates'
import {
  dateStringSchema,
  upsertCharacterHabitSchema,
} from '@/lib/validators/character-mindfulness'
import type { CharacterTrait } from '@/types'

function computeStreak(completedDates: Set<string>, asOfDate: string): number {
  let cursor = completedDates.has(asOfDate) ? asOfDate : addDays(asOfDate, -1)
  let streak = 0
  while (completedDates.has(cursor)) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}

export async function GET(request: Request) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  try {
    const { searchParams } = new URL(request.url)
    const dateParam = searchParams.get('date') || getTodayDateString()
    const copyFromParam = searchParams.get('copyFrom') || undefined

    const parsedDate = dateStringSchema.safeParse(dateParam)
    if (!parsedDate.success) {
      return apiError.validation({ date: ['Format tanggal harus YYYY-MM-DD.'] })
    }
    const targetDate = parsedDate.data

    let copyFromDate: string | undefined
    if (copyFromParam) {
      const parsedCopyFrom = dateStringSchema.safeParse(copyFromParam)
      if (!parsedCopyFrom.success) {
        return apiError.validation({ copyFrom: ['Format tanggal copyFrom harus YYYY-MM-DD.'] })
      }
      copyFromDate = parsedCopyFrom.data
    }

    const [dayLogs, completedHistory, sourceLogs] = await Promise.all([
      prisma.characterHabitLog.findMany({
        where: { userId, date: targetDate },
        orderBy: { trait: 'asc' },
      }),
      prisma.characterHabitLog.findMany({
        where: { userId, completed: true, date: { lte: targetDate } },
        select: { trait: true, date: true },
      }),
      copyFromDate
        ? prisma.characterHabitLog.findMany({
            where: { userId, date: copyFromDate },
            orderBy: { trait: 'asc' },
          })
        : Promise.resolve([]),
    ])

    const completedByTrait = new Map<CharacterTrait, Set<string>>()
    for (const row of completedHistory) {
      const traitSet = completedByTrait.get(row.trait) ?? new Set<string>()
      traitSet.add(row.date)
      completedByTrait.set(row.trait, traitSet)
    }

    const result = dayLogs.map((log) => ({
      id: log.id,
      date: log.date,
      trait: log.trait,
      completed: log.completed,
      actionNote: log.actionNote,
      currentStreak: computeStreak(completedByTrait.get(log.trait) ?? new Set(), targetDate),
      createdAt: log.createdAt.toISOString(),
      updatedAt: log.updatedAt.toISOString(),
    }))

    // Prefill tanpa menulis DB untuk trait yang belum punya log pada targetDate
    if (sourceLogs.length > 0) {
      const existingTraits = new Set(dayLogs.map((log) => log.trait))
      for (const source of sourceLogs) {
        if (existingTraits.has(source.trait)) continue
        result.push({
          id: `copy-${source.trait}`,
          date: targetDate,
          trait: source.trait,
          completed: false,
          actionNote: source.actionNote,
          currentStreak: computeStreak(
            completedByTrait.get(source.trait) ?? new Set(),
            targetDate
          ),
          createdAt: source.createdAt.toISOString(),
          updatedAt: source.updatedAt.toISOString(),
        })
      }
    }

    return ok(result)
  } catch (error) {
    console.error('[GET /api/mindfulness/habits]', error)
    return apiError.internal()
  }
}

export async function PUT(request: Request) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return apiError.badRequest('Body JSON tidak valid.')
  }

  const parsed = upsertCharacterHabitSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(flattened.fieldErrors)
  }

  const { date, trait, completed, actionNote } = parsed.data

  try {
    const log = await prisma.characterHabitLog.upsert({
      where: { userId_date_trait: { userId, date, trait } },
      update: { completed, actionNote },
      create: { userId, date, trait, completed, actionNote },
    })

    const completedRows = await prisma.characterHabitLog.findMany({
      where: { userId, trait, completed: true, date: { lte: date } },
      select: { date: true },
    })
    const currentStreak = computeStreak(
      new Set(completedRows.map((r) => r.date)),
      date
    )

    return ok(
      {
        id: log.id,
        date: log.date,
        trait: log.trait,
        completed: log.completed,
        actionNote: log.actionNote,
        currentStreak,
        createdAt: log.createdAt.toISOString(),
        updatedAt: log.updatedAt.toISOString(),
      },
      'Log kebiasaan karakter berhasil disimpan.'
    )
  } catch (error) {
    console.error('[PUT /api/mindfulness/habits]', error)
    return apiError.internal()
  }
}
