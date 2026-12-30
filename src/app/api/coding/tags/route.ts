// =============================================================================
// REST API — Coding Tags (GET, POST, DELETE ?id=)
// Endpoint: /api/coding/tags
// =============================================================================

import { z } from 'zod'
import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, created, ok } from '@/lib/api-response'
import { createTagSchema } from '@/lib/validators/coding-extras'

export async function GET() {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  try {
    const tags = await prisma.tag.findMany({
      where: { userId },
      select: { id: true, name: true, color: true },
      orderBy: { name: 'asc' },
    })

    return ok(tags)
  } catch (error) {
    console.error('[GET /api/coding/tags]', error)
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

  const parsed = createTagSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(flattened.fieldErrors)
  }

  try {
    const tag = await prisma.tag.create({
      data: {
        userId,
        name: parsed.data.name,
        color: parsed.data.color ?? null,
      },
      select: { id: true, name: true, color: true },
    })

    return created(tag, 'Tag berhasil dibuat.')
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return apiError.conflict('Tag dengan nama tersebut sudah ada.')
    }
    console.error('[POST /api/coding/tags]', error)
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
    const result = await prisma.tag.deleteMany({
      where: { id, userId },
    })

    if (result.count === 0) return apiError.notFound('Tag tidak ditemukan.')

    return ok({ id }, 'Tag berhasil dihapus.')
  } catch (error) {
    console.error('[DELETE /api/coding/tags]', error)
    return apiError.internal()
  }
}
