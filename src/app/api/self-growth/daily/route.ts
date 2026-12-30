// =============================================================================
// REST API — Self-Growth Daily 5-in-1 (GET list/?date= & PUT upsert + focusItems)
// Endpoint: /api/self-growth/daily
// =============================================================================

import { z } from 'zod'
import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, ok } from '@/lib/api-response'
import {
  selfGrowthDailyQuerySchema,
  upsertSelfGrowthDailySchema,
} from '@/lib/validators/self-growth'

function serializeDailyLog(log: {
  id: string
  date: string
  morningPages: string
  futureSelfVisualization: string
  emotionReflection: string
  gratitudeClosing: string
  createdAt: Date
  updatedAt: Date
  focusItems: Array<{ id: string; order: number; text: string; isDone: boolean }>
}) {
  return {
    id: log.id,
    date: log.date,
    morningPages: log.morningPages,
    futureSelfVisualization: log.futureSelfVisualization,
    focusItems: log.focusItems
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((item) => ({
        id: item.id,
        order: item.order,
        text: item.text,
        isDone: item.isDone,
      })),
    emotionReflection: log.emotionReflection,
    gratitudeClosing: log.gratitudeClosing,
    createdAt: log.createdAt.toISOString(),
    updatedAt: log.updatedAt.toISOString(),
  } as const
}

export async function GET(request: Request) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  try {
    const { searchParams } = new URL(request.url)
    const queryParsed = selfGrowthDailyQuerySchema.safeParse({
      date: searchParams.get('date') || undefined,
      from: searchParams.get('from') || undefined,
      to: searchParams.get('to') || undefined,
    })

    if (!queryParsed.success) {
      const flattened = z.flattenError(queryParsed.error)
      return apiError.validation(flattened.fieldErrors, 'Parameter filter tidak valid.')
    }

    const { date, from, to } = queryParsed.data

    if (date) {
      const log = await prisma.selfGrowthDailyLog.findUnique({
        where: { userId_date: { userId, date } },
        include: {
          focusItems: { orderBy: { order: 'asc' } },
        },
      })

      return ok(log ? serializeDailyLog(log) : null)
    }

    const logs = await prisma.selfGrowthDailyLog.findMany({
      where: {
        userId,
        ...(from || to
          ? {
              date: {
                ...(from ? { gte: from } : {}),
                ...(to ? { lte: to } : {}),
              },
            }
          : {}),
      },
      include: {
        focusItems: { orderBy: { order: 'asc' } },
      },
      orderBy: { date: 'desc' },
    })

    return ok(logs.map(serializeDailyLog))
  } catch (error) {
    console.error('[GET /api/self-growth/daily]', error)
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

  const parsed = upsertSelfGrowthDailySchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(flattened.fieldErrors)
  }

  const { date, focusItems, ...fields } = parsed.data

  // Always normalize to 3 ordered focus slots (1, 2, 3)
  const itemByOrder = new Map(focusItems.map((item) => [item.order, item]))
  const normalizedItems = [1, 2, 3].map((order) => {
    const provided = itemByOrder.get(order)
    return {
      order,
      text: provided?.text ?? '',
      isDone: provided?.isDone ?? false,
    }
  })

  try {
    const saved = await prisma.$transaction(async (tx) => {
      const log = await tx.selfGrowthDailyLog.upsert({
        where: { userId_date: { userId, date } },
        create: {
          userId,
          date,
          ...fields,
        },
        update: fields,
      })

      for (const item of normalizedItems) {
        await tx.selfGrowthFocusItem.upsert({
          where: {
            dailyLogId_order: {
              dailyLogId: log.id,
              order: item.order,
            },
          },
          create: {
            dailyLogId: log.id,
            order: item.order,
            text: item.text,
            isDone: item.isDone,
          },
          update: {
            text: item.text,
            isDone: item.isDone,
          },
        })
      }

      return tx.selfGrowthDailyLog.findUniqueOrThrow({
        where: { id: log.id },
        include: {
          focusItems: { orderBy: { order: 'asc' } },
        },
      })
    })

    return ok(serializeDailyLog(saved), 'Jurnal 5-in-1 harian berhasil disimpan.')
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return apiError.conflict('Jurnal 5-in-1 untuk tanggal ini sudah ada.')
    }
    console.error('[PUT /api/self-growth/daily]', error)
    return apiError.internal()
  }
}
