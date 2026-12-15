/** Cache serveur (mémoire de l'instance) des résumés WHOOP : 10 minutes. */
import type { WhoopPayload } from '@/lib/productivity/whoop'

export const WHOOP_TTL_MS = 10 * 60_000
const cache = new Map<string, { at: number; body: WhoopPayload }>()

export function cachedWhoop(key: string, now = Date.now()): WhoopPayload | null {
  const c = cache.get(key)
  return c && now - c.at < WHOOP_TTL_MS ? c.body : null
}

export function storeWhoop(key: string, body: WhoopPayload, now = Date.now()) {
  cache.set(key, { at: now, body })
}

/** Après connexion ou déconnexion : on oublie tout ce qui concerne cet admin. */
export function resetWhoopCache(userId: string) {
  for (const k of cache.keys()) if (k.startsWith(`${userId}|`)) cache.delete(k)
}
