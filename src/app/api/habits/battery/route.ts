// =============================================================================
// REST API — Social Battery Tracker (GET, PUT upsert by userId_date, DELETE ?id=)
// Endpoint: /api/habits/battery
// =============================================================================

import { z } from 'zod'
import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, ok } from '@/lib/api-response'
import {
  batteryQuerySchema,
  upsertSocialBatteryLogSchema,
} from '@/lib/validators/habits'

export async function GET(request: Request) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  try {
    const { searchParams } = new URL(request.url)
    const queryParsed = batteryQuerySchema.safeParse({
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

    const logs = await prisma.socialBatteryLog.findMany({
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
    console.error('[GET /api/habits/battery]', error)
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

  const parsed = upsertSocialBatteryLogSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(flattened.fieldErrors)
  }

  const { date, note, ...fields } = parsed.data

  try {
    const log = await prisma.socialBatteryLog.upsert({
      where: { userId_date: { userId, date } },
      create: {
        userId,
        date,
        ...fields,
        note: note ?? null,
      },
      update: {
        ...fields,
        ...(note !== undefined ? { note } : {}),
      },
    })

    return ok(
      {
        ...log,
        createdAt: log.createdAt.toISOString(),
        updatedAt: log.updatedAt.toISOString(),
      },
      'Log baterai sosial berhasil disimpan.'
    )
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return apiError.conflict('Log baterai sosial untuk tanggal ini sudah ada.')
    }
    console.error('[PUT /api/habits/battery]', error)
    return apiError.internal()
  }
}

export async function DELETE(request: Request) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')?.trim()
  if (!id) return apiError.badRequest('Parameter query id wajib diisi.')

  try {
    const deleted = await prisma.socialBatteryLog.delete({
      where: { id, userId },
      select: { id: true },
    })

    return ok({ id: deleted.id }, 'Log baterai sosial berhasil dihapus.')
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return apiError.notFound('Log baterai sosial tidak ditemukan.')
    }
    console.error('[DELETE /api/habits/battery]', error)
    return apiError.internal()
  }
}
