import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { buildUnsubscribeToken, verifyUnsubscribeToken } from './unsubscribe'

// /unsubscribe est publique (lib/access/public-routes) : elle n'agit que
// sur un jeton signé HMAC-SHA256 avec un secret serveur, et n'affiche
// rien de personnel sans jeton valide.

const SECRET = 'secret-de-test-assez-long-0123456789'
const EMAIL = 'membre@example.com'

const db = vi.hoisted(() => ({ calls: 0 }))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => {
    db.calls++
    return { from: () => ({ update: () => ({ ilike: async () => ({ error: null }) }) }) }
  },
}))

beforeEach(() => {
  vi.stubEnv('UNSUBSCRIBE_SECRET', SECRET)
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'cle-de-test')
  db.calls = 0
})
afterEach(() => vi.unstubAllEnvs())

const b64 = (s: string) => Buffer.from(s).toString('base64url')

describe('jeton de désabonnement', () => {
  it('aller-retour, casse ignorée', () => {
    expect(verifyUnsubscribeToken(buildUnsubscribeToken(EMAIL))).toBe(EMAIL)
    expect(verifyUnsubscribeToken(buildUnsubscribeToken('Membre@Example.com'))).toBe(EMAIL)
  })
  it('signature de 256 bits (43 caractères base64url)', () => {
    expect(buildUnsubscribeToken(EMAIL).split('.')[1]).toMatch(/^[A-Za-z0-9_-]{43}$/)
  })
  it('refuse une adresse sans la bonne signature', () => {
    const [, sig] = buildUnsubscribeToken(EMAIL).split('.')
    expect(verifyUnsubscribeToken(`${b64('autre@example.com')}.${sig}`)).toBeNull()
    expect(verifyUnsubscribeToken(`${b64(EMAIL)}.${'A'.repeat(43)}`)).toBeNull()
    expect(verifyUnsubscribeToken(`${b64(EMAIL)}.`)).toBeNull()
    expect(verifyUnsubscribeToken(b64(EMAIL))).toBeNull()
    expect(verifyUnsubscribeToken('')).toBeNull()
    expect(verifyUnsubscribeToken('a.b.c')).toBeNull()
  })
  it('un jeton signé avec un autre secret est refusé', () => {
    const token = buildUnsubscribeToken(EMAIL)
    vi.stubEnv('UNSUBSCRIBE_SECRET', 'un-autre-secret-de-test-0123456789')
    expect(verifyUnsubscribeToken(token)).toBeNull()
  })
  it('secret absent ou trop court : tout jeton est refusé', () => {
    const token = buildUnsubscribeToken(EMAIL)
    vi.stubEnv('UNSUBSCRIBE_SECRET', '')
    expect(verifyUnsubscribeToken(token)).toBeNull()
    vi.stubEnv('UNSUBSCRIBE_SECRET', 'court')
    expect(verifyUnsubscribeToken(token)).toBeNull()
  })
})

describe('page /unsubscribe', () => {
  async function render(token?: string) {
    const { default: UnsubscribePage } = await import('@/app/unsubscribe/page')
    return renderToStaticMarkup(await UnsubscribePage({ searchParams: Promise.resolve(token === undefined ? {} : { token }) }))
  }

  it('sans jeton : lien invalide, rien de personnel, aucune écriture', async () => {
    const html = await render()
    expect(html).toContain('Lien invalide ou expiré')
    expect(html).not.toContain('@')
    expect(db.calls).toBe(0)
  })
  it('jeton invalide (adresse lisible mais signature fausse) : rien n’est affiché ni modifié', async () => {
    const html = await render(`${b64(EMAIL)}.${'A'.repeat(43)}`)
    expect(html).toContain('Lien invalide ou expiré')
    expect(html).not.toContain(EMAIL)
    expect(html).not.toContain('@')
    expect(db.calls).toBe(0)
  })
  it('jeton valide : désabonne et rappelle l’adresse du destinataire', async () => {
    const html = await render(buildUnsubscribeToken(EMAIL))
    expect(html).toContain('Tu es désabonné.')
    expect(html).toContain(EMAIL)
    expect(db.calls).toBe(1)
  })
})
