import { describe, expect, it } from 'vitest'
import { ADMIN_PAGES, adminPageFromPath, adminPageFromSegments, adminPagePath } from './admin-pages'

describe('adresses de Contenu RS', () => {
  it('veille, studio et ancienne page ont chacune leur adresse', () => {
    expect(adminPagePath('content')).toBe('/admin/dashboard/contenu-rs')
    expect(adminPagePath('content-studio')).toBe('/admin/dashboard/contenu-rs/studio')
    expect(adminPagePath('content-legacy')).toBe('/admin/dashboard/contenu-rs/ancien')
  })

  it('chaque adresse rouvre la bonne vue', () => {
    expect(adminPageFromPath('/admin/dashboard/contenu-rs')).toBe('content')
    expect(adminPageFromPath('/admin/dashboard/contenu-rs/')).toBe('content')
    expect(adminPageFromPath('/admin/dashboard/contenu-rs/studio')).toBe('content-studio')
    expect(adminPageFromPath('/admin/dashboard/contenu-rs/studio?x=1')).toBe('content-studio')
    expect(adminPageFromPath('/admin/dashboard/contenu-rs/ancien')).toBe('content-legacy')
  })

  it("l'id brut reste accepté", () => {
    expect(adminPageFromPath('/admin/dashboard/content')).toBe('content')
    expect(adminPageFromSegments('content')).toBe('content')
  })

  it('une adresse inconnue est refusée', () => {
    expect(adminPageFromPath('/admin/dashboard/contenu-rs/autre')).toBeNull()
    expect(adminPageFromPath('/admin/dashboard/studio')).toBeNull()
    // /admin/dashboard/overview : la route redirige vers /admin/dashboard.
    expect(adminPageFromSegments('overview')).toBeNull()
    expect(adminPageFromSegments('')).toBe('overview')
  })

  it('toutes les pages font l’aller-retour adresse → page', () => {
    for (const p of ADMIN_PAGES) expect(adminPageFromPath(adminPagePath(p))).toBe(p)
  })
})
