// =============================================================================
// Selaras — Session & Auth Guard Helper
// Owner: Orang 4 (Lead Backend)
//
// ATURAN KEAMANAN WAJIB:
// - userId SELALU diambil dari session server (BUKAN dari request body/query).
// - Defaultnya fail-closed (return null -> API mengembalikan 401).
// - Mode Demo / Guest HANYA aktif jika ALLOW_DEMO_MODE="true" di env dan
//   cookie sesi demo sudah diset lewat endpoint demo (bukan otomatis bypass).
// =============================================================================

import { cookies } from 'next/headers'
import { apiError } from '@/lib/api-response'

export const DEMO_USER_ID = 'demo-user-selaras'
export const DEMO_COOKIE_NAME = 'selaras_demo_mode'

export interface SessionInfo {
  userId: string
  isGuest: boolean
}

/**
 * Mengambil session user aktif dari server.
 * Saat Auth.js sudah dipasang, ganti blok TODO di bawah dengan `await auth()`.
 */
export async function getSessionInfo(): Promise<SessionInfo | null> {
  // TODO (setelah install next-auth / Auth.js):
  // const session = await auth()
  // if (session?.user?.id) {
  //   return { userId: session.user.id, isGuest: Boolean(session.user.isGuest) }
  // }

  // Mode Demo / Guest (eksplisit opt-in lewat env + cookie)
  if (process.env.ALLOW_DEMO_MODE === 'true') {
    const cookieStore = await cookies()
    if (cookieStore.get(DEMO_COOKIE_NAME)?.value === '1') {
      return { userId: DEMO_USER_ID, isGuest: true }
    }
  }

  return null
}

/**
 * Guard untuk REST API Route Handlers.
 * Mengembalikan `{ session }` jika valid, atau `{ response }` (401) jika belum login.
 */
export async function requireUserId(): Promise<
  | { userId: string; isGuest: boolean; errorResponse: null }
  | { userId: null; isGuest: false; errorResponse: ReturnType<typeof apiError.unauthorized> }
> {
  const session = await getSessionInfo()
  if (!session) {
    return {
      userId: null,
      isGuest: false,
      errorResponse: apiError.unauthorized(),
    }
  }
  return {
    userId: session.userId,
    isGuest: session.isGuest,
    errorResponse: null,
  }
}
