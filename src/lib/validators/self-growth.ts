// =============================================================================
// Selaras — Validasi Zod v4 untuk Modul Pengembangan Diri (5-in-1 & Refleksi)
// =============================================================================

import { z } from 'zod'
import { dateStringSchema } from '@/lib/validators/professional'

export const reflectionPeriodTypeSchema = z.enum(['WEEKLY', 'MONTHLY'])

const WEEKLY_KEY_REGEX = /^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/
const MONTHLY_KEY_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/

export const focusItemInputSchema = z.object({
  order: z
    .number()
    .int('Urutan fokus harus bilangan bulat.')
    .min(1, 'Urutan fokus antara 1 sampai 3.')
    .max(3, 'Urutan fokus antara 1 sampai 3.'),
  text: z.string().trim().max(500, 'Teks fokus maksimal 500 karakter.').default(''),
  isDone: z.boolean().default(false),
})

export const upsertSelfGrowthDailySchema = z.object({
  date: dateStringSchema,
  morningPages: z.string().trim().max(10000).default(''),
  futureSelfVisualization: z.string().trim().max(5000).default(''),
  emotionReflection: z.string().trim().max(5000).default(''),
  gratitudeClosing: z.string().trim().max(5000).default(''),
  focusItems: z
    .array(focusItemInputSchema)
    .max(3, 'Maksimal 3 item fokus harian.')
    .default([])
    .refine(
      (items) => new Set(items.map((item) => item.order)).size === items.length,
      'Urutan focus item (order 1–3) tidak boleh duplikat.'
    ),
})

export const selfGrowthDailyQuerySchema = z.object({
  date: dateStringSchema.optional(),
  from: dateStringSchema.optional(),
  to: dateStringSchema.optional(),
})

export const upsertPeriodicReflectionSchema = z
  .object({
    periodType: reflectionPeriodTypeSchema,
    periodKey: z.string().trim().min(1, 'periodKey wajib diisi.'),
    growthSummary: z.string().trim().max(5000).default(''),
    emotionalLessons: z.string().trim().max(5000).default(''),
    skillProgress: z.string().trim().max(5000).default(''),
    nextPeriodTarget: z.string().trim().max(5000).default(''),
  })
  .superRefine((data, ctx) => {
    const valid =
      data.periodType === 'WEEKLY'
        ? WEEKLY_KEY_REGEX.test(data.periodKey)
        : MONTHLY_KEY_REGEX.test(data.periodKey)
    if (!valid) {
      ctx.addIssue({
        code: 'custom',
        path: ['periodKey'],
        message:
          data.periodType === 'WEEKLY'
            ? 'Format periodKey mingguan harus YYYY-Www (contoh: 2026-W52).'
            : 'Format periodKey bulanan harus YYYY-MM (contoh: 2026-12).',
      })
    }
  })

export const periodicReflectionQuerySchema = z.object({
  periodType: reflectionPeriodTypeSchema.optional(),
  periodKey: z.string().trim().max(20).optional(),
})
