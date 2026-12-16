import { describe, expect, it } from 'vitest'
import { ritualStepStates, dayRitualSteps, stateByKey, defaultRitual, DEFAULT_DURATIONS, type RitualStepInput, type RitualDef } from './ritual'
import { blockMissed, blockFlag, blockOpen, nextOpenBlock } from './timeline'

// Jour type : ouverture US 10:30, session jusqu'à 12:30, journal 12:40.
const OPEN = 630
const SEND = 750
const seq = (done: Partial<Record<string, boolean>> = {}, skipped: Partial<Record<string, boolean>> = {}): RitualStepInput[] => [
  { k: 'sport', kind: 'pre', s: 495, e: 545, done: !!done.sport, skipped: !!skipped.sport },
  { k: 'med', kind: 'pre', s: 585, e: 595, done: !!done.med, skipped: !!skipped.med },
  { k: 'routine', kind: 'pre', s: 595, e: 620, done: !!done.routine, skipped: !!skipped.routine },
  { k: 'session', kind: 'session', s: OPEN, e: SEND, done: !!done.session },
  { k: 'journal', kind: 'journal', s: SEND + 10, e: SEND + 25, done: !!done.journal },
]

describe('séquence du jour : étape en cours, « À rattraper » et « Pas fait »', () => {
  it('avant l’ouverture : la prochaine étape du rituel est en cours', () => {
    expect(ritualStepStates(seq({ sport: true }), 578, OPEN)).toEqual(['done', 'current', 'pending', 'pending', 'pending'])
    expect(ritualStepStates(seq(), 500, OPEN)).toEqual(['current', 'pending', 'pending', 'pending', 'pending'])
  })

  it('avant l’ouverture, créneau fini sans être fait : « À rattraper », plus l’étape en cours', () => {
    // 10:00 : méditation (09:45-09:55) pas faite, routine en cours.
    expect(ritualStepStates(seq({ sport: true }), 600, OPEN)).toEqual(['done', 'late', 'current', 'pending', 'pending'])
    // 10:25 : routine finie à 10:20 et pas faite : la session est la prochaine étape.
    expect(ritualStepStates(seq({ sport: true, med: true }), 625, OPEN)).toEqual(['done', 'done', 'late', 'current', 'pending'])
  })

  it('à l’ouverture : les étapes pas faites passent en « Pas fait »', () => {
    expect(ritualStepStates(seq(), OPEN, OPEN)).toEqual(['missed', 'missed', 'missed', 'current', 'pending'])
    expect(ritualStepStates(seq({ sport: true }), 629.9, OPEN)[1]).toBe('late')
  })

  it('pendant la session : la session est en cours', () => {
    expect(ritualStepStates(seq({ sport: true, routine: true }), 680, OPEN)).toEqual(['done', 'missed', 'done', 'current', 'pending'])
  })

  it('après la session : le journal est en cours jusqu’à ce qu’il soit fait, même tard le soir', () => {
    const after = seq({ sport: true, routine: true, session: true })
    expect(ritualStepStates(after, 800, OPEN)).toEqual(['done', 'missed', 'done', 'done', 'current'])
    expect(ritualStepStates(after, 1290, OPEN)[4]).toBe('current')
    expect(ritualStepStates(seq({ sport: true, routine: true, session: true, journal: true }), 800, OPEN))
      .toEqual(['done', 'missed', 'done', 'done', 'done'])
  })

  it('une étape « Pas fait » cochée à la main repasse en « fait »', () => {
    expect(ritualStepStates(seq({ sport: true, med: true, session: true }), 800, OPEN)[1]).toBe('done')
  })

  it('une étape passée volontairement reste « passée », jamais « Pas fait » ni « À rattraper »', () => {
    expect(ritualStepStates(seq({ sport: true }, { med: true }), 680, OPEN)).toEqual(['done', 'skipped', 'missed', 'current', 'pending'])
    expect(ritualStepStates(seq({ sport: true }, { med: true }), 600, OPEN)[1]).toBe('skipped')
  })

  it('jour sans session (férié) : « Pas fait » à la fin du créneau', () => {
    const sport: RitualStepInput[] = [{ k: 'sport', kind: 'pre', s: 495, e: 545, done: false }]
    expect(ritualStepStates(sport, 520, null)).toEqual(['current'])
    expect(ritualStepStates(sport, 545, null)).toEqual(['missed'])
  })

  it('il n’y a jamais plus d’une étape en cours', () => {
    for (let t = 400; t <= 1300; t += 5) {
      const n = ritualStepStates(seq({ session: t >= SEND }), t, OPEN).filter(x => x === 'current').length
      expect(n).toBeLessThanOrEqual(1)
    }
  })
})

