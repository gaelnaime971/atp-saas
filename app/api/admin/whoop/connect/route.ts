/**
 * /api/admin/whoop/connect — démarre la connexion WHOOP (OAuth).
 * Admin uniquement (403 sinon). Pose un cookie httpOnly avec le `state`
 * (anti-CSRF, 10 min), puis redirige vers la page d'autorisation WHOOP.
 */
import { NextResponse, type NextRequest } from 'next/server'
import { authorizeUrl, whoopConfig } from '@/lib/whoop/server'
import { adminUserId, backToPage, forbidden, newState, redirectUri, STATE_COOKIE, STATE_COOKIE_PATH } from '@/lib/whoop/route-helpers'

export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  if (!(await adminUserId())) return forbidden()
  const cfg = whoopConfig()
  if (!cfg) return backToPage(req, 'config')
  const state = newState()
  const res = NextResponse.redirect(authorizeUrl(cfg, redirectUri(req), state), { status: 303 })
  res.headers.set('Cache-Control', 'private, no-store')
  res.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: req.nextUrl.protocol === 'https:',
    sameSite: 'lax',
    path: STATE_COOKIE_PATH,
    maxAge: 600,
  })
  return res
}
