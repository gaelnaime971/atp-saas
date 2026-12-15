/**
 * WHOOP (API officielle v2, OAuth 2.0) — CÔTÉ SERVEUR UNIQUEMENT.
 *
 * Les jetons vivent dans public.whoop_tokens (RLS sans règle), lus et
 * écrits avec la clé service, APRÈS la vérification admin de la route.
 * Ils ne sont jamais renvoyés au navigateur, ni écrits dans un log ou un
 * message d'erreur : les erreurs ne portent qu'un code court.
 *
 * WHOOP renvoie un NOUVEAU jeton de renouvellement à chaque renouvellement
 * et l'ancien cesse de marcher : un seul renouvellement à la fois par
 * instance, et si un renouvellement est refusé, on relit la table (une
 * autre instance a peut-être déjà renouvelé) avant de demander une
 * reconnexion.
 */

import type { SupabaseClient } from '@supabase/supabase-js'

export const WHOOP_AUTH_URL = 'https://api.prod.whoop.com/oauth/oauth2/auth'
export const WHOOP_TOKEN_URL = 'https://api.prod.whoop.com/oauth/oauth2/token'
export const WHOOP_API = 'https://api.prod.whoop.com/developer/v2'
export const WHOOP_SCOPES = ['read:recovery', 'read:cycles', 'read:sleep', 'read:workout', 'read:profile', 'offline'] as const

/** Renouvelle un peu avant l'expiration. */
const REFRESH_MARGIN_MS = 60_000
const TIMEOUT_MS = 10_000

/** Erreur sans donnée sensible : un code court seulement. */
export class WhoopError extends Error {
  constructor(public code: 'invalid_grant' | 'unauthorized' | 'not_found' | 'rate_limited' | 'http' | 'network' | 'bad_response') {
    super(`whoop:${code}`)
  }
}

export interface WhoopConfig {
  clientId: string
  clientSecret: string
}

export function whoopConfig(): WhoopConfig | null {
  const clientId = process.env.WHOOP_CLIENT_ID?.trim()
  const clientSecret = process.env.WHOOP_CLIENT_SECRET?.trim()
  return clientId && clientSecret ? { clientId, clientSecret } : null
}

export function authorizeUrl(cfg: WhoopConfig, redirectUri: string, state: string): string {
  const q = new URLSearchParams({
    response_type: 'code',
    client_id: cfg.clientId,
    redirect_uri: redirectUri,
    scope: WHOOP_SCOPES.join(' '),
    state,
  })
  return `${WHOOP_AUTH_URL}?${q.toString()}`
}

// ─── Jetons ───────────────────────────────────────────────────────────

export interface StoredTokens {
  access_token: string
  refresh_token: string | null
  expires_at: string
  scope: string | null
  whoop_user_id: string | null
}

export interface TokenStore {
  read(): Promise<StoredTokens | null>
  write(t: StoredTokens): Promise<void>
}

type FetchFn = typeof fetch

/** Appel au point « token » (formulaire OAuth standard, secret dans le corps). */
export async function tokenRequest(body: Record<string, string>, fetchFn: FetchFn = fetch, now = Date.now()): Promise<Omit<StoredTokens, 'whoop_user_id'>> {
  let res: Response
  try {
    res = await fetchFn(WHOOP_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams(body).toString(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    })
  } catch {
    throw new WhoopError('network')
  }
  if (res.status === 400 || res.status === 401) throw new WhoopError('invalid_grant')
  if (res.status === 429) throw new WhoopError('rate_limited')
  if (!res.ok) throw new WhoopError('http')
  let j: { access_token?: unknown; refresh_token?: unknown; expires_in?: unknown; scope?: unknown }
  try {
    j = await res.json()
  } catch {
    throw new WhoopError('bad_response')
  }
  if (typeof j.access_token !== 'string' || !j.access_token) throw new WhoopError('bad_response')
  const expiresIn = typeof j.expires_in === 'number' && j.expires_in > 0 ? j.expires_in : 3600
  return {
    access_token: j.access_token,
    refresh_token: typeof j.refresh_token === 'string' && j.refresh_token ? j.refresh_token : null,
    expires_at: new Date(now + expiresIn * 1000).toISOString(),
    scope: typeof j.scope === 'string' ? j.scope : null,
  }
}

