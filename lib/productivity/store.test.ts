import { describe, it, expect } from 'vitest'
import {
  dayKeyAt, dayDiff, mondayOf, tasksOfDay, upcomingTasks, storedDayScore, slotState, postStates,
  pastWeekBars, pastScoresNewestFirst, ritualKeysFor, average, putRow, restoreRow, sameRitual,
  dayRitualCounts, ritualDefFor, versionFor, marksOf, usesRitualV2,
  DEFAULT_SETTINGS, type TaskRow, type ProdData, type RitualRow, type RitualMarkRow, type RitualVersionRow,
} from './store'
import { defaultRitual, type RitualStepDef } from './ritual'
import { dayScore } from './score'

const GP = 'America/Guadeloupe'

const task = (o: Partial<TaskRow> & { id: string }): TaskRow => ({
  title: o.id, category: 'business', priority: 0, top3: false, planned_date: null, planned_min: null,
  duration_min: 30, done: false, done_at: null, abandoned_at: null, ...o,
})

const empty = (o: Partial<ProdData> = {}): ProdData => ({
  settings: DEFAULT_SETTINGS, tasks: [], rituals: [], marks: [], versions: [], posts: [], slots: [], days: [], ...o,
})

describe('le jour dans le fuseau de référence', () => {
  it('23:30 en Guadeloupe est encore le même jour, alors qu’il est 03:30 le lendemain en UTC', () => {
    expect(dayKeyAt(new Date('2026-12-16T03:30:00Z'), GP)).toBe('2026-12-15')
    expect(dayKeyAt(new Date('2026-12-16T04:00:00Z'), GP)).toBe('2026-12-16')
  })
  it('suit le fuseau choisi, pas celui du serveur', () => {
    const t = new Date('2026-12-15T23:30:00Z')
    expect(dayKeyAt(t, GP)).toBe('2026-12-15')
    expect(dayKeyAt(t, 'Europe/Paris')).toBe('2026-12-16')
  })
  it('compte les jours et trouve le lundi', () => {
    expect(dayDiff('2026-12-15', '2026-12-18')).toBe(3)
    expect(dayDiff('2026-12-31', '2027-01-01')).toBe(1)
    expect(mondayOf('2026-12-15')).toBe('2026-12-14')
    expect(mondayOf('2026-12-20')).toBe('2026-12-14') // dimanche
    expect(mondayOf('2026-12-14')).toBe('2026-12-14')
  })
})

describe('tâches reportées', () => {
  const today = '2026-12-15'
  const rows = [
    task({ id: 'aujourdhui', planned_date: today }),
    task({ id: 'hier-ouverte', planned_date: '2026-12-14', planned_min: 840 }),
    task({ id: 'hier-faite-hier', planned_date: '2026-12-14', done: true, done_at: '2026-12-14T20:00:00Z' }),
    // Faite aujourd'hui à 23:30 heure locale (03:30 UTC le lendemain).
    task({ id: 'hier-faite-ce-soir', planned_date: '2026-12-14', done: true, done_at: '2026-12-16T03:30:00Z' }),
    task({ id: 'mise-de-cote', planned_date: '2026-12-13', abandoned_at: '2026-12-13T23:00:00Z' }),
    task({ id: 'demain', planned_date: '2026-12-16' }),
    task({ id: 'kanban', planned_date: null }),
  ]

  it('une tâche pas faite un jour passé revient aujourd’hui, marquée reportée', () => {
    const got = tasksOfDay(rows, today, GP, today)
    const byId = Object.fromEntries(got.map(t => [t.row.id, t]))
    expect(Object.keys(byId).sort()).toEqual(['aujourdhui', 'hier-faite-ce-soir', 'hier-ouverte'])
    expect(byId['hier-ouverte']).toMatchObject({ carried: true, done: false })
    expect(byId['aujourdhui']).toMatchObject({ carried: false, done: false })
  })
  it('une tâche reportée cochée aujourd’hui reste dans la liste, cochée', () => {
    const got = tasksOfDay(rows, today, GP, today)
    expect(got.find(t => t.row.id === 'hier-faite-ce-soir')).toMatchObject({ carried: true, done: true })
  })
  it('rien n’est retiré automatiquement : une tâche reportée plusieurs jours revient toujours', () => {
    const old = [task({ id: 'vieille', planned_date: '2026-11-02' })]
    expect(tasksOfDay(old, today, GP, today).map(t => t.row.id)).toEqual(['vieille'])
  })
  it('ni les tâches du kanban sans jour, ni celles mises de côté, ni celles de demain', () => {
    const ids = tasksOfDay(rows, today, GP, today).map(t => t.row.id)
    expect(ids).not.toContain('kanban')
    expect(ids).not.toContain('mise-de-cote')
    expect(ids).not.toContain('demain')
    expect(upcomingTasks(rows, today).map(t => t.id)).toEqual(['demain'])
  })
  it('vue d’un jour passé : faite plus tard compte comme pas faite ce jour-là', () => {
    const got = tasksOfDay(rows, '2026-12-14', GP, today)
    const byId = Object.fromEntries(got.map(t => [t.row.id, t]))
    expect(byId['hier-faite-hier'].done).toBe(true)
    expect(byId['hier-faite-ce-soir'].done).toBe(false)
    expect(byId['hier-ouverte'].carried).toBe(false)
  })
  it('vue d’un jour passé : une tâche mise de côté compte le jour de sa clôture, plus après', () => {
    const r = [task({ id: 'x', planned_date: '2026-12-12', abandoned_at: '2026-12-13T23:00:00Z' })]
    expect(tasksOfDay(r, '2026-12-13', GP, today).map(t => t.row.id)).toEqual(['x'])
    expect(tasksOfDay(r, '2026-12-14', GP, today)).toEqual([])
  })
})

