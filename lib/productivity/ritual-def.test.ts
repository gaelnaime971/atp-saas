import { describe, expect, it } from 'vitest'
import {
  ritualTimes, sortByTime, placeDay, stepWarnings, addStep, removeStep, restoreStep, moveInChain, nextBuffer,
  ritualProblem, stepProblem, isSafePageUrl, parseSteps, cleanStep, ritualCounts, defaultRitual, pageLabel,
  RITUAL_MAX, type RitualStepDef,
} from './ritual'
import { adminPageFromPath, adminPagePath } from '@/lib/nav/admin-pages'

const OPEN = 630 // 10:30
const step = (id: string, o: Partial<RitualStepDef> = {}): RitualStepDef => ({ id, name: id, ico: 'flag', d: 10, fixed: false, act: 'check', ...o })

describe('horaires : enchaînement, marge, heure fixe', () => {
  it('les étapes « avant la session » s’enchaînent dans l’ordre pour finir à ouverture − marge', () => {
    const T = ritualTimes([step('a', { d: 20 }), step('b', { d: 10 }), step('c', { d: 25 })], OPEN, 10)
    expect(T).toEqual({ a: { s: 565, e: 585 }, b: { s: 585, e: 595 }, c: { s: 595, e: 620 } })
  })

  it('la marge décale tout l’enchaînement ; 0 = finir à l’ouverture', () => {
    expect(ritualTimes([step('a', { d: 25 })], OPEN, 30).a).toEqual({ s: 575, e: 600 })
    expect(ritualTimes([step('a', { d: 25 })], OPEN, 0).a).toEqual({ s: 605, e: 630 })
  })

  it('une étape à heure fixe garde son heure et ne compte pas dans l’enchaînement', () => {
    const T = ritualTimes([step('p', { fixed: true, at: 420, d: 50 }), step('a', { d: 10 }), step('b', { d: 25 })], OPEN, 10)
    expect(T.p).toEqual({ s: 420, e: 470 })
    expect(T.a).toEqual({ s: 585, e: 595 })
    expect(T.b).toEqual({ s: 595, e: 620 })
  })

  it('tri par heure, ordre d’enchaînement conservé', () => {
    const list = [step('a'), step('p', { fixed: true, at: 600 }), step('b')]
    expect(sortByTime(list, OPEN, 10).map(x => x.id)).toEqual(['a', 'p', 'b'])
  })

  it('2e session : l’enchaînement se replace avant chaque session, l’heure fixe reste unique', () => {
    const r = placeDay([step('p', { fixed: true, at: 420 }), step('a', { d: 10 })], [900, OPEN], 10)
    expect(r.fixed.map(x => [x.step.id, x.s])).toEqual([['p', 420]])
    expect(r.sessions.map(x => [x.start, x.steps[0].s, x.steps[0].e])).toEqual([[OPEN, 610, 620], [900, 880, 890]])
  })

  it('marge par paliers 0, 5, 10, 15, 20, 30, bloquée aux bornes', () => {
    expect(nextBuffer(10, 1)).toBe(15)
    expect(nextBuffer(20, 1)).toBe(30)
    expect(nextBuffer(30, 1)).toBe(30)
    expect(nextBuffer(0, -1)).toBe(0)
  })
})

describe('alertes : chevauchement, après l’ouverture, avant 05:00', () => {
  it('chevauchement entre une étape à heure fixe et l’enchaînement', () => {
    const w = stepWarnings([step('p', { fixed: true, at: 580, d: 20 }), step('a', { d: 10 })], OPEN, 10)
    // a : 10:10 – 10:20 ; p : 09:40 – 10:00 → pas de chevauchement
    expect(w).toEqual({ p: null, a: null })
    const w2 = stepWarnings([step('p', { fixed: true, at: 605, d: 10 }), step('a', { d: 10 })], OPEN, 10)
    expect(w2.p).toMatchObject({ kind: 'overlap' })
    expect(w2.a).toMatchObject({ kind: 'overlap' })
  })

  it('deux étapes qui se touchent ne se chevauchent pas', () => {
    const w = stepWarnings([step('p', { fixed: true, at: 600, d: 10 }), step('a', { d: 10 })], OPEN, 10)
    expect(w).toEqual({ p: null, a: null })
  })

  it('étape à heure fixe qui finit après l’ouverture', () => {
    expect(stepWarnings([step('p', { fixed: true, at: 625, d: 15 })], OPEN, 10).p).toEqual({ kind: 'after-open' })
  })

  it('début avant 05:00', () => {
    const w = stepWarnings([step('a', { d: 120 }), step('b', { d: 120 }), step('c', { d: 120 }), step('d', { d: 60 })], OPEN, 10)
    expect(w.a).toEqual({ kind: 'too-early' })
    expect(w.d).toBeNull()
  })

  it('le rituel par défaut n’a aucune alerte', () => {
    const w = stepWarnings(defaultRitual().steps, OPEN, 10)
    expect(Object.values(w).every(x => x === null)).toBe(true)
  })
})

