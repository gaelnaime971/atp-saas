import { describe, expect, it } from 'vitest'
import { accountToRow, ideaFields, ideaToRow, parseScriptVersions, rowToAccount, rowToIdea, sameIdeaRow, NICHE_SLUG, type IdeaRow } from './sync'
import { newIdea } from './content'
import { starterIdeas } from './starters'
import { NICHES, type FollowedAccount, type StudioIdea } from './types'

const NOW = new Date('2026-12-18T19:00:00Z')

const row = (o: Partial<IdeaRow> = {}): IdeaRow => ({
  id: 'i1', hook: 'Le hook.', funnel: 'MOFU', keyword: 'PLAN', plan: 'Écran', goal: null,
  board_column: 'shot', shot_at: '2026-12-17T10:00:00+00:00', posted_at: null, instagram_url: null,
  source_reel_id: null, source_handle: '@nq.scalper.fr', source_hook: 'J’ai pris 1 seul trade.', source_alpha: '5.80',
  script_versions: [[{ ai: 'A.', text: 'A bis.' }, { ai: 'B.', text: 'B.' }, { ai: null, text: 'C.' }]],
  version_index: 0, starter_key: null, created_at: '2026-12-15T09:00:00+00:00',
  ...o,
})

describe('base ↔ types : idées', () => {
  it('ligne lue → idée', () => {
    const x = rowToIdea(row())
    expect(x).toMatchObject({
      id: 'i1', hook: 'Le hook.', funnel: 'MOFU', keyword: 'PLAN', plan: 'Écran', goal: '', column: 'shot',
      shot_at: '2026-12-17T10:00:00+00:00', posted_at: null, instagram_url: null, version_index: 0, starter_key: null,
      source: { reel_id: null, handle: '@nq.scalper.fr', hook: 'J’ai pris 1 seul trade.', alpha: 5.8 },
    })
    expect(x.script_versions[0][0]).toEqual({ ai: 'A.', text: 'A bis.' })
    expect(x.script_versions[0][2]).toEqual({ ai: null, text: 'C.' })
  })

  it('idée perso : aucune colonne source → pas de réel d’origine', () => {
    const x = rowToIdea(row({ source_handle: null, source_hook: null, source_alpha: null }))
    expect(x.source).toBeNull()
  })

  it('aller-retour : idée → ligne → idée, sans perte', () => {
    const ideas: StudioIdea[] = [
      newIdea({ hook: 'Mon hook.', funnel: 'BOFU', keyword: 'ULTRA', plan: '', goal: 'DM → appel' }, 'n1', NOW),
      ...starterIdeas([], NOW, () => crypto.randomUUID()),
      { ...rowToIdea(row()), column: 'posted', posted_at: NOW.toISOString(), instagram_url: 'https://www.instagram.com/reel/abc/' },
    ]
    for (const x of ideas) {
      const r = ideaToRow(x)
      expect(rowToIdea(r)).toEqual(x)
      expect(sameIdeaRow(x, rowToIdea(r))).toBe(true)
    }
  })

  it('les champs vides partent à NULL, la clé de départ et la date de création ne se modifient pas', () => {
    const x = newIdea({ hook: 'Mon hook.', funnel: 'TOFU', keyword: 'MENTAL', plan: '', goal: '' }, 'n1', NOW)
    const f = ideaFields(x)
    expect(f).toMatchObject({ plan: null, goal: null, keyword: 'MENTAL', board_column: 'idea', source_handle: null, source_hook: null, source_alpha: null, source_reel_id: null })
    expect(f).not.toHaveProperty('starter_key')
    expect(f).not.toHaveProperty('created_at')
    expect(f).not.toHaveProperty('id')
    expect(ideaToRow({ ...x, keyword: '' }).keyword).toBeNull()
  })

  it('une ligne abîmée ne casse pas la page', () => {
    const x = rowToIdea(row({ funnel: 'XYZ', board_column: 'ailleurs', version_index: 7, script_versions: 'pas un tableau', source_alpha: 'abc' }))
    expect(x).toMatchObject({ funnel: 'TOFU', column: 'idea', version_index: 0, script_versions: [] })
    expect(x.source!.alpha).toBeNull()
  })

  it('versions du script : seules les versions de 3 à 8 phrases {ai, text} sont gardées', () => {
    const l = (n: number) => Array.from({ length: n }, (_, i) => ({ ai: null, text: `P${i}` }))
    expect(parseScriptVersions([l(2), l(3), l(8), l(9)]).map(v => v.length)).toEqual([3, 8])
    expect(parseScriptVersions([[{ text: 'a' }, { ai: 3, text: 'b' }, { ai: 'c', text: 'c' }]])).toEqual([[{ ai: null, text: 'a' }, { ai: null, text: 'b' }, { ai: 'c', text: 'c' }]])
    expect(parseScriptVersions([[{ ai: 'a' }, { text: 'b' }, { text: 'c' }]])).toEqual([])
    expect(parseScriptVersions(null)).toEqual([])
  })

  it('version choisie hors bornes ou sans script : 0 (même règle qu’en base)', () => {
    expect(rowToIdea(row({ version_index: 3 })).version_index).toBe(0)
    expect(ideaToRow({ ...rowToIdea(row()), script_versions: [], version_index: 2 }).version_index).toBe(0)
  })
})

describe('base ↔ types : comptes suivis', () => {
  it('niche : code court en base, libellé à l’écran, dans les deux sens', () => {
    expect(Object.values(NICHE_SLUG)).toEqual(['trading_fr', 'futures_us', 'mental', 'vente_formation'])
    for (const niche of NICHES) {
      const a: FollowedAccount = { id: 'a1', handle: '@compte', niche, usual_views: null, added_at: NOW.toISOString() }
      expect(rowToAccount(accountToRow(a))).toEqual(a)
    }
  })

  it('vues habituelles : vides jusqu’au relevé Instagram', () => {
    const a = rowToAccount({ id: 'a1', handle: '@compte', niche: 'mental', usual_views: null, added_at: '2026-12-18T10:00:00+00:00' })
    expect(a).toEqual({ id: 'a1', handle: '@compte', niche: 'Mental', usual_views: null, added_at: '2026-12-18T10:00:00+00:00' })
    expect(rowToAccount({ ...accountToRow(a), usual_views: 9000 }).usual_views).toBe(9000)
  })
})
