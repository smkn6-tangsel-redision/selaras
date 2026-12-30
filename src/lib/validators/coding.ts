// =============================================================================
// Selaras — Validasi Zod v4 untuk Modul Coding (Projects)
// Catatan: Pakai z.url() & z.iso.date() (standar Zod v4) dan blokir URL non-http.
// =============================================================================

import { z } from 'zod'

export const safeHttpUrlSchema = z
  .string()
  .trim()
  .pipe(z.url('Format URL tidak valid.'))
  .refine((value) => {
    try {
      const protocol = new URL(value).protocol
      return protocol === 'http:' || protocol === 'https:'
    } catch {
      return false
    }
  }, 'URL harus diawali http:// atau https://')

export const optionalUrlSchema = z
  .union([z.string().trim(), z.null()])
  .transform((value) => (value === '' ? null : value))
  .pipe(z.union([safeHttpUrlSchema, z.null()]))
  .optional()

export const optionalDateStringSchema = z
  .union([z.string().trim(), z.null()])
  .transform((value) => (value === '' ? null : value))
  .pipe(z.union([z.iso.date('Format tanggal harus YYYY-MM-DD.'), z.null()]))
  .optional()

export const projectStatusSchema = z.enum([
  'NOT_STARTED',
  'IN_PROGRESS',
  'COMPLETED',
])

const titleSchema = z
  .string()
  .trim()
  .min(2, 'Judul proyek minimal 2 karakter.')
  .max(120, 'Judul proyek maksimal 120 karakter.')

const descriptionSchema = z
  .string()
  .trim()
  .max(1000, 'Deskripsi maksimal 1000 karakter.')
  .nullable()
  .optional()

const techStackSchema = z
  .array(z.string().trim().min(1).max(40))
  .max(15, 'Maksimal 15 tech stack.')

const progressSchema = z
  .number()
  .int('Progres harus bilangan bulat.')
  .min(0, 'Progres minimal 0%.')
  .max(100, 'Progres maksimal 100%.')

function validateStatusProgress(
  data: { status?: z.infer<typeof projectStatusSchema>; progress?: number },
  ctx: z.RefinementCtx
) {
  if (data.status === undefined || data.progress === undefined) return
  if (data.status === 'COMPLETED' && data.progress !== 100) {
    ctx.addIssue({
      code: 'custom',
      path: ['progress'],
      message: 'Proyek selesai harus memiliki progres 100%.',
    })
  }
  if (data.status === 'NOT_STARTED' && data.progress !== 0) {
    ctx.addIssue({
      code: 'custom',
      path: ['progress'],
      message: 'Proyek belum mulai harus memiliki progres 0%.',
    })
  }
}

export const createCodingProjectSchema = z
  .object({
    title: titleSchema,
    description: descriptionSchema,
    techStack: techStackSchema.default([]),
    status: projectStatusSchema.default('NOT_STARTED'),
    progress: progressSchema.default(0),
    repoUrl: optionalUrlSchema,
    demoUrl: optionalUrlSchema,
    targetDate: optionalDateStringSchema,
  })
  .superRefine(validateStatusProgress)

// No `.default()` on partial update fields so omitted fields are never wiped.
export const updateCodingProjectSchema = z
  .object({
    title: titleSchema.optional(),
    description: descriptionSchema,
    techStack: techStackSchema.optional(),
    status: projectStatusSchema.optional(),
    progress: progressSchema.optional(),
    repoUrl: optionalUrlSchema,
    demoUrl: optionalUrlSchema,
    targetDate: optionalDateStringSchema,
  })
  .refine(
    (data) => Object.values(data).some((v) => v !== undefined),
    'Minimal ada 1 field yang diubah.'
  )
  .superRefine(validateStatusProgress)

export const codingProjectQuerySchema = z.object({
  status: projectStatusSchema.optional(),
  q: z.string().trim().max(100).optional(),
})

export type CreateCodingProjectInput = z.infer<typeof createCodingProjectSchema>
export type UpdateCodingProjectInput = z.infer<typeof updateCodingProjectSchema>
