// =============================================================================
// REST API — Morning Intentions (GET list or ?date=, PUT upsert)
// Endpoint: /api/mindfulness/intentions
// =============================================================================

import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, ok } from '@/lib/api-response'
import {
  dateStringSchema,
  upsertMorningIntentionSchema,
} from '@/lib/validators/character-mindfulness'

export async function GET(request: Request) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  try {
    const { searchParams } = new URL(request.url)
    const dateParam = searchParams.get('date') || undefined

    if (dateParam) {
      const parsedDate = dateStringSchema.safeParse(dateParam)
      if (!parsedDate.success) {
        return apiError.validation({ date: ['Format tanggal harus YYYY-MM-DD.'] })
      }

      const item = await prisma.morningIntention.findUnique({
        where: { userId_date: { userId, date: parsedDate.data } },
      })

      if (!item) return ok(null)

      return ok({
        id: item.id,
        date: item.date,
        quoteOrPrinciple: item.quoteOrPrinciple,
        morningNote: item.morningNote,
        concreteApplication: item.concreteApplication,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      })
    }

    const items = await prisma.morningIntention.findMany({
      where: { userId },
      orderBy: { date: 'desc' },
    })

    return ok(
      items.map((item) => ({
        id: item.id,
        date: item.date,
        quoteOrPrinciple: item.quoteOrPrinciple,
        morningNote: item.morningNote,
        concreteApplication: item.concreteApplication,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      }))
    )
  } catch (error) {
    console.error('[GET /api/mindfulness/intentions]', error)
    return apiError.internal()
  }
}

export async function PUT(request: Request) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return apiError.badRequest('Body JSON tidak valid.')
  }

  const parsed = upsertMorningIntentionSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(flattened.fieldErrors)
  }

  const { date, quoteOrPrinciple, morningNote, concreteApplication } = parsed.data

  try {
    const item = await prisma.morningIntention.upsert({
      where: { userId_date: { userId, date } },
      update: { quoteOrPrinciple, morningNote, concreteApplication },
      create: { userId, date, quoteOrPrinciple, morningNote, concreteApplication },
    })

    return ok(
      {
        id: item.id,
        date: item.date,
        quoteOrPrinciple: item.quoteOrPrinciple,
        morningNote: item.morningNote,
        concreteApplication: item.concreteApplication,
        createdAt: item.createdAt.toISOString(),
        updatedAt: item.updatedAt.toISOString(),
      },
      'Niat pagi berhasil disimpan.'
    )
  } catch (error) {
    console.error('[PUT /api/mindfulness/intentions]', error)
    return apiError.internal()
  }
}
