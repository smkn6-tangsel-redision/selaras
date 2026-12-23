// =============================================================================
// Selaras — Standard REST API Response Helpers
// Selaras dengan tipe ApiResponse<T> di src/types/index.ts
// =============================================================================

import { NextResponse } from 'next/server'
import type { ApiErrorResponse, ApiSuccessResponse } from '@/types'

type ErrorCode = ApiErrorResponse['error']['code']

export function ok<T>(data: T, message?: string, status = 200) {
  const body: ApiSuccessResponse<T> = {
    success: true,
    data,
    ...(message ? { message } : {}),
  }
  return NextResponse.json(body, { status })
}

export function created<T>(data: T, message?: string) {
  return ok(data, message, 201)
}

export function fail(
  code: ErrorCode,
  message: string,
  status: number,
  details?: Partial<Record<string, string[]>>
) {
  const body: ApiErrorResponse = {
    success: false,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
    },
  }
  return NextResponse.json(body, { status })
}

export const apiError = {
  badRequest: (message = 'Permintaan tidak valid.') =>
    fail('BAD_REQUEST', message, 400),
  unauthorized: (message = 'Silakan login terlebih dahulu.') =>
    fail('UNAUTHORIZED', message, 401),
  forbidden: (message = 'Kamu tidak punya akses ke data ini.') =>
    fail('FORBIDDEN', message, 403),
  notFound: (message = 'Data tidak ditemukan.') =>
    fail('NOT_FOUND', message, 404),
  conflict: (message = 'Data sudah ada.') =>
    fail('CONFLICT', message, 409),
  validation: (
    details: Partial<Record<string, string[]>>,
    message = 'Data yang dikirim tidak valid.'
  ) => fail('VALIDATION_ERROR', message, 400, details),
  internal: (message = 'Terjadi kesalahan pada server.') =>
    fail('INTERNAL_ERROR', message, 500),
}
