// =============================================================================
// REST API — Coding Project Detail (GET, PATCH, DELETE)
// Endpoint: /api/coding/projects/[id]
// Catatan Next.js 15/16: `params` berupa Promise dan wajib di-await.
// =============================================================================

import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, ok } from '@/lib/api-response'
import { updateCodingProjectSchema } from '@/lib/validators/coding'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, { params }: RouteContext) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  const { id } = await params
  if (!id.trim()) return apiError.badRequest('ID proyek wajib diisi.')

  try {
    const project = await prisma.codingProject.findFirst({
      where: { id, userId }, // Isolasi kepemilikan data
      include: {
        notes: { orderBy: { date: 'desc' } },
      },
    })

    if (!project) return apiError.notFound('Proyek tidak ditemukan.')

    return ok({
      ...project,
      createdAt: project.createdAt.toISOString(),
      updatedAt: project.updatedAt.toISOString(),
      notes: project.notes.map((n) => ({
        ...n,
        createdAt: n.createdAt.toISOString(),
      })),
    })
  } catch (error) {
    console.error('[GET /api/coding/projects/[id]]', error)
    return apiError.internal()
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  const { id } = await params
  if (!id.trim()) return apiError.badRequest('ID proyek wajib diisi.')

  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return apiError.badRequest('Body JSON tidak valid.')
  }

  const parsed = updateCodingProjectSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(
      flattened.fieldErrors,
      flattened.formErrors[0] ?? 'Data yang dikirim tidak valid.'
    )
  }

  try {
    // Pastikan proyek ada dan milik userId yang sedang login
    const existing = await prisma.codingProject.findFirst({
      where: { id, userId },
      select: { id: true },
    })

    if (!existing) return apiError.notFound('Proyek tidak ditemukan.')

    const updated = await prisma.codingProject.update({
      where: { id: existing.id },
      data: parsed.data,
    })

    return ok(
      {
        ...updated,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
      'Proyek berhasil diperbarui.'
    )
  } catch (error) {
    console.error('[PATCH /api/coding/projects/[id]]', error)
    return apiError.internal()
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  const { id } = await params
  if (!id.trim()) return apiError.badRequest('ID proyek wajib diisi.')

  try {
    const existing = await prisma.codingProject.findFirst({
      where: { id, userId },
      select: { id: true },
    })

    if (!existing) return apiError.notFound('Proyek tidak ditemukan.')

    await prisma.codingProject.delete({
      where: { id: existing.id },
    })

    return ok({ id: existing.id }, 'Proyek berhasil dihapus.')
  } catch (error) {
    console.error('[DELETE /api/coding/projects/[id]]', error)
    return apiError.internal()
  }
}
