// =============================================================================
// Selaras — Validasi Zod v4 untuk Modul Habits & Battery Tracker
// =============================================================================

import { z } from 'zod'
import { dateStringSchema, moodLevelSchema } from '@/lib/validators/professional'

const nullableString = (max: number, label: string) =>
  z
    .union([z.string().trim().max(max, `${label} maksimal ${max} karakter.`), z.null()])
    .transform((value) => (value === '' ? null : value))
    .optional()

const habitNameSchema = z
  .string()
  .trim()
  .min(1, 'Nama kebiasaan wajib diisi.')
  .max(100, 'Nama kebiasaan maksimal 100 karakter.')

const sortOrderSchema = z.number().int().min(0).max(9999)

export const createAtomicHabitSchema = z.object({
  name: habitNameSchema,
  description: nullableString(500, 'Deskripsi'),
  category: nullableString(60, 'Kategori'),
  color: nullableString(40, 'Warna'),
  sortOrder: sortOrderSchema.default(0),
  isArchived: z.boolean().default(false),
})

export const updateAtomicHabitSchema = z
  .object({
    name: habitNameSchema.optional(),
    description: nullableString(500, 'Deskripsi'),
    category: nullableString(60, 'Kategori'),
    color: nullableString(40, 'Warna'),
    sortOrder: sortOrderSchema.optional(),
    isArchived: z.boolean().optional(),
  })
  .refine(
    (data) => Object.values(data).some((v) => v !== undefined),
    'Minimal ada 1 field yang diubah.'
  )

export const atomicHabitQuerySchema = z.object({
  includeArchived: z.enum(['true', 'false']).optional(),
})

export const upsertAtomicHabitLogSchema = z.object({
  habitId: z.string().trim().min(1, 'habitId wajib diisi.'),
  date: dateStringSchema,
  completed: z.boolean().default(false),
  note: nullableString(1000, 'Catatan'),
})

export const createButterflyChallengeSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, 'Judul tantangan minimal 2 karakter.')
      .max(120, 'Judul tantangan maksimal 120 karakter.')
      .default('Social Butterfly 30 Hari'),
    startDate: dateStringSchema,
    endDate: dateStringSchema,
    isActive: z.boolean().default(true),
  })
  .refine((data) => data.endDate >= data.startDate, {
    path: ['endDate'],
    message: 'Tanggal selesai tidak boleh sebelum tanggal mulai.',
  })

export const butterflyQuerySchema = z.object({
  activeOnly: z.enum(['true', 'false']).optional(),
})

export const upsertButterflyLogSchema = z.object({
  challengeId: z.string().trim().min(1, 'challengeId wajib diisi.'),
  date: dateStringSchema,
  greetFirst: z.boolean().default(false),
  askOpenQuestion: z.boolean().default(false),
  activeListening: z.boolean().default(false),
  stayCalmEnergy: z.boolean().default(false),
  note: nullableString(1000, 'Catatan'),
})

export const upsertSocialBatteryLogSchema = z.object({
  date: dateStringSchema,
  batteryLevel: z
    .number()
    .int('Level baterai harus bilangan bulat.')
    .min(0, 'Level baterai minimal 0%.')
    .max(100, 'Level baterai maksimal 100%.'),
  mood: moodLevelSchema,
  energyDrainers: z.string().trim().max(2000).default(''),
  energyGainers: z.string().trim().max(2000).default(''),
  boundaryKept: z.string().trim().max(2000).default(''),
  note: nullableString(2000, 'Catatan'),
})

export const batteryQuerySchema = z.object({
  date: dateStringSchema.optional(),
  from: dateStringSchema.optional(),
  to: dateStringSchema.optional(),
})
