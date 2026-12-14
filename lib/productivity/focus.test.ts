import { describe, expect, it } from 'vitest'
import { pickFocusKind } from './focus'
import { nextUpcomingBlock } from './timeline'

const base = { trading: true, open: 630, sessionEnd: 750, medDone: false }

describe('mode focus selon le moment', () => {
  it('avant la session, méditation pas faite : méditation du rituel', () => {
    expect(pickFocusKind({ ...base, nowMin: 578 })).toBe('ritual')
    expect(pickFocusKind({ ...base, nowMin: 629.9 })).toBe('ritual')
  })
  it('avant la session, méditation déjà faite : méditation libre', () => {
    expect(pickFocusKind({ ...base, nowMin: 600, medDone: true })).toBe('free')
  })
  it('pendant la session : respiration anti-stress, même si la méditation n’est pas faite', () => {
    expect(pickFocusKind({ ...base, nowMin: 630 })).toBe('quick')
    expect(pickFocusKind({ ...base, nowMin: 749, medDone: true })).toBe('quick')
  })
  it('après la session, le soir, un jour férié ou le week-end : méditation libre', () => {
    expect(pickFocusKind({ ...base, nowMin: 750 })).toBe('free')
    expect(pickFocusKind({ ...base, nowMin: 1150 })).toBe('free')
    expect(pickFocusKind({ ...base, trading: false, nowMin: 578 })).toBe('free')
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
