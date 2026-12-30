// =============================================================================
// REST API — Coding Projects (GET list & POST create)
// Endpoint: /api/coding/projects
// Contoh pola CRUD standar untuk ke-6 modul lainnya.
// =============================================================================

import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, created, ok } from '@/lib/api-response'
import {
  codingProjectQuerySchema,
  createCodingProjectSchema,
} from '@/lib/validators/coding'

export async function GET(request: Request) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  try {
    const { searchParams } = new URL(request.url)
    const queryParsed = codingProjectQuerySchema.safeParse({
      status: searchParams.get('status') || undefined,
      q: searchParams.get('q')?.trim() || undefined,
    })

    if (!queryParsed.success) {
      const flattened = z.flattenError(queryParsed.error)
      return apiError.validation(flattened.fieldErrors, 'Parameter filter tidak valid.')
    }

    const { status, q } = queryParsed.data

    const projects = await prisma.codingProject.findMany({
      where: {
        userId, // Selalu terikat ke userId dari session server
        ...(status ? { status } : {}),
      },
      include: {
        notes: {
          where: { userId },
          orderBy: { date: 'desc' },
          take: 5,
        },
      },
      orderBy: [{ updatedAt: 'desc' }],
    })

    const needle = q?.toLowerCase()
    const filtered = needle
      ? projects.filter((p) =>
          [p.title, p.description ?? '', p.techStack.join(' ')].some((field) =>
            field.toLowerCase().includes(needle)
          )
        )
      : projects

    const data = filtered.map((p) => ({
      ...p,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
      notes: p.notes.map((n) => ({
        ...n,
        createdAt: n.createdAt.toISOString(),
      })),
    }))

    return ok(data)
  } catch (error) {
    console.error('[GET /api/coding/projects]', error)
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

  const parsed = createCodingProjectSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(flattened.fieldErrors)
  }

  try {
    const project = await prisma.codingProject.create({
      data: {
        ...parsed.data,
        userId, // Abaikan userId dari body (kalau ada); wajib dari session
      },
    })

    return created(
      {
        ...project,
        notes: [],
        createdAt: project.createdAt.toISOString(),
        updatedAt: project.updatedAt.toISOString(),
      },
      'Proyek berhasil dibuat.'
    )
  } catch (error) {
    console.error('[POST /api/coding/projects]', error)
    return apiError.internal()
  }
}
