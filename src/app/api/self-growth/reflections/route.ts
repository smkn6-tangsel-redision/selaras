// =============================================================================
// REST API — Self-Growth Periodic Reflections (GET filter & PUT upsert)
// Endpoint: /api/self-growth/reflections
// =============================================================================

import { z } from 'zod'
import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, ok } from '@/lib/api-response'
import {
  periodicReflectionQuerySchema,
  upsertPeriodicReflectionSchema,
} from '@/lib/validators/self-growth'

export async function GET(request: Request) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  try {
    const { searchParams } = new URL(request.url)
    const queryParsed = periodicReflectionQuerySchema.safeParse({
      periodType: searchParams.get('periodType') || undefined,
      periodKey: searchParams.get('periodKey') || undefined,
    })

    if (!queryParsed.success) {
      const flattened = z.flattenError(queryParsed.error)
      return apiError.validation(flattened.fieldErrors, 'Parameter filter tidak valid.')
    }

    const { periodType, periodKey } = queryParsed.data

    const reflections = await prisma.periodicReflection.findMany({
      where: {
        userId,
        ...(periodType ? { periodType } : {}),
        ...(periodKey ? { periodKey } : {}),
      },
      orderBy: [{ periodKey: 'desc' }, { updatedAt: 'desc' }],
    })

    return ok(
      reflections.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      }))
    )
  } catch (error) {
    console.error('[GET /api/self-growth/reflections]', error)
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

  const parsed = upsertPeriodicReflectionSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(flattened.fieldErrors)
  }

  const { periodType, periodKey, ...fields } = parsed.data

  try {
    const reflection = await prisma.periodicReflection.upsert({
      where: {
        userId_periodType_periodKey: {
          userId,
          periodType,
          periodKey,
        },
      },
      create: {
        userId,
        periodType,
        periodKey,
        ...fields,
      },
      update: fields,
    })

    return ok(
      {
        ...reflection,
        createdAt: reflection.createdAt.toISOString(),
        updatedAt: reflection.updatedAt.toISOString(),
      },
      'Refleksi berkala berhasil disimpan.'
    )
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return apiError.conflict('Refleksi untuk periode ini sudah ada.')
    }
    console.error('[PUT /api/self-growth/reflections]', error)
    return apiError.internal()
  }
}
