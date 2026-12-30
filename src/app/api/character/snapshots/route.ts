// =============================================================================
// REST API — Character Snapshots (GET list & POST create)
// Endpoint: /api/character/snapshots
// =============================================================================

import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, created, ok } from '@/lib/api-response'
import {
  ALL_CHARACTER_TRAITS,
  createCharacterSnapshotSchema,
  toCharacterScoreMap,
} from '@/lib/validators/character-mindfulness'

export async function GET() {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  try {
    const snapshots = await prisma.characterSnapshot.findMany({
      where: { userId },
      include: {
        scores: { select: { trait: true, score: true } },
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    })

    return ok(
      snapshots.map((s) => ({
        id: s.id,
        label: s.label,
        date: s.date,
        note: s.note,
        scores: toCharacterScoreMap(s.scores),
        createdAt: s.createdAt.toISOString(),
      }))
    )
  } catch (error) {
    console.error('[GET /api/character/snapshots]', error)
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

  const parsed = createCharacterSnapshotSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(flattened.fieldErrors)
  }

  const { label, date, note, scores } = parsed.data

  try {
    const snapshot = await prisma.$transaction(async (tx) => {
      const createdSnapshot = await tx.characterSnapshot.create({
        data: {
          userId,
          label,
          date,
          note: note ?? null,
        },
      })

      await tx.characterSnapshotScore.createMany({
        data: ALL_CHARACTER_TRAITS.map((trait) => ({
          snapshotId: createdSnapshot.id,
          trait,
          score: scores[trait],
        })),
      })

      return createdSnapshot
    })

    return created(
      {
        id: snapshot.id,
        label: snapshot.label,
        date: snapshot.date,
        note: snapshot.note,
        scores,
        createdAt: snapshot.createdAt.toISOString(),
      },
      'Snapshot karakter berhasil disimpan.'
    )
  } catch (error) {
    console.error('[POST /api/character/snapshots]', error)
    return apiError.internal()
  }
}
