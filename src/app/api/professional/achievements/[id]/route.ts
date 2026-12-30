// =============================================================================
// REST API — Portfolio Achievement Detail (GET, PATCH, DELETE)
// Endpoint: /api/professional/achievements/[id]
// =============================================================================

import { z } from 'zod'
import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, ok } from '@/lib/api-response'
import { updateAchievementSchema } from '@/lib/validators/professional'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, { params }: RouteContext) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  const { id } = await params
  if (!id.trim()) return apiError.badRequest('ID pencapaian wajib diisi.')

  try {
    const achievement = await prisma.portfolioAchievement.findFirst({
      where: { id, userId },
    })

    if (!achievement) return apiError.notFound('Pencapaian tidak ditemukan.')

    return ok({
      ...achievement,
      createdAt: achievement.createdAt.toISOString(),
      updatedAt: achievement.updatedAt.toISOString(),
    })
  } catch (error) {
    console.error('[GET /api/professional/achievements/[id]]', error)
    return apiError.internal()
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  const { id } = await params
  if (!id.trim()) return apiError.badRequest('ID pencapaian wajib diisi.')

  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return apiError.badRequest('Body JSON tidak valid.')
  }

  const parsed = updateAchievementSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(
      flattened.fieldErrors,
      flattened.formErrors[0] ?? 'Data yang dikirim tidak valid.'
    )
  }

  try {
    const updated = await prisma.portfolioAchievement.update({
      where: { id, userId },
      data: parsed.data,
    })

    return ok(
      {
        ...updated,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
      'Pencapaian berhasil diperbarui.'
    )
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return apiError.notFound('Pencapaian tidak ditemukan.')
    }
    console.error('[PATCH /api/professional/achievements/[id]]', error)
    return apiError.internal()
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  const { id } = await params
  if (!id.trim()) return apiError.badRequest('ID pencapaian wajib diisi.')

  try {
    const deleted = await prisma.portfolioAchievement.delete({
      where: { id, userId },
      select: { id: true },
    })

    return ok({ id: deleted.id }, 'Pencapaian berhasil dihapus.')
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return apiError.notFound('Pencapaian tidak ditemukan.')
    }
    console.error('[DELETE /api/professional/achievements/[id]]', error)
    return apiError.internal()
  }
}
