import { describe, expect, it } from 'vitest'
import { ritualStepStates, dayRitualSteps, stateByKey, placeRitual, DEFAULT_DURATIONS, type RitualStepInput } from './ritual'
import { blockMissed, nextOpenBlock } from './timeline'

// Jour type : ouverture US 10:30, session jusqu'à 12:30, journal 12:40.
const OPEN = 630
const SEND = 750
const seq = (done: Partial<Record<string, boolean>> = {}, skipped: Partial<Record<string, boolean>> = {}): RitualStepInput[] => [
  { k: 'sport', s: 495, e: 545, done: !!done.sport, skipped: !!skipped.sport },
  { k: 'med', s: 585, e: 595, done: !!done.med, skipped: !!skipped.med },
  { k: 'routine', s: 595, e: 620, done: !!done.routine, skipped: !!skipped.routine },
  { k: 'session', s: OPEN, e: SEND, done: !!done.session },
  { k: 'journal', s: SEND + 10, e: SEND + 25, done: !!done.journal },
]

describe('séquence du jour : étape en cours et « Pas fait »', () => {
  it('avant l’ouverture : la prochaine étape du matin est en cours, rien n’est « Pas fait »', () => {
    expect(ritualStepStates(seq({ sport: true }), 578, OPEN)).toEqual(['done', 'current', 'pending', 'pending', 'pending'])
    expect(ritualStepStates(seq(), 500, OPEN)).toEqual(['current', 'pending', 'pending', 'pending', 'pending'])
  })

  it('avant l’ouverture, créneau fini sans être fait : l’étape reste à faire et la suivante prend la main', () => {
    // 10:00 : méditation (09:45-09:55) pas faite, routine en cours.
    expect(ritualStepStates(seq({ sport: true }), 600, OPEN)).toEqual(['done', 'pending', 'current', 'pending', 'pending'])
    // 10:25 : routine finie à 10:20 et pas faite : la session est la prochaine étape.
    expect(ritualStepStates(seq({ sport: true, med: true }), 625, OPEN)).toEqual(['done', 'done', 'pending', 'current', 'pending'])
  })

  it('à l’ouverture : sport, méditation et routine pas faites passent en « Pas fait »', () => {
    expect(ritualStepStates(seq(), OPEN, OPEN)).toEqual(['missed', 'missed', 'missed', 'current', 'pending'])
    expect(ritualStepStates(seq({ sport: true }), 629.9, OPEN)[1]).toBe('pending')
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

  it('une étape passée volontairement reste « passée », jamais « Pas fait »', () => {
    expect(ritualStepStates(seq({ sport: true }, { med: true }), 680, OPEN)).toEqual(['done', 'skipped', 'missed', 'current', 'pending'])
  })

  it('24 décembre (clôture anticipée), 13:20, méditation pas faite en « Pas fait », journal en cours', () => {
    const st = ritualStepStates(seq({ sport: true, routine: true, session: true }), 800, OPEN)
    expect(st[1]).toBe('missed')
    expect(st.filter(x => x === 'current')).toEqual(['current'])
    expect(st[4]).toBe('current')
  })

  it('jour sans session (férié) : le sport passe en « Pas fait » à la fin de son créneau', () => {
    const sport: RitualStepInput[] = [{ k: 'sport', s: 495, e: 545, done: false }]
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

// ─── Une seule règle pour toute la page : dayRitualSteps + blockMissed ───

describe('dayRitualSteps : même état pour la frise, la carte Rituel et la carte Maintenant', () => {
  const ritual = placeRitual([OPEN], DEFAULT_DURATIONS, 495)
  const at = (now: number, done: Partial<Record<'sport' | 'med' | 'routine' | 'journal', boolean>> = {}) =>
    stateByKey(dayRitualSteps({ ritual, dur: DEFAULT_DURATIONS, trading: true, sportDay: true, open: OPEN, sessionEnd: SEND, done, skip: {}, now }))
  const med = { s: ritual.sessions[0].med.s, e: ritual.sessions[0].med.e, ritual: 'med' }

  it('méditation ratée à 10:00 : neutre partout, pas « Pas fait » dans la frise', () => {
    const st = at(600, { sport: true })
    expect(st.med).toBe('pending')
    expect(blockMissed(med, 600, false, st.med)).toBe(false)
  })

  it('à l’ouverture (10:30) : « Pas fait » dans la frise comme dans la carte Rituel', () => {
    const st = at(OPEN, { sport: true })
    expect(st.med).toBe('missed')
    expect(blockMissed(med, OPEN, false, st.med)).toBe(true)
  })

  it('cochée à la main après coup : plus « Pas fait »', () => {
    const st = at(800, { sport: true, med: true })
    expect(blockMissed(med, 800, true, st.med)).toBe(false)
  })

  it('carte Maintenant : seule l’étape en cours du rituel peut être mise en avant', () => {
    const st = at(600, { sport: true })
    const blocks = [
      { id: 'med', ...med },
      { id: 'routine', s: ritual.sessions[0].routine.s, e: ritual.sessions[0].routine.e, ritual: 'routine' },
    ]
    const hb = nextOpenBlock(blocks, 600, () => false, b => st[b.ritual as 'med'] !== 'current')
    expect(hb?.id).toBe('routine')
  })

  it('tâche : « Pas fait » dès que son créneau est passé, sans attendre l’ouverture', () => {
    expect(blockMissed({ s: 540, e: 570, taskId: 't1' }, 600, false)).toBe(true)
    expect(blockMissed({ s: 540, e: 570, taskId: 't1' }, 600, true)).toBe(false)
    expect(blockMissed({ s: 540, e: 570 }, 600, false)).toBe(false) // bloc non cochable
  })

  it('jour férié (pas de session) : le sport seul, « Pas fait » à la fin de son créneau', () => {
    const st = stateByKey(dayRitualSteps({ ritual: placeRitual([], DEFAULT_DURATIONS, 495), dur: DEFAULT_DURATIONS, trading: false, sportDay: true, open: OPEN, sessionEnd: SEND, done: {}, skip: {}, now: 600 }))
    expect(st).toEqual({ sport: 'missed' })
  })
})
