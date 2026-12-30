// =============================================================================
// REST API — Professional Compass 30 Hari (GET, POST, PATCH)
// Endpoint: /api/professional/compass
// =============================================================================

import { z } from 'zod'
import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, created, ok } from '@/lib/api-response'
import {
  createCompassSchema,
  updateCompassSchema,
} from '@/lib/validators/professional'

export async function GET(request: Request) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  try {
    const { searchParams } = new URL(request.url)
    const activeOnly = searchParams.get('activeOnly') === 'true'

    const compasses = await prisma.professionalCompass.findMany({
      where: {
        userId,
        ...(activeOnly ? { isActive: true } : {}),
      },
      orderBy: [{ isActive: 'desc' }, { updatedAt: 'desc' }],
    })

    return ok(
      compasses.map((c) => ({
        ...c,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
      }))
    )
  } catch (error) {
    console.error('[GET /api/professional/compass]', error)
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

  const parsed = createCompassSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(flattened.fieldErrors)
  }

  try {
    const compass = await prisma.$transaction(async (tx) => {
      if (parsed.data.isActive) {
        await tx.professionalCompass.updateMany({
          where: { userId, isActive: true },
          data: { isActive: false },
        })
      }

      return tx.professionalCompass.create({
        data: {
          ...parsed.data,
          userId,
        },
      })
    })

    return created(
      {
        ...compass,
        createdAt: compass.createdAt.toISOString(),
        updatedAt: compass.updatedAt.toISOString(),
      },
      'Kompas 30 hari berhasil dibuat.'
    )
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return apiError.conflict('Kompas sudah ada.')
    }
    console.error('[POST /api/professional/compass]', error)
    return apiError.internal()
  }
}

export async function PATCH(request: Request) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return apiError.badRequest('Body JSON tidak valid.')
  }

  const parsed = updateCompassSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(
      flattened.fieldErrors,
      flattened.formErrors[0] ?? 'Data yang dikirim tidak valid.'
    )
  }

  const { id, ...fields } = parsed.data

  try {
    const target = id
      ? await prisma.professionalCompass.findFirst({ where: { id, userId } })
      : await prisma.professionalCompass.findFirst({
          where: { userId, isActive: true },
          orderBy: { updatedAt: 'desc' },
        })

    if (!target) return apiError.notFound('Kompas tidak ditemukan.')

    const nextStart = fields.startDate ?? target.startDate
    const nextEnd = fields.endDate ?? target.endDate
    if (nextEnd < nextStart) {
      return apiError.validation({
        endDate: ['Tanggal selesai tidak boleh sebelum tanggal mulai.'],
      })
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (fields.isActive === true) {
        await tx.professionalCompass.updateMany({
          where: { userId, isActive: true, id: { not: target.id } },
          data: { isActive: false },
        })
      }

      return tx.professionalCompass.update({
        where: { id: target.id, userId },
        data: fields,
      })
    })

    return ok(
      {
        ...updated,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
      'Kompas 30 hari berhasil diperbarui.'
    )
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return apiError.notFound('Kompas tidak ditemukan.')
    }
    console.error('[PATCH /api/professional/compass]', error)
    return apiError.internal()
  }
}