describe('5 étapes maximum', () => {
  it('ajout : la nouvelle étape arrive en premier dans l’enchaînement', () => {
    const list = addStep(defaultRitual().steps, 'e1', OPEN, 10)!
    expect(list.map(x => x.id)).toEqual(['sport', 'e1', 'med', 'routine'])
    expect(ritualTimes(list, OPEN, 10).e1).toEqual({ s: 575, e: 585 })
  })

  it('pas de 6e étape', () => {
    let list = defaultRitual().steps
    list = addStep(list, 'e1', OPEN, 10)!
    list = addStep(list, 'e2', OPEN, 10)!
    expect(list).toHaveLength(RITUAL_MAX)
    expect(addStep(list, 'e3', OPEN, 10)).toBeNull()
    expect(ritualProblem({ steps: [...list, step('e3')], buffer: 10 })).toBe('5 étapes maximum.')
  })

  it('suppression puis « Annuler » : l’étape revient à sa place', () => {
    const list = defaultRitual().steps
    const r = removeStep(list, 'med')
    expect(r.steps.map(x => x.id)).toEqual(['sport', 'routine'])
    expect(restoreStep(r.steps, r.removed!, OPEN, 10).map(x => x.id)).toEqual(['sport', 'med', 'routine'])
  })

  it('« Plus tôt » / « Plus tard » changent l’ordre d’enchaînement', () => {
    const list = defaultRitual().steps
    const moved = moveInChain(list, 'routine', -1, OPEN, 10)
    expect(moved.map(x => x.id)).toEqual(['sport', 'routine', 'med'])
    expect(ritualTimes(moved, OPEN, 10).med).toEqual({ s: 610, e: 620 })
    // Bornes et étape à heure fixe : rien ne bouge.
    expect(moveInChain(list, 'med', -1, OPEN, 10).map(x => x.id)).toEqual(['sport', 'med', 'routine'])
    expect(moveInChain(list, 'sport', 1, OPEN, 10).map(x => x.id)).toEqual(['sport', 'med', 'routine'])
  })
})

describe('validation des adresses « Ouvrir une page »', () => {
  it('accepte une page du site ou une adresse https://', () => {
    for (const u of ['/admin/dashboard/trading-perso', '/dashboard', '/x?y=1#z', 'https://calendar.google.com/r/day', 'https://exemple.fr']) {
      expect(isSafePageUrl(u), u).toBe(true)
    }
  })

  it('refuse javascript:, data:, http:, // et le reste', () => {
    for (const u of [
      'javascript:alert(1)', 'JavaScript:alert(1)', ' javascript:alert(1)', 'data:text/html,<b>x</b>', 'http://exemple.fr',
      '//exemple.fr', '/\\exemple.fr', 'https://', 'https:///x', 'exemple.fr', 'vbscript:x', 'file:///etc/passwd',
      '/ a', '/a\nb', '', `/${'a'.repeat(200)}`,
    ]) {
      expect(isSafePageUrl(u), u).toBe(false)
    }
    expect(isSafePageUrl(undefined)).toBe(false)
  })

  it('une étape « Ouvrir une page » avec une adresse refusée n’est pas enregistrable', () => {
    expect(stepProblem(step('a', { act: 'page', url: 'javascript:alert(1)' }))).toMatch(/^Adresse refusée/)
    expect(stepProblem(step('a', { act: 'page', url: '/admin/dashboard' }))).toBeNull()
  })
})

