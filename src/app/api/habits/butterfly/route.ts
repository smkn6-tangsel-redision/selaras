// =============================================================================
// REST API — Social Butterfly 30 Hari (GET challenges, POST challenge, PUT log)
// Endpoint: /api/habits/butterfly
// =============================================================================

import { z } from 'zod'
import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, created, ok } from '@/lib/api-response'
import {
  butterflyQuerySchema,
  createButterflyChallengeSchema,
  upsertButterflyLogSchema,
} from '@/lib/validators/habits'

function getInclusiveDayCount(startDate: string, endDate: string): number {
  const [sy, sm, sd] = startDate.split('-').map(Number)
  const [ey, em, ed] = endDate.split('-').map(Number)
  const start = Date.UTC(sy, sm - 1, sd)
  const end = Date.UTC(ey, em - 1, ed)
  const diff = Math.round((end - start) / 86_400_000) + 1
  return Math.max(1, diff)
}

function computeSuccessRatePercent(
  startDate: string,
  endDate: string,
  logs: Array<{
    date: string
    greetFirst: boolean
    askOpenQuestion: boolean
    activeListening: boolean
    stayCalmEnergy: boolean
  }>
): number {
  // Deduplicate by date so repeated rows never push the rate above 100%.
  const uniqueByDate = new Map<string, (typeof logs)[number]>()
  for (const log of logs) {
    if (log.date < startDate || log.date > endDate) continue
    uniqueByDate.set(log.date, log)
  }

  let totalChecked = 0
  for (const log of uniqueByDate.values()) {
    totalChecked +=
      (log.greetFirst ? 1 : 0) +
      (log.askOpenQuestion ? 1 : 0) +
      (log.activeListening ? 1 : 0) +
      (log.stayCalmEnergy ? 1 : 0)
  }

  const totalPossible = getInclusiveDayCount(startDate, endDate) * 4
  return Math.round((totalChecked / totalPossible) * 100)
}

export async function GET(request: Request) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  try {
    const { searchParams } = new URL(request.url)
    const queryParsed = butterflyQuerySchema.safeParse({
      activeOnly: searchParams.get('activeOnly') || undefined,
    })

    if (!queryParsed.success) {
      const flattened = z.flattenError(queryParsed.error)
      return apiError.validation(flattened.fieldErrors, 'Parameter filter tidak valid.')
    }

    const activeOnly = queryParsed.data.activeOnly === 'true'

    const challenges = await prisma.socialButterflyChallenge.findMany({
      where: {
        userId,
        ...(activeOnly ? { isActive: true } : {}),
      },
      include: {
        logs: { orderBy: { date: 'asc' } },
      },
      orderBy: [{ isActive: 'desc' }, { updatedAt: 'desc' }],
    })

    return ok(
      challenges.map((challenge) => ({
        ...challenge,
        successRatePercent: computeSuccessRatePercent(
          challenge.startDate,
          challenge.endDate,
          challenge.logs
        ),
        createdAt: challenge.createdAt.toISOString(),
        updatedAt: challenge.updatedAt.toISOString(),
      }))
    )
  } catch (error) {
    console.error('[GET /api/habits/butterfly]', error)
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

  const parsed = createButterflyChallengeSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(flattened.fieldErrors)
  }

  try {
    const challenge = await prisma.$transaction(async (tx) => {
      if (parsed.data.isActive) {
        await tx.socialButterflyChallenge.updateMany({
          where: { userId, isActive: true },
          data: { isActive: false },
        })
      }

      return tx.socialButterflyChallenge.create({
        data: {
          ...parsed.data,
          userId,
        },
      })
    })

    return created(
      {
        ...challenge,
        logs: [],
        successRatePercent: 0,
        createdAt: challenge.createdAt.toISOString(),
        updatedAt: challenge.updatedAt.toISOString(),
      },
      'Tantangan Social Butterfly berhasil dibuat.'
    )
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return apiError.conflict('Tantangan sudah ada.')
    }
    console.error('[POST /api/habits/butterfly]', error)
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

  const parsed = upsertButterflyLogSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(flattened.fieldErrors)
  }

  const { challengeId, date, note, ...checks } = parsed.data

  try {
    const challenge = await prisma.socialButterflyChallenge.findFirst({
      where: { id: challengeId, userId },
      select: { id: true },
    })

    if (!challenge) return apiError.notFound('Tantangan Social Butterfly tidak ditemukan.')

    const log = await prisma.socialButterflyLog.upsert({
      where: {
        challengeId_date: {
          challengeId: challenge.id,
          date,
        },
      },
      create: {
        challengeId: challenge.id,
        date,
        ...checks,
        note: note ?? null,
      },
      update: {
        ...checks,
        ...(note !== undefined ? { note } : {}),
      },
    })

    return ok(log, 'Log harian Social Butterfly berhasil disimpan.')
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return apiError.conflict('Log untuk tanggal ini sudah ada.')
    }
    console.error('[PUT /api/habits/butterfly]', error)
    return apiError.internal()
  }
}
