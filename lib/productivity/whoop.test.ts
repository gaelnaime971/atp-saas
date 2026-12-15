import { describe, it, expect } from 'vitest'
import {
  summarize, summarizeRecovery, summarizeSleep, whoopSportHit, shouldMarkSportViaWhoop,
  type WhoopRecovery, type WhoopToday,
} from './whoop'
import type { RitualRow } from './store'

// Valeurs inventées pour les tests : aucune donnée réelle.
const scored = (score: number): WhoopRecovery => ({
  cycle_id: 1, score_state: 'SCORED',
  score: { recovery_score: score, resting_heart_rate: 50.4, hrv_rmssd_milli: 61.7, user_calibrating: false },
})

describe('WHOOP · zones de recovery', () => {
  it('vert à 67 et plus, jaune de 34 à 66, rouge à 33 et moins', () => {
    expect(summarizeRecovery(scored(100)).zone).toBe('vert')
    expect(summarizeRecovery(scored(67)).zone).toBe('vert')
    expect(summarizeRecovery(scored(66)).zone).toBe('jaune')
    expect(summarizeRecovery(scored(34)).zone).toBe('jaune')
    expect(summarizeRecovery(scored(33)).zone).toBe('rouge')
    expect(summarizeRecovery(scored(0)).zone).toBe('rouge')
  })

  it('arrondit le score, la FC au repos et la VFC', () => {
    const r = summarizeRecovery(scored(66.6))
    expect(r).toMatchObject({ state: 'scored', score: 67, zone: 'vert', restingHr: 50, hrvMs: 62, calibrating: false })
  })
})

describe('WHOOP · recovery pas encore calculée', () => {
  it('aucune recovery pour le cycle du jour : en cours de calcul', () => {
    expect(summarizeRecovery(null)).toMatchObject({ state: 'pending', score: null, zone: null })
  })

  it('PENDING_SCORE : en cours de calcul, sans zone ni repos', () => {
    const r = summarizeRecovery({ cycle_id: 1, score_state: 'PENDING_SCORE' })
    expect(r).toMatchObject({ state: 'pending', zone: null, restingHr: null })
  })

  it('UNSCORABLE : non calculable', () => {
    expect(summarizeRecovery({ cycle_id: 1, score_state: 'UNSCORABLE' }).state).toBe('unscorable')
  })

  it('résumé complet : effort seulement si le cycle est calculé', () => {
    const now = new Date('2026-12-15T12:00:00Z')
    const base = { recovery: null, sleep: null, workouts: [], now }
    expect(summarize({ ...base, cycle: { id: 1, start: '', score_state: 'PENDING_SCORE', score: { strain: 4 } } }).strain).toBeNull()
    expect(summarize({ ...base, cycle: { id: 1, start: '', score_state: 'SCORED', score: { strain: 8.4 } } }).strain).toBe(8.4)
    expect(summarize({ ...base, cycle: null }).recovery.state).toBe('pending')
  })
})

describe('WHOOP · sommeil', () => {
  it('durée endormie = léger + profond + paradoxal ; ignore les siestes', () => {
    const h = 3_600_000
    const sleep = {
      start: '', end: '', nap: false, score_state: 'SCORED' as const,
      score: { sleep_performance_percentage: 88.2, stage_summary: { total_in_bed_time_milli: 8 * h, total_awake_time_milli: h / 2, total_light_sleep_time_milli: 3 * h, total_slow_wave_sleep_time_milli: 1.5 * h, total_rem_sleep_time_milli: 2 * h } },
    }
    expect(summarizeSleep(sleep)).toEqual({ performance: 88, durationMin: 390 })
    expect(summarizeSleep({ ...sleep, nap: true })).toBeNull()
    expect(summarizeSleep({ ...sleep, score_state: 'PENDING_SCORE' })).toBeNull()
  })
})

describe('WHOOP · sport du rituel', () => {
  const GP = 'America/Guadeloupe' // UTC−4
  const OPEN = 10 * 60 + 30 // 10:30 en Guadeloupe (9:30 New York en hiver)
  const w = (start: string, end: string): WhoopToday['workouts'][number] => ({ start, end, sport: 'padel', strain: 9 })

  it('coche avec une activité d’au moins 20 min commencée avant l’ouverture', () => {
    expect(whoopSportHit([w('2026-12-15T11:00:00Z', '2026-12-15T12:00:00Z')], '2026-12-15', GP, OPEN)).toBe('2026-12-15T12:00:00Z')
    expect(whoopSportHit([w('2026-12-15T11:00:00Z', '2026-12-15T11:20:00Z')], '2026-12-15', GP, OPEN)).toBe('2026-12-15T11:20:00Z')
  })

  it('ignore une activité trop courte, après l’ouverture ou d’un autre jour', () => {
    expect(whoopSportHit([w('2026-12-15T11:00:00Z', '2026-12-15T11:19:00Z')], '2026-12-15', GP, OPEN)).toBeNull()
    expect(whoopSportHit([w('2026-12-15T14:30:00Z', '2026-12-15T15:30:00Z')], '2026-12-15', GP, OPEN)).toBeNull()
    // 23:00 en Guadeloupe la veille (03:00 UTC le 15).
    expect(whoopSportHit([w('2026-12-15T03:00:00Z', '2026-12-15T04:00:00Z')], '2026-12-15', GP, OPEN)).toBeNull()
  })

  it('garde la première activité terminée', () => {
    const list = [w('2026-12-15T12:30:00Z', '2026-12-15T13:30:00Z'), w('2026-12-15T10:00:00Z', '2026-12-15T11:00:00Z')]
    expect(whoopSportHit(list, '2026-12-15', GP, OPEN)).toBe('2026-12-15T11:00:00Z')
  })

  it('le choix manuel gagne toujours', () => {
    const hit = '2026-12-15T12:00:00Z'
    const row = (r: Partial<RitualRow>): RitualRow => ({ day: '2026-12-15', step: 'sport', done: false, done_at: null, skipped: false, ...r })
    expect(shouldMarkSportViaWhoop(undefined, hit)).toBe(true)
    expect(shouldMarkSportViaWhoop(undefined, null)).toBe(false)
    // Décoché à la main, coché à la main, passé, ou ancienne ligne sans source : on ne touche à rien.
    expect(shouldMarkSportViaWhoop(row({ source: 'manuel' }), hit)).toBe(false)
    expect(shouldMarkSportViaWhoop(row({ done: true, done_at: hit, source: 'manuel' }), hit)).toBe(false)
    expect(shouldMarkSportViaWhoop(row({ skipped: true }), hit)).toBe(false)
    expect(shouldMarkSportViaWhoop(row({ done: true, source: 'whoop' }), hit)).toBe(false)
  })
})
