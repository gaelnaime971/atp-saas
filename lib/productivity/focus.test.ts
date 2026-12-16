import { describe, expect, it } from 'vitest'
import { pickFocusKind, focusTitle } from './focus'
import { nextUpcomingBlock } from './timeline'

const base = { trading: true, open: 630, sessionEnd: 750, focusPending: true }

describe('mode focus selon le moment', () => {
  it('avant la session, une étape « Mode focus » à faire : cette étape du rituel', () => {
    expect(pickFocusKind({ ...base, nowMin: 578 })).toBe('ritual')
    expect(pickFocusKind({ ...base, nowMin: 629.9 })).toBe('ritual')
  })
  it('avant la session, plus d’étape « Mode focus » à faire : méditation libre', () => {
    expect(pickFocusKind({ ...base, nowMin: 600, focusPending: false })).toBe('free')
  })
  it('pendant la session : respiration anti-stress, même avec une étape focus à faire', () => {
    expect(pickFocusKind({ ...base, nowMin: 630 })).toBe('quick')
    expect(pickFocusKind({ ...base, nowMin: 749, focusPending: false })).toBe('quick')
  })
  it('après la session, le soir, un jour férié ou le week-end : méditation libre', () => {
    expect(pickFocusKind({ ...base, nowMin: 750 })).toBe('free')
    expect(pickFocusKind({ ...base, nowMin: 1150 })).toBe('free')
    expect(pickFocusKind({ ...base, trading: false, nowMin: 578 })).toBe('free')
  })
})

describe('titre du mode focus', () => {
  it('prend le nom de l’étape du rituel', () => {
    expect(focusTitle('ritual', 'Méditation')).toBe('MODE FOCUS · MÉDITATION AVANT LA SESSION')
    expect(focusTitle('ritual', 'Lecture du plan')).toBe('MODE FOCUS · LECTURE DU PLAN AVANT LA SESSION')
    expect(focusTitle('quick')).toBe('RESPIRATION ANTI-STRESS · 60 S')
    expect(focusTitle('free')).toBe('MODE FOCUS · MÉDITATION LIBRE')
  })
})

describe('ligne « Ensuite »', () => {
  const blocks = [
    { id: 'med', s: 585, e: 595 },
    { id: 'routine', s: 595, e: 620 },
    { id: 'session', s: 630, e: 750 },
    { id: 'dej', s: 780, e: 825 },
  ]
  const none = () => false
  it('donne le prochain bloc qui commence après maintenant', () => {
    expect(nextUpcomingBlock(blocks, 578, none)?.id).toBe('med')
    expect(nextUpcomingBlock(blocks, 578, none, b => b.id === 'med')?.id).toBe('routine')
  })
  it('jamais un bloc commencé ou passé', () => {
    expect(nextUpcomingBlock(blocks, 667, none)?.id).toBe('dej')
    expect(nextUpcomingBlock(blocks, 630, none)?.id).toBe('dej')
  })
  it('saute les blocs faits', () => {
    expect(nextUpcomingBlock(blocks, 578, b => b.id === 'med' || b.id === 'routine')?.id).toBe('session')
  })
  it('rien après le dernier bloc', () => {
    expect(nextUpcomingBlock(blocks, 800, none)).toBeUndefined()
  })
})