export const exchangeCode = (cfg: WhoopConfig, code: string, redirectUri: string, fetchFn?: FetchFn) =>
  tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: redirectUri, client_id: cfg.clientId, client_secret: cfg.clientSecret }, fetchFn)

export const refreshTokens = (cfg: WhoopConfig, refreshToken: string, fetchFn?: FetchFn, now?: number) =>
  tokenRequest({ grant_type: 'refresh_token', refresh_token: refreshToken, client_id: cfg.clientId, client_secret: cfg.clientSecret, scope: 'offline' }, fetchFn, now)

export const needsRefresh = (expiresAt: string, now: number) => Date.parse(expiresAt) - now < REFRESH_MARGIN_MS

export type AccessResult = { kind: 'none' } | { kind: 'reconnect' } | { kind: 'ok'; token: string }

/**
 * Jeton d'accès valable : celui de la table, ou un nouveau si le sien a
 * expiré (ou si `force`, après un 401 de l'API). Le nouveau jeu de jetons
 * remplace l'ancien dans la table.
 */
export async function validAccessToken(
  store: TokenStore,
  refresh: (refreshToken: string) => Promise<Omit<StoredTokens, 'whoop_user_id'>>,
  opts: { now?: number; force?: boolean } = {},
): Promise<AccessResult> {
  const now = opts.now ?? Date.now()
  const t = await store.read()
  if (!t) return { kind: 'none' }
  if (!opts.force && !needsRefresh(t.expires_at, now)) return { kind: 'ok', token: t.access_token }
  if (!t.refresh_token) return { kind: 'reconnect' }
  try {
    const n = await refresh(t.refresh_token)
    await store.write({ ...t, ...n, refresh_token: n.refresh_token ?? t.refresh_token })
    return { kind: 'ok', token: n.access_token }
  } catch (e) {
    if (!(e instanceof WhoopError) || e.code !== 'invalid_grant') throw e
    // Une autre instance a peut-être renouvelé entre-temps : son jeton est le bon.
    const again = await store.read()
    if (again && again.refresh_token !== t.refresh_token && !needsRefresh(again.expires_at, now)) {
      return { kind: 'ok', token: again.access_token }
    }
    return { kind: 'reconnect' }
  }
}

/** Table whoop_tokens, ligne de l'admin (client service-role). */
export function supabaseTokenStore(db: SupabaseClient, userId: string): TokenStore & { clear(): Promise<void> } {
  const cols = 'access_token, refresh_token, expires_at, scope, whoop_user_id'
  return {
    async read() {
      const r = await db.from('whoop_tokens').select(cols).eq('user_id', userId).maybeSingle()
      if (r.error) throw new WhoopError('http')
      return (r.data as StoredTokens | null) ?? null
    },
    async write(t) {
      const r = await db.from('whoop_tokens').upsert({ user_id: userId, ...t }, { onConflict: 'user_id' })
      if (r.error) throw new WhoopError('http')
    },
    async clear() {
      const r = await db.from('whoop_tokens').delete().eq('user_id', userId)
      if (r.error) throw new WhoopError('http')
    },
  }
}

// ─── API ──────────────────────────────────────────────────────────────

/** GET sur l'API v2. 404 → null (ex. pas encore de recovery pour ce cycle). */
export async function whoopGet<T>(token: string, path: string, query: Record<string, string> = {}, fetchFn: FetchFn = fetch): Promise<T | null> {
  const q = new URLSearchParams(query).toString()
  let res: Response
  try {
    res = await fetchFn(`${WHOOP_API}${path}${q ? `?${q}` : ''}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    })
  } catch {
    throw new WhoopError('network')
  }
  if (res.status === 404) return null
  if (res.status === 401) throw new WhoopError('unauthorized')
  if (res.status === 429) throw new WhoopError('rate_limited')
  if (!res.ok) throw new WhoopError('http')
  try {
    return (await res.json()) as T
  } catch {
    throw new WhoopError('bad_response')
  }
}

/** Révoque l'accès chez WHOOP (au mieux : la suppression locale se fait quoi qu'il arrive). */
export async function revokeAccess(token: string, fetchFn: FetchFn = fetch): Promise<void> {
  try {
    await fetchFn(`${WHOOP_API}/user/access`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    })
  } catch {
    // Rien : les jetons sont effacés de notre côté.
  }
}
