// =============================================================================
// REST API — Coding Bug Logs (GET list & POST create)
// Endpoint: /api/coding/bugs
// =============================================================================

import { z } from 'zod'
import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, created, ok } from '@/lib/api-response'
import {
  bugLogQuerySchema,
  createBugLogSchema,
} from '@/lib/validators/coding-extras'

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

export async function GET(request: Request) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  try {
    const { searchParams } = new URL(request.url)
    const queryParsed = bugLogQuerySchema.safeParse({
      tag: searchParams.get('tag') || undefined,
      projectId: searchParams.get('projectId') || undefined,
      q: searchParams.get('q') || undefined,
    })

    if (!queryParsed.success) {
      const flattened = z.flattenError(queryParsed.error)
      return apiError.validation(flattened.fieldErrors, 'Parameter filter tidak valid.')
    }

    const { tag, projectId, q } = queryParsed.data

    const bugs = await prisma.bugLog.findMany({
      where: {
        userId,
        ...(projectId ? { projectId } : {}),
        ...(tag
          ? {
              tags: {
                some: {
                  tag: { name: tag, userId },
                },
              },
            }
          : {}),
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: 'insensitive' } },
                { errorMessage: { contains: q, mode: 'insensitive' } },
                { rootCause: { contains: q, mode: 'insensitive' } },
                { solution: { contains: q, mode: 'insensitive' } },
                { codeLanguage: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        tags: {
          include: {
            tag: { select: { id: true, name: true, color: true } },
          },
        },
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    })

    return ok(bugs.map(serializeBugLog))
  } catch (error) {
    console.error('[GET /api/coding/bugs]', error)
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

  const parsed = createBugLogSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(flattened.fieldErrors)
  }

  const { tags, projectId, ...bugFields } = parsed.data
  const uniqueTagNames = Array.from(new Set(tags))

  try {
    if (projectId) {
      const project = await prisma.codingProject.findFirst({
        where: { id: projectId, userId },
        select: { id: true },
      })
      if (!project) return apiError.notFound('Proyek tidak ditemukan.')
    }

    const bug = await prisma.$transaction(async (tx) => {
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

      return tx.bugLog.create({
        data: {
          ...bugFields,
          userId,
          projectId: projectId ?? null,
          tags: {
            create: tagRecords.map((t) => ({ tagId: t.id })),
          },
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

    return created(serializeBugLog(bug), 'Log bug berhasil disimpan.')
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return apiError.conflict('Data bug atau tag berbenturan.')
    }
    console.error('[POST /api/coding/bugs]', error)
    return apiError.internal()
  }
}
