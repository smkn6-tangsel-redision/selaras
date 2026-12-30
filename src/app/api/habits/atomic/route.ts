// =============================================================================
// REST API — Atomic Habits (GET with streak & last7Days, POST create)
// Endpoint: /api/habits/atomic
// =============================================================================

import { z } from 'zod'
import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, created, ok } from '@/lib/api-response'
import { addDays, getLastNDates, getTodayDateString } from '@/lib/dates'
import {
  atomicHabitQuerySchema,
  createAtomicHabitSchema,
} from '@/lib/validators/habits'

function computeHabitStreak(completedDates: Set<string>, today: string): number {
  let cursor = completedDates.has(today) ? today : addDays(today, -1)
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
    const queryParsed = atomicHabitQuerySchema.safeParse({
      includeArchived: searchParams.get('includeArchived') || undefined,
    })

    if (!queryParsed.success) {
      const flattened = z.flattenError(queryParsed.error)
      return apiError.validation(flattened.fieldErrors, 'Parameter filter tidak valid.')
    }

    const includeArchived = queryParsed.data.includeArchived === 'true'
    const today = getTodayDateString()
    const last7 = getLastNDates(7, today)

    const habits = await prisma.atomicHabit.findMany({
      where: {
        userId,
        ...(includeArchived ? {} : { isArchived: false }),
      },
      include: {
        logs: {
          where: { userId, completed: true },
          select: { date: true },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    })

    const data = habits.map((habit) => {
      const completedDates = new Set(habit.logs.map((l) => l.date))
      return {
        id: habit.id,
        name: habit.name,
        description: habit.description,
        category: habit.category,
        color: habit.color,
        sortOrder: habit.sortOrder,
        isArchived: habit.isArchived,
        currentStreak: computeHabitStreak(completedDates, today),
        last7Days: last7.map((date) => ({
          date,
          completed: completedDates.has(date),
        })),
        createdAt: habit.createdAt.toISOString(),
        updatedAt: habit.updatedAt.toISOString(),
      }
    })

    return ok(data)
  } catch (error) {
    console.error('[GET /api/habits/atomic]', error)
    return apiError.internal()
  }
}

export async function POST(request: Request) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return apiError.badRequest('Body JSON tidak valid.')
  }

  const parsed = createAtomicHabitSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(flattened.fieldErrors)
  }

  try {
    const today = getTodayDateString()
    const last7 = getLastNDates(7, today)

    const habit = await prisma.atomicHabit.create({
      data: {
        ...parsed.data,
        userId,
      },
    })

    return created(
      {
        ...habit,
        currentStreak: 0,
        last7Days: last7.map((date) => ({ date, completed: false })),
        createdAt: habit.createdAt.toISOString(),
        updatedAt: habit.updatedAt.toISOString(),
      },
      'Atomic habit berhasil dibuat.'
    )
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return apiError.conflict('Kebiasaan sudah ada.')
    }
    console.error('[POST /api/habits/atomic]', error)
    return apiError.internal()
  }
}
