import { describe, expect, it } from 'vitest'
import { daysBetween, daysUntil, decisionCountdown, displayDay } from './countdown'
import { nextMeeting } from './central-banks'
import { zonedTimeToUtc } from '@/lib/time'

const PARIS = 'Europe/Paris'
const GUADELOUPE = 'America/Guadeloupe'
const TOKYO = 'Asia/Tokyo'

const boj = nextMeeting('BOJ', '2026-11-27')!
const fed = nextMeeting('FED', '2026-11-27')!

describe('comptes à rebours J−x : un seul calcul', () => {
  it('réunions de référence', () => {
    expect(boj.decisionDate).toBe('2026-12-18')
    expect(fed.decisionDate).toBe('2026-12-09')
  })

  it('BoJ sans heure : la date reste le 18 déc. dans tous les fuseaux', () => {
    const now = zonedTimeToUtc('2026-11-27', '17:36', PARIS).getTime() // 12:36 en Guadeloupe, 01:36 le 28 à Tokyo
    for (const tz of [PARIS, GUADELOUPE, TOKYO]) expect(decisionCountdown('BOJ', boj, now, tz).day).toBe('2026-12-18')
    expect(decisionCountdown('BOJ', boj, now, PARIS).days).toBe(21)
    expect(decisionCountdown('BOJ', boj, now, GUADELOUPE).days).toBe(21)
    expect(decisionCountdown('BOJ', boj, now, TOKYO).days).toBe(20)
  })

  it('le jour « aujourd’hui » est celui du membre, pas celui de la banque', () => {
    // 22:00 le 27 en Guadeloupe = 03:00 le 28 à Paris = 11:00 le 28 à Tokyo.
    const now = zonedTimeToUtc('2026-11-27', '22:00', GUADELOUPE).getTime()
    expect(decisionCountdown('BOJ', boj, now, GUADELOUPE).days).toBe(21)
    expect(decisionCountdown('BOJ', boj, now, PARIS).days).toBe(20)
    expect(decisionCountdown('BOJ', boj, now, TOKYO).days).toBe(20)
  })

  it('Fed à heure fixe (14:00 à New York) : date convertie dans le fuseau du membre', () => {
    const now = zonedTimeToUtc('2026-11-27', '17:36', PARIS).getTime()
    const paris = decisionCountdown('FED', fed, now, PARIS)
    const gpe = decisionCountdown('FED', fed, now, GUADELOUPE)
    const tokyo = decisionCountdown('FED', fed, now, TOKYO)
    expect([paris.day, paris.days]).toEqual(['2026-12-09', 12]) // 20:00 à Paris
    expect([gpe.day, gpe.days]).toEqual(['2026-12-09', 12]) // 15:00 en Guadeloupe
    expect([tokyo.day, tokyo.days]).toEqual(['2026-12-10', 12]) // 04:00 le 10 à Tokyo, depuis le 28
    expect(paris.at).toBe(tokyo.at)
  })

  it('le jour même : J−0, jamais négatif', () => {
    const now = zonedTimeToUtc('2026-12-18', '09:00', TOKYO).getTime()
    expect(decisionCountdown('BOJ', boj, now, TOKYO).days).toBe(0)
    expect(daysUntil('2026-12-01', zonedTimeToUtc('2026-12-02', '10:00', PARIS).getTime(), PARIS)).toBe(0)
  })

  it('outils', () => {
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3)
    expect(displayDay({ date: '2026-12-18', at: null }, TOKYO)).toBe('2026-12-18')
    expect(displayDay({ date: '2026-12-09', at: zonedTimeToUtc('2026-12-09', '14:00', 'America/New_York').getTime() }, TOKYO)).toBe('2026-12-10')
  })
})
