import { describe, it, expect } from 'vitest'
import { cockpitHighlight, closingDue, fitTimeline, cockpitTaskPick, COCKPIT_QUERY, type FitKind, type FitSizes } from './cockpit'

const OPEN = 630 // 10:30
const SEND = 750 // 12:30
const CLOSE = 1140 // 19:00
const base = { alert: false, trading: true, nowMin: 600, open: OPEN, sessionEnd: SEND, noted: false, published: 0, closeAt: CLOSE }

describe('Cockpit · seuil', () => {
  it('1600 × 760 au minimum', () => {
    expect(COCKPIT_QUERY).toBe('(min-width: 1600px) and (min-height: 760px)')
  })
})

describe('Cockpit · carte qui compte maintenant', () => {
  it('Rituel avant l’ouverture, Corps pendant la session, Trading après tant que pas notée', () => {
    expect(cockpitHighlight({ ...base, nowMin: 500 })).toBe('rit')
    expect(cockpitHighlight({ ...base, nowMin: OPEN })).toBe('corps')
    expect(cockpitHighlight({ ...base, nowMin: SEND - 1 })).toBe('corps')
    expect(cockpitHighlight({ ...base, nowMin: SEND })).toBe('trade')
  })

  it('Diffusion ensuite, tant que les 3 publications ne sont pas faites et avant la clôture', () => {
    expect(cockpitHighlight({ ...base, nowMin: 800, noted: true })).toBe('diff')
    expect(cockpitHighlight({ ...base, nowMin: 800, noted: true, published: 3 })).toBeNull()
    expect(cockpitHighlight({ ...base, nowMin: CLOSE, noted: true })).toBeNull()
  })

  it('alerte cardiaque : Corps, prioritaire', () => {
    expect(cockpitHighlight({ ...base, nowMin: 700, alert: true })).toBe('corps')
    expect(cockpitHighlight({ ...base, nowMin: 500, alert: true })).toBe('corps')
  })

  it('jour sans bourse : seulement la diffusion', () => {
    expect(cockpitHighlight({ ...base, trading: false, nowMin: 500 })).toBe('diff')
    expect(cockpitHighlight({ ...base, trading: false, nowMin: 500, published: 3 })).toBeNull()
  })

  it('bouton Clôturer en or à partir de l’heure de clôture, si pas clôturée', () => {
    expect(closingDue(CLOSE - 1, CLOSE, false)).toBe(false)
    expect(closingDue(CLOSE, CLOSE, false)).toBe(true)
    expect(closingDue(CLOSE + 30, CLOSE, true)).toBe(false)
  })
})

describe('Cockpit · Ma journée coupée à ce qui tient', () => {
  const sz = (avail: number): FitSizes => ({ avail, rowGap: 4, h: { block: 40, gap: 26, now: 28 }, top: 32, more: 32 })
  const B = (id: string) => ({ kind: 'block' as FitKind, id })
  const G = { kind: 'gap' as FitKind, id: 'g' }
  const N = { kind: 'now' as FitKind, id: 'n' }
  const upcoming = [N, B('a'), B('b'), G, B('c'), B('d')]
  const past = [B('p1'), B('p2'), B('p3')]
  const rowsFor = (k: number) => (k === 0 ? upcoming : [...past.slice(past.length - k), ...upcoming.filter(r => r.kind !== 'now')])

  it('coupe après le dernier bloc entier et garde la place du bouton « Voir la suite »', () => {
    // 3 blocs passés cachés : bouton du haut (32 + 4). Puis now 28, a 44, b 44 = 116 ; gap 30 → 146 ; c 44 → 190.
    // Bouton du bas : 32 + 4. Budget = 200 − 36 − 36 = 128 → now, a, b (116).
    const r = fitTimeline(rowsFor, 3, 4, sz(200))
    expect(r.rows.map(x => x.id)).toEqual(['n', 'a', 'b'])
    expect(r.moreHidden).toBe(2)
    expect(r.pastHidden).toBe(3)
  })

  it('ne finit jamais sur un temps libre', () => {
    // Budget 150 − 36 − 36 = 78 : now + a (72) ; b ne tient pas.
    const r = fitTimeline(rowsFor, 3, 4, sz(150))
    expect(r.rows.at(-1)?.kind).toBe('block')
    expect(r.rows.map(x => x.id)).toEqual(['n', 'a'])
  })

  it('tout tient : remonte les derniers blocs passés, grisés, au-dessus', () => {
    // À venir sans « now » quand on remonte du passé : a b g c d = 40+44+30+44+44 = 202.
    // k = 1 : + 44 + bouton du haut 36 = 282 ; k = 2 : 326 ; k = 3 : 370 sans bouton du haut = 334.
    const r1 = fitTimeline(rowsFor, 3, 4, sz(300))
    expect(r1.pastShown).toBe(1)
    expect(r1.pastHidden).toBe(2)
    expect(r1.moreHidden).toBe(0)
    expect(r1.rows[0].id).toBe('p3')
    const r3 = fitTimeline(rowsFor, 3, 4, sz(340))
    expect(r3.pastShown).toBe(3)
    expect(r3.pastHidden).toBe(0)
  })

  it('aucun bloc : liste vide', () => {
    expect(fitTimeline(() => [], 0, 0, sz(300)).rows).toEqual([])
  })
})

describe('Cockpit · tâches', () => {
  it('le Top 3, puis 2 tâches du reste, ouvertes d’abord', () => {
    const t = (id: string, top: boolean, done: boolean) => ({ id, top, done })
    const pick = cockpitTaskPick([t('a', true, false), t('b', false, true), t('c', true, true), t('d', false, false), t('e', true, false), t('f', true, false), t('g', false, false)])
    expect(pick.top.map(x => x.id)).toEqual(['a', 'c', 'e'])
    expect(pick.rest.map(x => x.id)).toEqual(['d', 'g'])
    expect(pick.restOpen).toBe(2)
  })
})
