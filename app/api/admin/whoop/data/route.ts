/**
 * /api/admin/whoop/data — résumé WHOOP du jour pour la carte Corps.
 * Admin uniquement (403 sinon). Cache serveur de 10 minutes.
 *
 * GET ?since=<ISO> : début de la journée de l'admin (fuseau de la page),
 * pour les activités du jour. Réponse : recovery, sommeil, effort,
 * activités. Jamais de jeton dans la réponse.
 */
import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  refreshTokens, supabaseTokenStore, validAccessToken, whoopConfig, whoopGet, WhoopError,
  type AccessResult, type TokenStore, type WhoopConfig,
} from '@/lib/whoop/server'
import { summarize, type WhoopCycle, type WhoopPayload, type WhoopRecovery, type WhoopSleep, type WhoopWorkout } from '@/lib/productivity/whoop'
import { cachedWhoop, storeWhoop } from '@/lib/whoop/cache'
import { adminUserId, forbidden, NO_STORE } from '@/lib/whoop/route-helpers'

export const runtime = 'nodejs'

const json = (body: WhoopPayload) => NextResponse.json(body, { headers: NO_STORE })

/** Un seul renouvellement à la fois par instance (le jeton de renouvellement change à chaque fois). */
const inflight = new Map<string, Promise<AccessResult>>()
function access(userId: string, store: TokenStore, cfg: WhoopConfig, force = false): Promise<AccessResult> {
  const key = `${userId}|${force}`
  let p = inflight.get(key)
  if (!p) {
    p = validAccessToken(store, rt => refreshTokens(cfg, rt), { force }).finally(() => inflight.delete(key))
    inflight.set(key, p)
  }
  return p
}

function sinceParam(raw: string | null, now: number): string {
  const t = raw ? Date.parse(raw) : NaN
  // Début du jour de l'admin : entre maintenant et 48 h avant.
  const ok = Number.isFinite(t) && t <= now && t >= now - 48 * 3600_000
  return new Date(ok ? t : now - 24 * 3600_000).toISOString()
}

async function readToday(token: string, since: string, now: Date) {
  const cycles = await whoopGet<{ records?: WhoopCycle[] }>(token, '/cycle', { limit: '1' })
  const cycle = cycles?.records?.[0] ?? null
  const [recovery, sleep, workouts] = await Promise.all([
    cycle ? whoopGet<WhoopRecovery>(token, `/cycle/${cycle.id}/recovery`) : Promise.resolve(null),
    cycle ? whoopGet<WhoopSleep>(token, `/cycle/${cycle.id}/sleep`) : Promise.resolve(null),
    whoopGet<{ records?: WhoopWorkout[] }>(token, '/activity/workout', { start: since, limit: '25' }),
  ])
  return summarize({ cycle, recovery, sleep, workouts: workouts?.records ?? [], now })
}

export async function GET(req: NextRequest) {
  const userId = await adminUserId()
  if (!userId) return forbidden()
  const cfg = whoopConfig()
  if (!cfg) return json({ status: 'not-configured' })

  const now = Date.now()
  const since = sinceParam(req.nextUrl.searchParams.get('since'), now)
  const key = `${userId}|${since}`
  const hit = cachedWhoop(key, now)
  if (hit) return json(hit)

  try {
    const store = supabaseTokenStore(createAdminClient(), userId)
    let a = await access(userId, store, cfg)
    if (a.kind !== 'ok') return json({ status: 'not-connected' })
    let body: WhoopPayload
    try {
      body = await readToday(a.token, since, new Date(now))
    } catch (e) {
      // Jeton refusé avant son expiration : on renouvelle une fois et on réessaie.
      if (!(e instanceof WhoopError) || e.code !== 'unauthorized') throw e
      a = await access(userId, store, cfg, true)
      if (a.kind !== 'ok') return json({ status: 'not-connected' })
      body = await readToday(a.token, since, new Date(now))
    }
    storeWhoop(key, body, now)
    return json(body)
  } catch (e) {
    console.warn(`[whoop] lecture en échec (${e instanceof WhoopError ? e.code : 'inconnu'})`)
    return json({ status: 'unavailable' })
  }
}
