/**
 * Routes /api/admin/whoop/* : vérification admin, adresse de retour OAuth,
 * cookie anti-CSRF. Côté serveur uniquement.
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { createClient as createSsrClient } from '@/lib/supabase/server'

/** Identifiant de l'admin connecté, sinon null (la route répond 403). */
export async function adminUserId(): Promise<string | null> {
  const supabase = await createSsrClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const { data } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  return (data as { role?: string } | null)?.role === 'admin' ? user.id : null
}

export const NO_STORE = { 'Cache-Control': 'private, no-store' }
export const forbidden = () => new NextResponse(null, { status: 403, headers: NO_STORE })

/** Les deux adresses de retour enregistrées chez WHOOP, et seulement elles. */
const ORIGINS = ['https://www.alphatradingpro-coaching.fr', 'http://localhost:3000'] as const
export function redirectUri(req: NextRequest): string {
  const origin = (ORIGINS as readonly string[]).includes(req.nextUrl.origin) ? req.nextUrl.origin : ORIGINS[0]
  return `${origin}/api/admin/whoop/callback`
}

export const STATE_COOKIE = 'whoop_oauth_state'
export const STATE_COOKIE_PATH = '/api/admin/whoop'
export const newState = () => randomBytes(32).toString('hex')

/** Compare le state reçu au cookie, en temps constant. */
export function sameState(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false
  const x = createHash('sha256').update(a).digest()
  const y = createHash('sha256').update(b).digest()
  return timingSafeEqual(x, y) && a.length === b.length
}

/** Retour vers la page Productivité avec un statut court (ok, refus, erreur, config). */
export function backToPage(req: NextRequest, status: 'ok' | 'refus' | 'erreur' | 'config'): NextResponse {
  const res = NextResponse.redirect(new URL(`/admin/dashboard?whoop=${status}`, req.nextUrl.origin), { status: 303 })
  res.headers.set('Cache-Control', 'private, no-store')
  return res
}
