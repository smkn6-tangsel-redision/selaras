// =============================================================================
// REST API — User Settings (GET default-if-missing & PATCH)
// Endpoint: /api/settings
// =============================================================================

import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, ok } from '@/lib/api-response'
import { updateSettingsSchema } from '@/lib/validators/settings'
import type { UserSettings } from '@/types'

function formatSettings(row: {
  theme: UserSettings['theme']
  modProfessional: boolean
  modSelfGrowth: boolean
  modCoding: boolean
  modHabits: boolean
  modCharacter: boolean
  modMindfulness: boolean
  updatedAt: Date
}): UserSettings {
  return {
    theme: row.theme,
    enabledModules: {
      professional: row.modProfessional,
      selfGrowth: row.modSelfGrowth,
      coding: row.modCoding,
      habits: row.modHabits,
      character: row.modCharacter,
      mindfulness: row.modMindfulness,
    },
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function GET() {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  try {
    const settings = await prisma.userSettings.upsert({
      where: { userId },
      update: {},
      create: { userId },
    })

    return ok(formatSettings(settings))
  } catch (error) {
    console.error('[GET /api/settings]', error)
    return apiError.internal()
  }
}

export async function PATCH(request: Request) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return apiError.badRequest('Body JSON tidak valid.')
  }

  const parsed = updateSettingsSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(
      flattened.fieldErrors,
      flattened.formErrors[0] ?? 'Data pengaturan tidak valid.'
    )
  }

  const { theme, enabledModules } = parsed.data
  const data = {
    ...(theme !== undefined ? { theme } : {}),
    ...(enabledModules?.professional !== undefined
      ? { modProfessional: enabledModules.professional }
      : {}),
    ...(enabledModules?.selfGrowth !== undefined
      ? { modSelfGrowth: enabledModules.selfGrowth }
      : {}),
    ...(enabledModules?.coding !== undefined
      ? { modCoding: enabledModules.coding }
      : {}),
    ...(enabledModules?.habits !== undefined
      ? { modHabits: enabledModules.habits }
      : {}),
    ...(enabledModules?.character !== undefined
      ? { modCharacter: enabledModules.character }
      : {}),
    ...(enabledModules?.mindfulness !== undefined
      ? { modMindfulness: enabledModules.mindfulness }
      : {}),
  }

  try {
    const settings = await prisma.userSettings.upsert({
      where: { userId },
      update: data,
      create: { userId, ...data },
    })

    return ok(formatSettings(settings), 'Pengaturan berhasil diperbarui.')
  } catch (error) {
    console.error('[PATCH /api/settings]', error)
    return apiError.internal()
  }
}