// ─── Une seule règle pour toute la page : dayRitualSteps + blockFlag ───

describe('dayRitualSteps : même état pour la frise, la carte Rituel et la carte Maintenant', () => {
  const def = defaultRitual(DEFAULT_DURATIONS)
  const at = (now: number, done: Partial<Record<string, boolean>> = {}, d: RitualDef = def) =>
    stateByKey(dayRitualSteps({ def: d, dayKind: 'trading', open: OPEN, sessionEnd: SEND, marks: Object.fromEntries(Object.entries(done).map(([k, v]) => [k, { done: !!v, skipped: false }])), now }))
  const med = { s: 585, e: 595, ritual: 'med' }

  it('séquence par défaut : padel, méditation, routine, session, journal', () => {
    const steps = dayRitualSteps({ def, dayKind: 'trading', open: OPEN, sessionEnd: SEND, marks: {}, now: 400 })
    expect(steps.map(x => [x.k, x.s, x.e])).toEqual([
      ['sport', 420, 470], ['med', 585, 595], ['routine', 595, 620], ['session', OPEN, SEND], ['journal', 760, 775],
    ])
  })

  it('méditation ratée à 10:00 : « À rattraper » dans la frise, pas « Pas fait »', () => {
    const st = at(600, { sport: true })
    expect(st.med).toBe('late')
    expect(blockMissed(med, 600, false, st.med)).toBe(false)
    expect(blockFlag(med, 600, false, st.med)).toBe('late')
    // Reste visible dans « Ma journée » sans déplier le passé.
    expect(blockOpen(med, 600, st.med)).toBe(true)
  })

  it('à l’ouverture (10:30) : « Pas fait » dans la frise comme dans la carte Rituel', () => {
    const st = at(OPEN, { sport: true })
    expect(st.med).toBe('missed')
    expect(blockMissed(med, OPEN, false, st.med)).toBe(true)
    expect(blockFlag(med, OPEN, false, st.med)).toBe('missed')
    expect(blockOpen(med, OPEN, st.med)).toBe(false)
  })

  it('cochée à la main après coup : plus rien d’orange', () => {
    const st = at(800, { sport: true, med: true })
    expect(blockFlag(med, 800, true, st.med)).toBeNull()
  })

  it('carte Maintenant : seule l’étape en cours du rituel peut être mise en avant', () => {
    const st = at(600, { sport: true })
    const blocks = [
      { id: 'med', ...med },
      { id: 'routine', s: 595, e: 620, ritual: 'routine' },
    ]
    const hb = nextOpenBlock(blocks, 600, () => false, b => st[b.ritual] !== 'current')
    expect(hb?.id).toBe('routine')
  })

  it('tâche : « Pas fait » dès que son créneau est passé, sans attendre l’ouverture', () => {
    expect(blockMissed({ s: 540, e: 570, taskId: 't1' }, 600, false)).toBe(true)
    expect(blockMissed({ s: 540, e: 570, taskId: 't1' }, 600, true)).toBe(false)
    expect(blockMissed({ s: 540, e: 570 }, 600, false)).toBe(false) // bloc non cochable
  })

  it('jour férié (pas de session) : les étapes à heure fixe seules', () => {
    const st = stateByKey(dayRitualSteps({ def, dayKind: 'holiday', open: OPEN, sessionEnd: SEND, marks: {}, now: 600 }))
    expect(st).toEqual({ sport: 'missed' })
  })

  it('week-end : rien', () => {
    expect(dayRitualSteps({ def, dayKind: 'off', open: OPEN, sessionEnd: SEND, marks: {}, now: 600 })).toEqual([])
  })

  it('suit la définition : nouvelle étape, ordre, marge', () => {
    const d: RitualDef = {
      buffer: 0,
      steps: [
        { id: 'e1', name: 'Lecture', ico: 'book', d: 15, fixed: false, act: 'check' },
        { id: 'med', name: 'Méditation', ico: 'med', d: 10, fixed: false, act: 'focus' },
      ],
    }
    const steps = dayRitualSteps({ def: d, dayKind: 'trading', open: OPEN, sessionEnd: SEND, marks: {}, now: 400 })
    expect(steps.map(x => [x.k, x.s, x.e])).toEqual([['e1', 605, 620], ['med', 620, 630], ['session', OPEN, SEND], ['journal', 760, 775]])
  })
})
