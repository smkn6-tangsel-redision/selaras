// =============================================================================
// REST API — Coding Bug Log Detail (GET, PATCH, DELETE)
// Endpoint: /api/coding/bugs/[id]
// =============================================================================

import { z } from 'zod'
import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, ok } from '@/lib/api-response'
import { updateBugLogSchema } from '@/lib/validators/coding-extras'

type RouteContext = {
  params: Promise<{ id: string }>
}

function serializeBugLog(bug: {
  id: string
  projectId: string | null
  date: string
  title: string
  errorMessage: string
  rootCause: string
  solution: string
  codeSnippet: string | null
  codeLanguage: string | null
  createdAt: Date
  updatedAt: Date
  tags: Array<{ tag: { id: string; name: string; color: string | null } }>
}) {
  return {
    id: bug.id,
    projectId: bug.projectId,
    date: bug.date,
    title: bug.title,
    errorMessage: bug.errorMessage,
    rootCause: bug.rootCause,
    solution: bug.solution,
    codeSnippet: bug.codeSnippet,
    codeLanguage: bug.codeLanguage,
    tags: bug.tags.map((bt) => bt.tag),
    createdAt: bug.createdAt.toISOString(),
    updatedAt: bug.updatedAt.toISOString(),
  }
}

export async function GET(_request: Request, { params }: RouteContext) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  const { id } = await params
  if (!id.trim()) return apiError.badRequest('ID bug wajib diisi.')

  try {
    const bug = await prisma.bugLog.findFirst({
      where: { id, userId },
      include: {
        tags: {
          include: {
            tag: { select: { id: true, name: true, color: true } },
          },
        },
      },
    })

    if (!bug) return apiError.notFound('Log bug tidak ditemukan.')

    return ok(serializeBugLog(bug))
  } catch (error) {
    console.error('[GET /api/coding/bugs/[id]]', error)
    return apiError.internal()
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  const { id } = await params
  if (!id.trim()) return apiError.badRequest('ID bug wajib diisi.')

  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return apiError.badRequest('Body JSON tidak valid.')
  }

  const parsed = updateBugLogSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(
      flattened.fieldErrors,
      flattened.formErrors[0] ?? 'Data yang dikirim tidak valid.'
    )
  }

  const { tags, projectId, ...bugFields } = parsed.data

  try {
    const existing = await prisma.bugLog.findFirst({
      where: { id, userId },
      select: { id: true },
    })
    if (!existing) return apiError.notFound('Log bug tidak ditemukan.')

    if (projectId) {
      const project = await prisma.codingProject.findFirst({
        where: { id: projectId, userId },
        select: { id: true },
      })
      if (!project) return apiError.notFound('Proyek tidak ditemukan.')
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (tags !== undefined) {
        const uniqueTagNames = Array.from(new Set(tags))
        const tagRecords = await Promise.all(
          uniqueTagNames.map((name) =>
            tx.tag.upsert({
              where: { userId_name: { userId, name } },
              update: {},
              create: { userId, name },
              select: { id: true },
            })
          )
        )

        await tx.bugLogTag.deleteMany({ where: { bugLogId: existing.id } })
        if (tagRecords.length > 0) {
          await tx.bugLogTag.createMany({
            data: tagRecords.map((t) => ({ bugLogId: existing.id, tagId: t.id })),
            skipDuplicates: true,
          })
        }
      }

      return tx.bugLog.update({
        where: { id: existing.id },
        data: {
          ...bugFields,
          ...(projectId !== undefined ? { projectId } : {}),
        },
        include: {
          tags: {
            include: {
              tag: { select: { id: true, name: true, color: true } },
            },
          },
        },
      })
    })

    return ok(serializeBugLog(updated), 'Log bug berhasil diperbarui.')
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2025') return apiError.notFound('Log bug tidak ditemukan.')
      if (error.code === 'P2002') return apiError.conflict('Data bug atau tag berbenturan.')
    }
    console.error('[PATCH /api/coding/bugs/[id]]', error)
    return apiError.internal()
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  const { id } = await params
  if (!id.trim()) return apiError.badRequest('ID bug wajib diisi.')

  try {
    const result = await prisma.bugLog.deleteMany({
      where: { id, userId },
    })

    if (result.count === 0) return apiError.notFound('Log bug tidak ditemukan.')

    return ok({ id }, 'Log bug berhasil dihapus.')
  } catch (error) {
    console.error('[DELETE /api/coding/bugs/[id]]', error)
    return apiError.internal()
  }
}
