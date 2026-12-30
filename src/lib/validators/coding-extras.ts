// =============================================================================
// Selaras — Validasi Zod v4 untuk Coding Extras (Bugs, Tags, Project Notes)
// =============================================================================

import { z } from 'zod'

const dateStringSchema = z.iso.date('Format tanggal harus YYYY-MM-DD.')

export const createTagSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Nama tag wajib diisi.')
    .max(40, 'Nama tag maksimal 40 karakter.'),
  color: z
    .string()
    .trim()
    .max(30, 'Warna tag maksimal 30 karakter.')
    .nullable()
    .optional(),
})

export const createProjectNoteSchema = z.object({
  date: dateStringSchema,
  content: z
    .string()
    .trim()
    .min(1, 'Isi catatan wajib diisi.')
    .max(5000, 'Isi catatan maksimal 5000 karakter.'),
})

const bugLogBaseFields = {
  projectId: z
    .string()
    .trim()
    .min(1)
    .nullable(),
  date: dateStringSchema,
  title: z
    .string()
    .trim()
    .min(2, 'Judul bug minimal 2 karakter.')
    .max(160, 'Judul bug maksimal 160 karakter.'),
  errorMessage: z
    .string()
    .trim()
    .min(1, 'Pesan error wajib diisi.')
    .max(5000, 'Pesan error maksimal 5000 karakter.'),
  rootCause: z.string().trim().max(5000, 'Akar masalah maksimal 5000 karakter.'),
  solution: z.string().trim().max(5000, 'Solusi maksimal 5000 karakter.'),
  codeSnippet: z
    .string()
    .max(10000, 'Cuplikan kode maksimal 10000 karakter.')
    .nullable(),
  codeLanguage: z
    .string()
    .trim()
    .max(40, 'Bahasa kode maksimal 40 karakter.')
    .nullable(),
  tags: z
    .array(z.string().trim().min(1).max(40))
    .max(15, 'Maksimal 15 tag per bug.'),
}

export const createBugLogSchema = z.object({
  ...bugLogBaseFields,
  projectId: bugLogBaseFields.projectId.optional(),
  rootCause: bugLogBaseFields.rootCause.default(''),
  solution: bugLogBaseFields.solution.default(''),
  codeSnippet: bugLogBaseFields.codeSnippet.optional(),
  codeLanguage: bugLogBaseFields.codeLanguage.optional(),
  tags: bugLogBaseFields.tags.default([]),
})

// Separate from createBugLogSchema because Zod v4 .partial() keeps inner .default() values
export const updateBugLogSchema = z
  .object({
    projectId: bugLogBaseFields.projectId.optional(),
    date: bugLogBaseFields.date.optional(),
    title: bugLogBaseFields.title.optional(),
    errorMessage: bugLogBaseFields.errorMessage.optional(),
    rootCause: bugLogBaseFields.rootCause.optional(),
    solution: bugLogBaseFields.solution.optional(),
    codeSnippet: bugLogBaseFields.codeSnippet.optional(),
    codeLanguage: bugLogBaseFields.codeLanguage.optional(),
    tags: bugLogBaseFields.tags.optional(),
  })
  .refine(
    (data) => Object.values(data).some((v) => v !== undefined),
    'Minimal ada 1 field yang diubah.'
  )

export const bugLogQuerySchema = z.object({
  tag: z.string().trim().min(1).max(40).optional(),
  projectId: z.string().trim().min(1).optional(),
  q: z.string().trim().max(100).optional(),
})
