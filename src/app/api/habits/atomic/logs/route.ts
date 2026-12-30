// =============================================================================
// REST API — Atomic Habit Logs (PUT upsert by habitId_date)
// Endpoint: /api/habits/atomic/logs
// =============================================================================

import { z } from 'zod'
import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, ok } from '@/lib/api-response'
import { upsertAtomicHabitLogSchema } from '@/lib/validators/habits'

export async function PUT(request: Request) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return apiError.badRequest('Body JSON tidak valid.')
  }

  const parsed = upsertAtomicHabitLogSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(flattened.fieldErrors)
  }

  const { habitId, date, completed, note } = parsed.data

  try {
    const habit = await prisma.atomicHabit.findFirst({
      where: { id: habitId, userId },
      select: { id: true },
    })

    if (!habit) return apiError.notFound('Kebiasaan tidak ditemukan.')

    const log = await prisma.atomicHabitLog.upsert({
      where: {
        habitId_date: {
          habitId: habit.id,
          date,
        },
      },
      create: {
        userId,
        habitId: habit.id,
        date,
        completed,
        note: note ?? null,
      },
      update: {
        completed,
        ...(note !== undefined ? { note } : {}),
      },
    })

    return ok(
      {
        id: log.id,
        habitId: log.habitId,
        date: log.date,
        completed: log.completed,
        note: log.note,
      },
      'Log atomic habit berhasil disimpan.'
    )
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return apiError.conflict('Log kebiasaan untuk tanggal ini sudah ada.')
    }
    console.error('[PUT /api/habits/atomic/logs]', error)
    return apiError.internal()
  }
}
