// =============================================================================
// REST API — Mode Demo / Guest Cookie Toggle
// Endpoint: /api/auth/demo (POST set cookie, DELETE clear cookie)
// Keamanan: Hanya diizinkan bila ALLOW_DEMO_MODE === "true" di environment.
// =============================================================================

import { DEMO_COOKIE_NAME } from '@/lib/auth'
import { apiError, ok } from '@/lib/api-response'

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
}

export async function POST() {
  if (process.env.ALLOW_DEMO_MODE !== 'true') {
    return apiError.forbidden('Mode demo tidak diaktifkan pada server ini.')
  }

  const response = ok({ demoMode: true }, 'Mode demo aktif.')
  response.cookies.set(DEMO_COOKIE_NAME, '1', {
    ...COOKIE_OPTIONS,
    maxAge: 60 * 60 * 24 * 7,
  })
  return response
}

export async function DELETE() {
  const response = ok({ demoMode: false }, 'Mode demo dinonaktifkan.')
  response.cookies.set(DEMO_COOKIE_NAME, '', {
    ...COOKIE_OPTIONS,
    maxAge: 0,
  })
  return response
}