describe('score calculé depuis les données enregistrées', () => {
  const day = '2026-12-14' // lundi, jour de bourse
  const rit = (step: RitualRow['step'], done = true): RitualRow => ({ day, step, done, done_at: null, skipped: false })

  it('même formule que le score en direct', () => {
    const data = empty({
      tasks: [
        task({ id: 'a', planned_date: day, top3: true, done: true, done_at: '2026-12-14T15:00:00Z' }),
        task({ id: 'b', planned_date: day }),
      ],
      rituals: [rit('sport'), rit('med'), rit('routine', false)],
      posts: [{ day, channel: 'ig', state: 'pub', at_min: 600 }, { day, channel: 'x', state: 'prog', at_min: null }],
      slots: [{ day, slot: 0, done: true, done_at: null, channels_zeroed: ['wa', 'sms', 'ig', 'x', 'dc'] }, { day, slot: 1, done: false, done_at: null, channels_zeroed: ['wa', 'sms'] }],
    })
    const expected = dayScore({
      ritualsDone: 2, ritualsTotal: 4,
      tasks: [{ top: true, done: true }, { top: false, done: false }],
      diffusion: ['pub', 'prog', 'later'],
      slotsDone: 1, channelsZeroed: 2,
    })
    const got = storedDayScore(data, day, GP, '2026-12-15')
    expect(got).toEqual(expected)
    // 2/4, 2/3, 1,5/3, (1 + 2/5)/2 → 50 %, 66,7 %, 50 %, 70 % → 59
    expect(got?.score).toBe(59)
  })
  it('rien d’enregistré ce jour-là : pas de score', () => {
    expect(storedDayScore(empty(), day, GP, '2026-12-15')).toBeNull()
  })
  it('jour férié NYSE en semaine : seul le sport compte dans le rituel', () => {
    expect(ritualKeysFor('2026-12-25')).toEqual(['sport'])
    const d = '2026-12-25'
    const got = storedDayScore(empty({ rituals: [{ day: d, step: 'sport', done: true, done_at: null, skipped: false }] }), d, GP, '2026-12-28')
    expect(got?.pillars[0]).toBe(1)
  })
  it('créneaux messages et états de diffusion par défaut', () => {
    expect(slotState([], day)).toEqual({ slot: 0, zeroed: [] })
    expect(slotState([{ day, slot: 0, done: true, done_at: null, channels_zeroed: [] }, { day, slot: 1, done: false, done_at: null, channels_zeroed: ['dc', 'wa'] }], day))
      .toEqual({ slot: 1, zeroed: ['wa', 'dc'] })
    expect(postStates([], day)).toEqual({ ig: 'todo', x: 'todo', dc: 'later' })
  })
})

