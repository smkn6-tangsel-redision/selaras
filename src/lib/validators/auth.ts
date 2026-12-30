// =============================================================================
// Selaras — Validasi Zod v4 untuk Auth (Register & Login)
// =============================================================================

import { z } from 'zod'

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Format email tidak valid.'))

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Nama minimal 2 karakter.')
    .max(80, 'Nama maksimal 80 karakter.'),
  email: emailSchema,
  password: z
    .string()
    .min(8, 'Password minimal 8 karakter.')
    .max(128, 'Password maksimal 128 karakter.'),
})

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, 'Password wajib diisi.')
    .max(128, 'Password maksimal 128 karakter.'),
})

export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
