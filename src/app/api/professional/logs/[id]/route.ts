// =============================================================================
// REST API — Professional Daily Log Detail (GET, PATCH, DELETE)
// Endpoint: /api/professional/logs/[id]
// =============================================================================

import { z } from 'zod'
import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, ok } from '@/lib/api-response'
import { updateProfessionalDailyLogSchema } from '@/lib/validators/professional'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, { params }: RouteContext) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  const { id } = await params
  if (!id.trim()) return apiError.badRequest('ID log wajib diisi.')

  try {
    const log = await prisma.professionalDailyLog.findFirst({
      where: { id, userId },
    })

    if (!log) return apiError.notFound('Log harian tidak ditemukan.')

    return ok({
      ...log,
      createdAt: log.createdAt.toISOString(),
      updatedAt: log.updatedAt.toISOString(),
    })
  } catch (error) {
    console.error('[GET /api/professional/logs/[id]]', error)
    return apiError.internal()
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  const { id } = await params
  if (!id.trim()) return apiError.badRequest('ID log wajib diisi.')

  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return apiError.badRequest('Body JSON tidak valid.')
  }

  const parsed = updateProfessionalDailyLogSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(
      flattened.fieldErrors,
      flattened.formErrors[0] ?? 'Data yang dikirim tidak valid.'
    )
  }

  try {
    const updated = await prisma.professionalDailyLog.update({
      where: { id, userId },
      data: parsed.data,
    })

    return ok(
      {
        ...updated,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
      'Log harian berhasil diperbarui.'
    )
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2025') return apiError.notFound('Log harian tidak ditemukan.')
      if (error.code === 'P2002') {
        return apiError.conflict('Log harian untuk tanggal tersebut sudah ada.')
      }
    }
    console.error('[PATCH /api/professional/logs/[id]]', error)
    return apiError.internal()
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  const { id } = await params
  if (!id.trim()) return apiError.badRequest('ID log wajib diisi.')

  try {
    const deleted = await prisma.professionalDailyLog.delete({
      where: { id, userId },
      select: { id: true },
    })

    return ok({ id: deleted.id }, 'Log harian berhasil dihapus.')
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return apiError.notFound('Log harian tidak ditemukan.')
    }
    console.error('[DELETE /api/professional/logs/[id]]', error)
    return apiError.internal()
  }
}