describe('validation d’une étape (même règle que la base)', () => {
  it('nom 28 car., détail 60 car., durée 5 à 120, heure fixe valide', () => {
    expect(stepProblem(step('a', { name: '  ' }))).toMatch(/nom/)
    expect(stepProblem(step('a', { name: 'x'.repeat(29) }))).toMatch(/28/)
    expect(stepProblem(step('a', { note: 'x'.repeat(61) }))).toMatch(/60/)
    expect(stepProblem(step('a', { d: 4 }))).toMatch(/Durée/)
    expect(stepProblem(step('a', { d: 121 }))).toMatch(/Durée/)
    expect(stepProblem(step('a', { fixed: true, at: 1440 }))).toMatch(/Heure/)
    expect(stepProblem(step('a', { act: 'focus', wh: true }))).toMatch(/WHOOP/)
  })

  it('ids uniques, jamais « session » ni « journal »', () => {
    expect(ritualProblem({ steps: [step('a'), step('a')], buffer: 10 })).toBe('Étape invalide.')
    expect(ritualProblem({ steps: [step('journal')], buffer: 10 })).toBe('Étape invalide.')
    expect(ritualProblem({ steps: [step('Abc')], buffer: 10 })).toBe('Étape invalide.')
    expect(ritualProblem({ steps: [step('a')], buffer: 7 })).toBe('Marge invalide.')
    expect(ritualProblem(defaultRitual())).toBeNull()
  })

  it('lecture depuis la base : invalide → rituel par défaut (null)', () => {
    expect(parseSteps(null)).toBeNull()
    expect(parseSteps([{ id: 'a', name: 'A', ico: 'flag', d: 10, fixed: false, act: 'page', url: 'javascript:x' }])).toBeNull()
    expect(parseSteps(defaultRitual().steps)).toEqual(defaultRitual().steps)
  })

  it('nettoyage avant enregistrement : pas de réglage d’une autre action', () => {
    expect(cleanStep(step('a', { act: 'focus', url: '/x', wh: true, note: '' }))).toEqual({ id: 'a', name: 'a', ico: 'flag', d: 10, fixed: false, act: 'focus', breath: 'carre' })
  })

  it('« Padel » passé en « Ouvrir une page » : son réglage WHOOP ne bloque pas l’enregistrement', () => {
    const steps = defaultRitual().steps.map(x => (x.id === 'sport' ? { ...x, act: 'page' as const, url: '/admin/dashboard' } : x))
    expect(ritualProblem({ steps, buffer: 10 })).not.toBeNull()
    expect(ritualProblem({ steps: steps.map(cleanStep), buffer: 10 })).toBeNull()
  })
})

describe('score du rituel', () => {
  it('faites sur pas passées, journal compris', () => {
    const def = defaultRitual()
    expect(ritualCounts(def, 'trading', {})).toEqual({ done: 0, total: 4 })
    expect(ritualCounts(def, 'trading', { sport: { done: true, skipped: false }, med: { done: false, skipped: true }, journal: { done: true, skipped: false } }))
      .toEqual({ done: 2, total: 3 })
    expect(ritualCounts(def, 'holiday', { sport: { done: true, skipped: false } })).toEqual({ done: 1, total: 1 })
  })
})

describe('textes et adresse directe', () => {
  it('libellé de la page ouverte', () => {
    expect(pageLabel('/admin/dashboard/trading-perso')).toBe('ton dashboard trading')
    expect(pageLabel('https://www.tradingview.com/chart')).toBe('tradingview.com')
    expect(pageLabel('/admin/dashboard/crm')).toBe('la page /admin/dashboard/crm')
  })

  it('adresse directe des pages admin', () => {
    expect(adminPagePath('productivite')).toBe('/admin/dashboard/productivite')
    expect(adminPagePath('overview')).toBe('/admin/dashboard')
    expect(adminPageFromPath('/admin/dashboard/productivite')).toBe('productivite')
    expect(adminPageFromPath('/admin/dashboard/trading-perso?x=1')).toBe('trading-perso')
    expect(adminPageFromPath('/admin/dashboard')).toBe('overview')
    expect(adminPageFromPath('/admin/dashboard/inconnue')).toBeNull()
    expect(adminPageFromPath('/dashboard')).toBeNull()
  })
})
