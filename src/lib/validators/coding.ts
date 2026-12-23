// =============================================================================
// Selaras — Validasi Zod v4 untuk Modul Coding (Projects)
// Catatan: Pakai z.url() & z.iso.date() (standar Zod v4) dan blokir URL non-http.
// =============================================================================

import { z } from 'zod'

const safeHttpUrlSchema = z
  .url('Format URL tidak valid.')
  .refine(
    (value) => value.startsWith('https://') || value.startsWith('http://'),
    'URL harus diawali http:// atau https://'
  )

const optionalUrlSchema = z
  .union([safeHttpUrlSchema, z.literal(''), z.null()])
  .transform((value) => (value === '' ? null : value))
  .optional()

const optionalDateStringSchema = z
  .union([
    z.iso.date('Format tanggal harus YYYY-MM-DD.'),
    z.literal(''),
    z.null(),
  ])
  .transform((value) => (value === '' ? null : value))
  .optional()

export const projectStatusSchema = z.enum([
  'NOT_STARTED',
  'IN_PROGRESS',
  'COMPLETED',
])

export const createCodingProjectSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Judul proyek minimal 2 karakter.')
    .max(120, 'Judul proyek maksimal 120 karakter.'),
  description: z
    .string()
    .trim()
    .max(1000, 'Deskripsi maksimal 1000 karakter.')
    .nullable()
    .optional(),
  techStack: z
    .array(z.string().trim().min(1).max(40))
    .max(15, 'Maksimal 15 tech stack.')
    .default([]),
  status: projectStatusSchema.default('NOT_STARTED'),
  progress: z
    .number()
    .int('Progres harus bilangan bulat.')
    .min(0, 'Progres minimal 0%.')
    .max(100, 'Progres maksimal 100%.')
    .default(0),
  repoUrl: optionalUrlSchema,
  demoUrl: optionalUrlSchema,
  targetDate: optionalDateStringSchema,
})

export const updateCodingProjectSchema = createCodingProjectSchema
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    'Minimal ada 1 field yang diubah.'
  )

export const codingProjectQuerySchema = z.object({
  status: projectStatusSchema.optional(),
  q: z.string().trim().max(100).optional(),
})

export type CreateCodingProjectInput = z.infer<typeof createCodingProjectSchema>
export type UpdateCodingProjectInput = z.infer<typeof updateCodingProjectSchema>
