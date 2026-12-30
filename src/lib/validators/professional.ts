// =============================================================================
// Selaras — Validasi Zod v4 untuk Modul Profesional & Portofolio
// =============================================================================

import { z } from 'zod'
import { optionalUrlSchema } from '@/lib/validators/coding'

export const moodLevelSchema = z.enum(['GREAT', 'GOOD', 'OKAY', 'LOW', 'DRAINED'])

export const dateStringSchema = z
  .string()
  .trim()
  .pipe(z.iso.date('Format tanggal harus YYYY-MM-DD.'))

const nullableText = (max: number, label: string) =>
  z
    .union([z.string().trim().max(max, `${label} maksimal ${max} karakter.`), z.null()])
    .transform((value) => (value === '' ? null : value))
    .optional()

const compassTitleSchema = z
  .string()
  .trim()
  .min(2, 'Judul kompas minimal 2 karakter.')
  .max(120, 'Judul kompas maksimal 120 karakter.')

const technicalSkillsSchema = z
  .array(z.string().trim().min(1).max(160))
  .max(3, 'Maksimal 3 target skill teknis.')

const workAttitudesSchema = z
  .array(z.string().trim().min(1).max(160))
  .max(3, 'Maksimal 3 target sikap kerja.')

const initialFearsSchema = z
  .string()
  .trim()
  .max(3000, 'Catatan ketakutan awal maksimal 3000 karakter.')

export const createCompassSchema = z
  .object({
    title: compassTitleSchema.default('Kompas 30 Hari'),
    startDate: dateStringSchema,
    endDate: dateStringSchema,
    isActive: z.boolean().default(true),
    technicalSkills: technicalSkillsSchema.default([]),
    workAttitudes: workAttitudesSchema.default([]),
    initialFears: initialFearsSchema.default(''),
    closingLetter: nullableText(5000, 'Surat penutup'),
  })
  .refine((data) => data.endDate >= data.startDate, {
    path: ['endDate'],
    message: 'Tanggal selesai tidak boleh sebelum tanggal mulai.',
  })

export const updateCompassSchema = z
  .object({
    id: z.string().trim().min(1, 'ID kompas tidak valid.').optional(),
    title: compassTitleSchema.optional(),
    startDate: dateStringSchema.optional(),
    endDate: dateStringSchema.optional(),
    isActive: z.boolean().optional(),
    technicalSkills: technicalSkillsSchema.optional(),
    workAttitudes: workAttitudesSchema.optional(),
    initialFears: initialFearsSchema.optional(),
    closingLetter: nullableText(5000, 'Surat penutup'),
  })
  .superRefine((data, ctx) => {
    const { id: _id, ...fields } = data
    void _id
    if (!Object.values(fields).some((v) => v !== undefined)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Minimal ada 1 field yang diubah.',
      })
    }
    if (data.startDate !== undefined && data.endDate !== undefined && data.endDate < data.startDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'Tanggal selesai tidak boleh sebelum tanggal mulai.',
      })
    }
  })

const energyLevelSchema = z
  .number()
  .int('Level energi harus bilangan bulat.')
  .min(1, 'Level energi minimal 1.')
  .max(5, 'Level energi maksimal 5.')

const logTextSchema = z.string().trim().max(3000)

export const upsertProfessionalDailyLogSchema = z.object({
  date: dateStringSchema,
  energyLevel: energyLevelSchema,
  mood: moodLevelSchema,
  learnedToday: logTextSchema.default(''),
  smallWin: logTextSchema.default(''),
  hardMoment: logTextSchema.default(''),
  improvementTomorrow: logTextSchema.default(''),
})

export const updateProfessionalDailyLogSchema = z
  .object({
    date: dateStringSchema.optional(),
    energyLevel: energyLevelSchema.optional(),
    mood: moodLevelSchema.optional(),
    learnedToday: logTextSchema.optional(),
    smallWin: logTextSchema.optional(),
    hardMoment: logTextSchema.optional(),
    improvementTomorrow: logTextSchema.optional(),
  })
  .refine(
    (data) => Object.values(data).some((v) => v !== undefined),
    'Minimal ada 1 field yang diubah.'
  )

export const professionalLogQuerySchema = z.object({
  date: dateStringSchema.optional(),
  from: dateStringSchema.optional(),
  to: dateStringSchema.optional(),
})

const achievementTitleSchema = z
  .string()
  .trim()
  .min(2, 'Judul pencapaian minimal 2 karakter.')
  .max(150, 'Judul pencapaian maksimal 150 karakter.')

const skillsUsedSchema = z
  .array(z.string().trim().min(1).max(60))
  .max(15, 'Maksimal 15 skill.')

const measurableResultSchema = z
  .string()
  .trim()
  .min(2, 'Hasil terukur minimal 2 karakter.')
  .max(3000, 'Hasil terukur maksimal 3000 karakter.')

export const createAchievementSchema = z.object({
  title: achievementTitleSchema,
  roleOrContext: nullableText(120, 'Peran atau konteks'),
  date: dateStringSchema,
  skillsUsed: skillsUsedSchema.default([]),
  measurableResult: measurableResultSchema,
  link: optionalUrlSchema,
})

export const updateAchievementSchema = z
  .object({
    title: achievementTitleSchema.optional(),
    roleOrContext: nullableText(120, 'Peran atau konteks'),
    date: dateStringSchema.optional(),
    skillsUsed: skillsUsedSchema.optional(),
    measurableResult: measurableResultSchema.optional(),
    link: optionalUrlSchema,
  })
  .refine(
    (data) => Object.values(data).some((v) => v !== undefined),
    'Minimal ada 1 field yang diubah.'
  )

export const achievementQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  month: z
    .string()
    .trim()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Format bulan harus YYYY-MM.')
    .optional(),
})
