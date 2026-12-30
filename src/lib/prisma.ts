// =============================================================================
// Selaras — Prisma Client Singleton (Prisma 7 + Neon Serverless Adapter)
// Owner: Orang 4 (Lead Backend)
// =============================================================================

import { PrismaNeon } from '@prisma/adapter-neon'
import { PrismaClient } from '@/generated/prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

function getPrismaClient(): PrismaClient {
  if (!globalForPrisma.prisma) {
    const connectionString = process.env.DATABASE_URL

    if (!connectionString) {
      throw new Error(
        'DATABASE_URL belum diatur. Pastikan .env.local sudah diisi dari dashboard Neon.'
      )
    }

    const adapter = new PrismaNeon({ connectionString })
    globalForPrisma.prisma = new PrismaClient({ adapter })
  }

  return globalForPrisma.prisma
}

// Lazy init so importing this module during build without DATABASE_URL won't crash.
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    if (prop === 'then') return undefined
    const client = getPrismaClient()
    const value = Reflect.get(client, prop, receiver)
    return typeof value === 'function' ? value.bind(client) : value
  },
})
