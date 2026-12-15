import { describe, it, expect, vi } from 'vitest'
import { tokenRequest, validAccessToken, WhoopError, WHOOP_TOKEN_URL, type StoredTokens, type TokenStore } from './server'

// Jetons factices : aucun vrai jeton dans les tests.
const NOW = Date.parse('2026-12-15T12:00:00Z')
const iso = (ms: number) => new Date(ms).toISOString()

function memoryStore(initial: StoredTokens | null) {
  let t = initial
  const writes: StoredTokens[] = []
  const store: TokenStore & { set(n: StoredTokens | null): void } = {
    read: async () => t,
    write: async n => { writes.push(n); t = n },
    set: n => { t = n },
  }
  return { store, writes, current: () => t }
}

const tokens = (over: Partial<StoredTokens> = {}): StoredTokens => ({
  access_token: 'acces-a', refresh_token: 'renouv-a', expires_at: iso(NOW + 3_600_000), scope: 'offline', whoop_user_id: 'u1', ...over,
})

describe('WHOOP · jeton d’accès', () => {
  it('jeton encore valide : pas de renouvellement', async () => {
    const { store, writes } = memoryStore(tokens())
    const refresh = vi.fn()
    expect(await validAccessToken(store, refresh, { now: NOW })).toEqual({ kind: 'ok', token: 'acces-a' })
    expect(refresh).not.toHaveBeenCalled()
    expect(writes).toHaveLength(0)
  })

  it('jeton expiré : renouvelé côté serveur, et le nouveau couple est enregistré', async () => {
    const { store, current } = memoryStore(tokens({ expires_at: iso(NOW - 1000) }))
    const refresh = vi.fn(async () => ({ access_token: 'acces-b', refresh_token: 'renouv-b', expires_at: iso(NOW + 3_600_000), scope: 'offline' }))
    expect(await validAccessToken(store, refresh, { now: NOW })).toEqual({ kind: 'ok', token: 'acces-b' })
    expect(refresh).toHaveBeenCalledWith('renouv-a')
    expect(current()).toMatchObject({ access_token: 'acces-b', refresh_token: 'renouv-b', whoop_user_id: 'u1' })
  })

  it('renouvelé dans la dernière minute avant expiration', async () => {
    const { store } = memoryStore(tokens({ expires_at: iso(NOW + 30_000) }))
    const refresh = vi.fn(async () => ({ access_token: 'acces-b', refresh_token: null, expires_at: iso(NOW + 3_600_000), scope: null }))
    expect(await validAccessToken(store, refresh, { now: NOW })).toEqual({ kind: 'ok', token: 'acces-b' })
  })

  it('renouvellement refusé : relit la table, garde le jeton d’une autre instance', async () => {
    const m = memoryStore(tokens({ expires_at: iso(NOW - 1000) }))
    const refresh = vi.fn(async () => {
      m.store.set(tokens({ access_token: 'acces-c', refresh_token: 'renouv-c' }))
      throw new WhoopError('invalid_grant')
    })
    expect(await validAccessToken(m.store, refresh, { now: NOW })).toEqual({ kind: 'ok', token: 'acces-c' })
  })

  it('renouvellement refusé sans autre jeton : reconnexion demandée', async () => {
    const { store } = memoryStore(tokens({ expires_at: iso(NOW - 1000) }))
    const refresh = vi.fn(async () => { throw new WhoopError('invalid_grant') })
    expect(await validAccessToken(store, refresh, { now: NOW })).toEqual({ kind: 'reconnect' })
  })

  it('pas connecté, ou pas de jeton de renouvellement', async () => {
    expect(await validAccessToken(memoryStore(null).store, vi.fn(), { now: NOW })).toEqual({ kind: 'none' })
    const { store } = memoryStore(tokens({ refresh_token: null, expires_at: iso(NOW - 1000) }))
    expect(await validAccessToken(store, vi.fn(), { now: NOW })).toEqual({ kind: 'reconnect' })
  })

  it('force : renouvelle même un jeton encore valide (après un 401)', async () => {
    const { store } = memoryStore(tokens())
    const refresh = vi.fn(async () => ({ access_token: 'acces-b', refresh_token: 'renouv-b', expires_at: iso(NOW + 3_600_000), scope: null }))
    expect(await validAccessToken(store, refresh, { now: NOW, force: true })).toEqual({ kind: 'ok', token: 'acces-b' })
  })
})

describe('WHOOP · requête de jeton', () => {
  const fakeFetch = (status: number, body: unknown) =>
    vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))

  it('envoie un formulaire au point d’accès WHOOP et calcule l’expiration', async () => {
    const f = fakeFetch(200, { access_token: 'acces-b', refresh_token: 'renouv-b', expires_in: 3600, scope: 'offline read:recovery' })
    const r = await tokenRequest({ grant_type: 'refresh_token', refresh_token: 'renouv-a' }, f, NOW)
    expect(r).toEqual({ access_token: 'acces-b', refresh_token: 'renouv-b', expires_at: iso(NOW + 3_600_000), scope: 'offline read:recovery' })
    const [url, init] = f.mock.calls[0]
    expect(url).toBe(WHOOP_TOKEN_URL)
    expect(init?.method).toBe('POST')
    expect(String(init?.body)).toBe('grant_type=refresh_token&refresh_token=renouv-a')
  })

  it('400 ou 401 : invalid_grant, et le message ne contient aucun jeton', async () => {
    for (const status of [400, 401]) {
      const err = await tokenRequest({ refresh_token: 'renouv-secret' }, fakeFetch(status, { error: 'invalid_grant' }), NOW).catch(e => e)
      expect(err).toBeInstanceOf(WhoopError)
      expect(err.code).toBe('invalid_grant')
      expect(String(err.message)).not.toContain('renouv-secret')
    }
  })

  it('réponse sans jeton : bad_response ; réseau coupé : network', async () => {
    await expect(tokenRequest({}, fakeFetch(200, { foo: 1 }), NOW)).rejects.toMatchObject({ code: 'bad_response' })
    await expect(tokenRequest({}, vi.fn(async () => { throw new TypeError('fetch failed') }), NOW)).rejects.toMatchObject({ code: 'network' })
    await expect(tokenRequest({}, fakeFetch(429, {}), NOW)).rejects.toMatchObject({ code: 'rate_limited' })
  })
})
