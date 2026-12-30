// =============================================================================
// REST API — Profil User Aktif
// Endpoint: GET /api/auth/me
// =============================================================================

import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, ok } from '@/lib/api-response'

export async function GET() {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        image: true,
        isGuest: true,
        createdAt: true,
      },
    })

    if (!user) {
      return apiError.unauthorized('Akun tidak ditemukan.')
    }

    return ok({
      ...user,
      createdAt: user.createdAt.toISOString(),
    })
  } catch (error) {
    console.error('[GET /api/auth/me]', error)
    return apiError.internal()
  }
}