describe('rituel modifiable : les jours passés ne bougent pas', () => {
  const old = (day: string, step: RitualRow['step'], o: Partial<RitualRow> = {}): RitualRow => ({ day, step, done: true, done_at: null, skipped: false, ...o })
  const mark = (day: string, step_id: string, o: Partial<RitualMarkRow> = {}): RitualMarkRow => ({ day, step_id, done: true, done_at: null, skipped: false, source: 'manuel', ...o })
  const custom: RitualStepDef[] = [
    { id: 'sport', name: 'Padel', ico: 'padel', d: 50, fixed: true, at: 420, act: 'check' },
    { id: 'e1', name: 'Lecture', ico: 'book', d: 15, fixed: false, act: 'check' },
  ]

  it('jour d’avant (lignes anciennes seulement) : l’ancienne règle, une étape passée compte comme pas faite', () => {
    const d = '2026-12-14'
    const data = empty({ rituals: [old(d, 'sport'), old(d, 'med', { done: false, skipped: true })] })
    expect(usesRitualV2(data, d)).toBe(false)
    expect(dayRitualCounts(data, d)).toEqual({ done: 1, total: 4 })
  })

  it('une version créée aujourd’hui ne change ni le rituel ni le score des jours d’avant', () => {
    const versions: RitualVersionRow[] = [{ valid_from: '2026-12-16', steps: custom, buffer_min: 10 }]
    const data = empty({ versions, rituals: [old('2026-12-15', 'sport'), old('2026-12-15', 'med')] })
    expect(dayRitualCounts(data, '2026-12-15')).toEqual({ done: 2, total: 4 })
    expect(ritualDefFor(versions, '2026-12-15', DEFAULT_SETTINGS).steps.map(x => x.id)).toEqual(['sport', 'med', 'routine'])
    expect(ritualDefFor(versions, '2026-12-16', DEFAULT_SETTINGS).steps.map(x => x.id)).toEqual(['sport', 'e1'])
    expect(ritualDefFor(versions, '2026-12-22', DEFAULT_SETTINGS).steps.map(x => x.id)).toEqual(['sport', 'e1'])
  })

  it('la dernière version commencée avant le jour vaut', () => {
    const vs: RitualVersionRow[] = [
      { valid_from: '2026-12-10', steps: null, buffer_min: 20 },
      { valid_from: '2026-12-16', steps: custom, buffer_min: 5 },
    ]
    expect(versionFor(vs, '2026-12-09')).toBeUndefined()
    expect(versionFor(vs, '2026-12-12')?.buffer_min).toBe(20)
    expect(versionFor(vs, '2026-12-16')?.buffer_min).toBe(5)
    expect(ritualDefFor(vs, '2026-12-12', DEFAULT_SETTINGS)).toEqual({ ...defaultRitual(), buffer: 20 })
  })

  it('rituel modifiable : faites sur pas passées, journal compris', () => {
    const d = '2026-12-16'
    const data = empty({
      versions: [{ valid_from: d, steps: custom, buffer_min: 10 }],
      marks: [mark(d, 'sport'), mark(d, 'e1', { done: false, skipped: true })],
    })
    // sport, e1 (passée), journal → 1 faite sur 2 comptées
    expect(dayRitualCounts(data, d)).toEqual({ done: 1, total: 2 })
  })

  it('l’état du jour : la ligne nouvelle gagne sur l’ancienne, une étape gardée garde son état', () => {
    const d = '2026-12-16'
    const data = empty({ rituals: [old(d, 'sport'), old(d, 'med')], marks: [mark(d, 'med', { done: false })] })
    const m = marksOf(data, d)
    expect(m.sport.done).toBe(true)
    expect(m.med.done).toBe(false)
    // Le jour a une ligne nouvelle : nouvelle règle, avec le rituel par défaut.
    expect(dayRitualCounts(data, d)).toEqual({ done: 1, total: 4 })
  })

  it('férié NYSE en semaine : les étapes à heure fixe seules', () => {
    const d = '2026-12-25'
    const data = empty({ versions: [{ valid_from: '2026-12-16', steps: custom, buffer_min: 10 }], marks: [mark(d, 'sport')] })
    expect(dayRitualCounts(data, d)).toEqual({ done: 1, total: 1 })
  })
})

describe('barres de la semaine', () => {
  const today = '2026-12-17' // jeudi
  const data = empty({
    days: [
      { day: '2026-12-14', closed_at: '2026-12-14T23:00:00Z', score: 84, pillar_rituals: 1, pillar_tasks: 1, pillar_diffusion: 0.5, pillar_messages: 0.9, energy: 4, victory: null, moved_count: 0, abandoned_count: 0 },
      // Rouverte : le score figé est ignoré, on recalcule.
      { day: '2026-12-15', closed_at: null, score: 99, pillar_rituals: null, pillar_tasks: null, pillar_diffusion: null, pillar_messages: null, energy: null, victory: null, moved_count: null, abandoned_count: null },
    ],
    rituals: [{ day: '2026-12-15', step: 'sport', done: true, done_at: null, skipped: false }],
  })

  it('jour clôturé : score figé ; jour non clôturé : score recalculé ; jour vide : rien', () => {
    expect(pastWeekBars(data, today, GP)).toEqual([
      { day: '2026-12-14', value: 84, frozen: true },
      { day: '2026-12-15', value: 6, frozen: false },
      { day: '2026-12-16', value: null, frozen: false },
    ])
  })
  it('série et moyenne', () => {
    expect(pastScoresNewestFirst(data, today, GP, 4)).toEqual([null, 6, 84, null])
    expect(average([84, 6, null])).toBe(45)
    expect(average([null])).toBeNull()
  })
})

describe('mise à jour optimiste et retour arrière', () => {
  it('remet l’ancienne ligne, ou retire la nouvelle', () => {
    const a: RitualRow = { day: 'd', step: 'med', done: false, done_at: null, skipped: false }
    const b: RitualRow = { ...a, done: true }
    const list = putRow([a], b, sameRitual)
    expect(list).toEqual([b])
    expect(restoreRow(list, b, a, sameRitual)).toEqual([a])
    expect(restoreRow(putRow([], b, sameRitual), b, undefined, sameRitual)).toEqual([])
  })
})
