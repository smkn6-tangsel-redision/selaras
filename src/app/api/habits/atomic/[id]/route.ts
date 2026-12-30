// =============================================================================
// REST API — Atomic Habit Detail (PATCH, DELETE)
// Endpoint: /api/habits/atomic/[id]
// =============================================================================

import { z } from 'zod'
import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, ok } from '@/lib/api-response'
import { updateAtomicHabitSchema } from '@/lib/validators/habits'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  const { id } = await params
  if (!id.trim()) return apiError.badRequest('ID kebiasaan wajib diisi.')

  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return apiError.badRequest('Body JSON tidak valid.')
  }

  const parsed = updateAtomicHabitSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(
      flattened.fieldErrors,
      flattened.formErrors[0] ?? 'Data yang dikirim tidak valid.'
    )
  }

  try {
    const updated = await prisma.atomicHabit.update({
      where: { id, userId },
      data: parsed.data,
    })

    return ok(
      {
        ...updated,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
      'Atomic habit berhasil diperbarui.'
    )
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return apiError.notFound('Kebiasaan tidak ditemukan.')
    }
    console.error('[PATCH /api/habits/atomic/[id]]', error)
    return apiError.internal()
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  const { id } = await params
  if (!id.trim()) return apiError.badRequest('ID kebiasaan wajib diisi.')

  try {
    const deleted = await prisma.atomicHabit.delete({
      where: { id, userId },
      select: { id: true },
    })

    return ok({ id: deleted.id }, 'Atomic habit berhasil dihapus.')
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return apiError.notFound('Kebiasaan tidak ditemukan.')
    }
    console.error('[DELETE /api/habits/atomic/[id]]', error)
    return apiError.internal()
  }
}
