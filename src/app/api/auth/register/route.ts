// =============================================================================
// REST API — Register Akun Baru (Credentials)
// Endpoint: POST /api/auth/register
// =============================================================================

import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { apiError, created } from '@/lib/api-response'
import { registerSchema } from '@/lib/validators/auth'

export async function POST(request: Request) {
  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return apiError.badRequest('Body JSON tidak valid.')
  }

  const parsed = registerSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(flattened.fieldErrors)
  }

  const { name, email, password } = parsed.data

  try {
    const passwordHash = await bcrypt.hash(password, 12)

    const user = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
          isGuest: false,
        },
        select: {
          id: true,
          email: true,
          name: true,
          image: true,
          isGuest: true,
          createdAt: true,
        },
      })

      await tx.userSettings.create({
        data: { userId: createdUser.id },
      })

      return createdUser
    })

    return created(
      {
        ...user,
        createdAt: user.createdAt.toISOString(),
      },
      'Akun berhasil dibuat.'
    )
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return apiError.conflict('Email sudah terdaftar.')
    }
    console.error('[POST /api/auth/register]', error)
    return apiError.internal()
  }
}
