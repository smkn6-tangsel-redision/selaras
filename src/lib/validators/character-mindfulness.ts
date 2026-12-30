// =============================================================================
// Selaras — Validasi Zod v4 untuk Modul Character & Mindfulness
// =============================================================================

import { z } from 'zod'
import type { CharacterScoreMap, CharacterTrait } from '@/types'

export const ALL_CHARACTER_TRAITS: readonly CharacterTrait[] = [
  'DISCIPLINE',
  'EMPATHY',
  'PATIENCE',
  'HONESTY',
  'FOCUS',
  'GRATITUDE',
  'RESILIENCE',
  'HUMILITY',
  'RESPONSIBILITY',
] as const

export const dateStringSchema = z.iso.date('Format tanggal harus YYYY-MM-DD.')

export const characterTraitSchema = z.enum([
  'DISCIPLINE',
  'EMPATHY',
  'PATIENCE',
  'HONESTY',
  'FOCUS',
  'GRATITUDE',
  'RESILIENCE',
  'HUMILITY',
  'RESPONSIBILITY',
])

export const characterScoreSchema = z
  .number()
  .int('Skor harus bilangan bulat.')
  .min(1, 'Skor minimal 1.')
  .max(10, 'Skor maksimal 10.')

export const characterScoreMapSchema = z.object({
  DISCIPLINE: characterScoreSchema,
  EMPATHY: characterScoreSchema,
  PATIENCE: characterScoreSchema,
  HONESTY: characterScoreSchema,
  FOCUS: characterScoreSchema,
  GRATITUDE: characterScoreSchema,
  RESILIENCE: characterScoreSchema,
  HUMILITY: characterScoreSchema,
  RESPONSIBILITY: characterScoreSchema,
})

export const createCharacterSnapshotSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, 'Label snapshot wajib diisi.')
    .max(120, 'Label snapshot maksimal 120 karakter.'),
  date: dateStringSchema,
  note: z.string().trim().max(2000, 'Catatan maksimal 2000 karakter.').nullable().optional(),
  scores: characterScoreMapSchema,
})

export const upsertMorningIntentionSchema = z.object({
  date: dateStringSchema,
  quoteOrPrinciple: z.string().trim().max(1000, 'Kutipan maksimal 1000 karakter.').default(''),
  morningNote: z.string().trim().max(5000, 'Catatan pagi maksimal 5000 karakter.').default(''),
  concreteApplication: z
    .string()
    .trim()
    .max(5000, 'Penerapan konkret maksimal 5000 karakter.')
    .default(''),
})

export const upsertCharacterHabitSchema = z.object({
  date: dateStringSchema,
  trait: characterTraitSchema,
  completed: z.boolean(),
  actionNote: z.string().trim().max(2000, 'Catatan aksi maksimal 2000 karakter.').default(''),
})

export function toCharacterScoreMap(
  rows: ReadonlyArray<{ trait: CharacterTrait; score: number }>
): CharacterScoreMap {
  const map: CharacterScoreMap = {
    DISCIPLINE: 1,
    EMPATHY: 1,
    PATIENCE: 1,
    HONESTY: 1,
    FOCUS: 1,
    GRATITUDE: 1,
    RESILIENCE: 1,
    HUMILITY: 1,
    RESPONSIBILITY: 1,
  }
  for (const row of rows) {
    map[row.trait] = row.score
  }
  return map
}
