// =============================================================================
// REST API — Professional Daily Logs (GET list & POST upsert by userId_date)
// Endpoint: /api/professional/logs
// =============================================================================

import { z } from 'zod'
import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, ok } from '@/lib/api-response'
import {
  professionalLogQuerySchema,
  upsertProfessionalDailyLogSchema,
} from '@/lib/validators/professional'

export async function GET(request: Request) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  try {
    const { searchParams } = new URL(request.url)
    const queryParsed = professionalLogQuerySchema.safeParse({
      date: searchParams.get('date') || undefined,
      from: searchParams.get('from') || undefined,
      to: searchParams.get('to') || undefined,
    })

    if (!queryParsed.success) {
      const flattened = z.flattenError(queryParsed.error)
      return apiError.validation(flattened.fieldErrors, 'Parameter filter tidak valid.')
    }

    const { date, from, to } = queryParsed.data
    const dateFilter = date
      ? date
      : from || to
        ? {
            ...(from ? { gte: from } : {}),
            ...(to ? { lte: to } : {}),
          }
        : undefined

    const logs = await prisma.professionalDailyLog.findMany({
      where: {
        userId,
        ...(dateFilter ? { date: dateFilter } : {}),
      },
      orderBy: { date: 'desc' },
    })

    return ok(
      logs.map((log) => ({
        ...log,
        createdAt: log.createdAt.toISOString(),
        updatedAt: log.updatedAt.toISOString(),
      }))
    )
  } catch (error) {
    console.error('[GET /api/professional/logs]', error)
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

  const parsed = upsertProfessionalDailyLogSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(flattened.fieldErrors)
  }

  const { date, ...fields } = parsed.data

  try {
    const log = await prisma.professionalDailyLog.upsert({
      where: { userId_date: { userId, date } },
      create: {
        userId,
        date,
        ...fields,
      },
      update: fields,
    })

    return ok(
      {
        ...log,
        createdAt: log.createdAt.toISOString(),
        updatedAt: log.updatedAt.toISOString(),
      },
      'Log harian profesional berhasil disimpan.'
    )
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return apiError.conflict('Log harian untuk tanggal ini sudah ada.')
    }
    console.error('[POST /api/professional/logs]', error)
    return apiError.internal()
  }
}
