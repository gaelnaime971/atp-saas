/**
 * /api/admin/whoop/callback — retour de WHOOP après autorisation.
 * Admin uniquement (403 sinon). Vérifie le `state` contre le cookie
 * (anti-CSRF), échange le code contre les jetons et les range dans
 * whoop_tokens (clé service). Les jetons ne sortent jamais du serveur.
 */
import type { NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { exchangeCode, supabaseTokenStore, whoopConfig, whoopGet, WhoopError } from '@/lib/whoop/server'
import { adminUserId, backToPage, forbidden, redirectUri, sameState, STATE_COOKIE, STATE_COOKIE_PATH } from '@/lib/whoop/route-helpers'
import { resetWhoopCache } from '@/lib/whoop/cache'

export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  const userId = await adminUserId()
  if (!userId) return forbidden()

  const q = req.nextUrl.searchParams
  const expected = req.cookies.get(STATE_COOKIE)?.value
  const done = (status: Parameters<typeof backToPage>[1]) => {
    const res = backToPage(req, status)
    res.cookies.set(STATE_COOKIE, '', { path: STATE_COOKIE_PATH, maxAge: 0 })
    return res
  }

  if (!sameState(q.get('state'), expected)) return forbidden()
  if (q.get('error')) return done('refus')
  const code = q.get('code')
  const cfg = whoopConfig()
  if (!cfg) return done('config')
  if (!code) return done('erreur')

  try {
    const t = await exchangeCode(cfg, code, redirectUri(req))
    // Identifiant WHOOP du compte, rien d'autre (ni nom, ni e-mail).
    const profile = await whoopGet<{ user_id?: number | string }>(t.access_token, '/user/profile/basic').catch(() => null)
    await supabaseTokenStore(createAdminClient(), userId).write({
      ...t,
      whoop_user_id: profile?.user_id != null ? String(profile.user_id) : null,
    })
    resetWhoopCache(userId)
    return done('ok')
  } catch (e) {
    console.warn(`[whoop] connexion en échec (${e instanceof WhoopError ? e.code : 'inconnu'})`)
    return done('erreur')
  }
}
