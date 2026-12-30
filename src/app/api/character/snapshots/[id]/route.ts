// =============================================================================
// REST API — Character Snapshot Detail (GET, DELETE)
// Endpoint: /api/character/snapshots/[id]
// =============================================================================

import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, ok } from '@/lib/api-response'
import { toCharacterScoreMap } from '@/lib/validators/character-mindfulness'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, { params }: RouteContext) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  const { id } = await params
  if (!id.trim()) return apiError.badRequest('ID snapshot wajib diisi.')

  try {
    const snapshot = await prisma.characterSnapshot.findFirst({
      where: { id, userId },
      include: {
        scores: { select: { trait: true, score: true } },
      },
    })

    if (!snapshot) return apiError.notFound('Snapshot tidak ditemukan.')

    return ok({
      id: snapshot.id,
      label: snapshot.label,
      date: snapshot.date,
      note: snapshot.note,
      scores: toCharacterScoreMap(snapshot.scores),
      createdAt: snapshot.createdAt.toISOString(),
    })
  } catch (error) {
    console.error('[GET /api/character/snapshots/[id]]', error)
    return apiError.internal()
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  const { id } = await params
  if (!id.trim()) return apiError.badRequest('ID snapshot wajib diisi.')

  try {
    const result = await prisma.characterSnapshot.deleteMany({
      where: { id, userId },
    })

    if (result.count === 0) return apiError.notFound('Snapshot tidak ditemukan.')

    return ok({ id }, 'Snapshot berhasil dihapus.')
  } catch (error) {
    console.error('[DELETE /api/character/snapshots/[id]]', error)
    return apiError.internal()
  }
}
