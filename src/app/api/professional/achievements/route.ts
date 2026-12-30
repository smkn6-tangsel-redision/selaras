// =============================================================================
// REST API — Portfolio Achievements (GET list & POST create)
// Endpoint: /api/professional/achievements
// =============================================================================

import { z } from 'zod'
import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, created, ok } from '@/lib/api-response'
import {
  achievementQuerySchema,
  createAchievementSchema,
} from '@/lib/validators/professional'

export async function GET(request: Request) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  try {
    const { searchParams } = new URL(request.url)
    const queryParsed = achievementQuerySchema.safeParse({
      q: searchParams.get('q')?.trim() || undefined,
      month: searchParams.get('month')?.trim() || undefined,
    })

    if (!queryParsed.success) {
      const flattened = z.flattenError(queryParsed.error)
      return apiError.validation(flattened.fieldErrors, 'Parameter filter tidak valid.')
    }

    const { q, month } = queryParsed.data

    const achievements = await prisma.portfolioAchievement.findMany({
      where: {
        userId,
        ...(month ? { date: { startsWith: month } } : {}),
      },
      orderBy: [{ date: 'desc' }, { updatedAt: 'desc' }],
    })

    const needle = q?.toLowerCase()
    const filtered = needle
      ? achievements.filter((item) =>
          [
            item.title,
            item.roleOrContext ?? '',
            item.measurableResult,
            item.skillsUsed.join(' '),
          ].some((field) => field.toLowerCase().includes(needle))
        )
      : achievements

    return ok(
      filtered.map((item) => ({
        ...item,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      }))
    )
  } catch (error) {
    console.error('[GET /api/professional/achievements]', error)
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

  const parsed = createAchievementSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(flattened.fieldErrors)
  }

  try {
    const achievement = await prisma.portfolioAchievement.create({
      data: {
        ...parsed.data,
        userId,
      },
    })

    return created(
      {
        ...achievement,
        createdAt: achievement.createdAt.toISOString(),
        updatedAt: achievement.updatedAt.toISOString(),
      },
      'Pencapaian portofolio berhasil ditambahkan.'
    )
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return apiError.conflict('Pencapaian sudah ada.')
    }
    console.error('[POST /api/professional/achievements]', error)
    return apiError.internal()
  }
}
