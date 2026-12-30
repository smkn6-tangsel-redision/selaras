// =============================================================================
// REST API — Coding Project Notes (GET, POST, DELETE ?noteId=)
// Endpoint: /api/coding/projects/[id]/notes
// =============================================================================

import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, created, ok } from '@/lib/api-response'
import { createProjectNoteSchema } from '@/lib/validators/coding-extras'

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
      where: { id, userId },
      select: { id: true },
    })
    if (!project) return apiError.notFound('Proyek tidak ditemukan.')

    const notes = await prisma.codingProjectNote.findMany({
      where: { projectId: id, userId },
      select: {
        id: true,
        projectId: true,
        date: true,
        content: true,
        createdAt: true,
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    })

    return ok(
      notes.map((n) => ({
        ...n,
        createdAt: n.createdAt.toISOString(),
      }))
    )
  } catch (error) {
    console.error('[GET /api/coding/projects/[id]/notes]', error)
    return apiError.internal()
  }
}

export async function POST(request: Request, { params }: RouteContext) {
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

  const parsed = createProjectNoteSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(flattened.fieldErrors)
  }

  try {
    const project = await prisma.codingProject.findFirst({
      where: { id, userId },
      select: { id: true },
    })
    if (!project) return apiError.notFound('Proyek tidak ditemukan.')

    const note = await prisma.codingProjectNote.create({
      data: {
        userId,
        projectId: id,
        date: parsed.data.date,
        content: parsed.data.content,
      },
      select: {
        id: true,
        projectId: true,
        date: true,
        content: true,
        createdAt: true,
      },
    })

    return created(
      {
        ...note,
        createdAt: note.createdAt.toISOString(),
      },
      'Catatan proyek berhasil ditambahkan.'
    )
  } catch (error) {
    console.error('[POST /api/coding/projects/[id]/notes]', error)
    return apiError.internal()
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  const { id } = await params
  if (!id.trim()) return apiError.badRequest('ID proyek wajib diisi.')

  const { searchParams } = new URL(request.url)
  const noteId = searchParams.get('noteId')?.trim()
  if (!noteId) return apiError.badRequest('Parameter query noteId wajib diisi.')

  try {
    const project = await prisma.codingProject.findFirst({
      where: { id, userId },
      select: { id: true },
    })
    if (!project) return apiError.notFound('Proyek tidak ditemukan.')

    const result = await prisma.codingProjectNote.deleteMany({
      where: { id: noteId, projectId: id, userId },
    })

    if (result.count === 0) return apiError.notFound('Catatan tidak ditemukan.')

    return ok({ id: noteId }, 'Catatan proyek berhasil dihapus.')
  } catch (error) {
    console.error('[DELETE /api/coding/projects/[id]/notes]', error)
    return apiError.internal()
  }
}
