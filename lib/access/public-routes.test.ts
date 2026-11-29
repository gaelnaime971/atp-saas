import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PROTECTED_PREFIXES, PUBLIC_ROUTES, isProtectedPage, isPublicRoute } from './public-routes'

// Garde statique : chaque page de app/ est classée, publique (sans
// connexion) ou protégée. Une nouvelle page non classée fait échouer le test.

const APP_DIR = join(process.cwd(), 'app')

function pages(dir: string, segments: string[] = []): string[] {
  return readdirSync(dir).flatMap(name => {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) {
      if (name === 'api' && segments.length === 0) return [] // routes /api : lib/api/member-routes.test.ts
      if (name.startsWith('_')) return [] // dossier privé, non routé
      const seg = /^\(.*\)$/.test(name) ? [] : [name] // groupe de routes : sans effet sur l'URL
      return pages(p, [...segments, ...seg])
    }
    return name === 'page.tsx' ? ['/' + segments.join('/')] : []
  })
}

describe('classement des pages', () => {
  const all = pages(APP_DIR)

  it('chaque page est soit publique, soit explicitement protégée', () => {
    const unclassified = all.filter(p =>
      p !== '/' && !isPublicRoute(p) && !isProtectedPage(p))
    expect(unclassified).toEqual([])
  })
  it('aucune page protégée ne tombe dans un préfixe public', () => {
    expect(PROTECTED_PREFIXES.filter(p => isPublicRoute(p))).toEqual([])
    expect(all.filter(p => isPublicRoute(p) && isProtectedPage(p))).toEqual([])
  })
  it('les pages légales et le désabonnement existent et sont publics', () => {
    for (const p of ['/cgu', '/mentions-legales', '/paiement', '/unsubscribe']) {
      expect(all, p).toContain(p)
      expect(isPublicRoute(p), p).toBe(true)
    }
  })
  it('le dashboard et l’espace Marchés restent protégés', () => {
    for (const p of ['/dashboard', '/dashboard/marches', '/dashboard/marches/actus', '/admin/dashboard']) {
      expect(isPublicRoute(p), p).toBe(false)
    }
    expect(PUBLIC_ROUTES).not.toContain('/dashboard')
  })
})
