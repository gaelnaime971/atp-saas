/**
 * WHOOP sur la page Productivité : résumé du jour (échangé avec
 * /api/admin/whoop/data) et règles pures. Aucun jeton ici : ils ne
 * quittent jamais le serveur (lib/whoop/server.ts).
 */

import { recoveryZone, type RecoveryZone } from './body'
import { zonedParts, dayKey } from './time'
import type { RitualRow } from './store'

// ─── Réponses de l'API WHOOP v2 (champs lus seulement) ────────────────

export type WhoopScoreState = 'SCORED' | 'PENDING_SCORE' | 'UNSCORABLE'

export interface WhoopCycle {
  id: number
  start: string
  end?: string | null
  score_state: WhoopScoreState
  score?: { strain?: number | null } | null
}

export interface WhoopRecovery {
  cycle_id: number
  score_state: WhoopScoreState
  score?: {
    recovery_score?: number | null
    resting_heart_rate?: number | null
    hrv_rmssd_milli?: number | null
    user_calibrating?: boolean | null
  } | null
}

export interface WhoopSleep {
  start: string
  end: string
  nap: boolean
  score_state: WhoopScoreState
  score?: {
    sleep_performance_percentage?: number | null
    stage_summary?: {
      total_in_bed_time_milli?: number | null
      total_awake_time_milli?: number | null
      total_light_sleep_time_milli?: number | null
      total_slow_wave_sleep_time_milli?: number | null
      total_rem_sleep_time_milli?: number | null
    } | null
  } | null
}

export interface WhoopWorkout {
  start: string
  end: string
  sport_name?: string | null
  score_state: WhoopScoreState
  score?: { strain?: number | null } | null
}

// ─── Résumé envoyé au navigateur ──────────────────────────────────────

export interface WhoopToday {
  status: 'ok'
  syncedAt: string
  recovery: {
    state: 'scored' | 'pending' | 'unscorable'
    score: number | null
    zone: RecoveryZone | null
    restingHr: number | null
    hrvMs: number | null
    calibrating: boolean
  }
  sleep: { performance: number | null; durationMin: number | null } | null
  strain: number | null
  workouts: { start: string; end: string; sport: string; strain: number | null }[]
}

export type WhoopPayload =
  | { status: 'not-configured' }
  | { status: 'not-connected' }
  | { status: 'unavailable' }
  | WhoopToday

const num = (x: number | null | undefined): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null)

/** Recovery : calculée (zone), en cours de calcul (pas encore là ou PENDING), ou non calculable. */
export function summarizeRecovery(r: WhoopRecovery | null): WhoopToday['recovery'] {
  if (!r || r.score_state === 'PENDING_SCORE') {
    return { state: 'pending', score: null, zone: null, restingHr: null, hrvMs: null, calibrating: false }
  }
  if (r.score_state !== 'SCORED' || !r.score || num(r.score.recovery_score) == null) {
    return { state: 'unscorable', score: null, zone: null, restingHr: null, hrvMs: null, calibrating: false }
  }
  const score = Math.round(r.score.recovery_score!)
  return {
    state: 'scored',
    score,
    zone: recoveryZone(score),
    restingHr: num(r.score.resting_heart_rate) != null ? Math.round(r.score.resting_heart_rate!) : null,
    hrvMs: num(r.score.hrv_rmssd_milli) != null ? Math.round(r.score.hrv_rmssd_milli!) : null,
    calibrating: !!r.score.user_calibrating,
  }
}

/** Sommeil principal (pas une sieste) : performance et durée endormie (léger + profond + paradoxal). */
export function summarizeSleep(s: WhoopSleep | null): WhoopToday['sleep'] {
  if (!s || s.nap || s.score_state !== 'SCORED' || !s.score) return null
  const st = s.score.stage_summary
  const asleep = st
    ? (st.total_light_sleep_time_milli ?? 0) + (st.total_slow_wave_sleep_time_milli ?? 0) + (st.total_rem_sleep_time_milli ?? 0)
    : 0
  const inBed = st ? (st.total_in_bed_time_milli ?? 0) - (st.total_awake_time_milli ?? 0) : 0
  const ms = asleep > 0 ? asleep : inBed
  return {
    performance: num(s.score.sleep_performance_percentage) != null ? Math.round(s.score.sleep_performance_percentage!) : null,
    durationMin: ms > 0 ? Math.round(ms / 60000) : null,
  }
}

export function summarize(i: {
  cycle: WhoopCycle | null
  recovery: WhoopRecovery | null
  sleep: WhoopSleep | null
  workouts: readonly WhoopWorkout[]
  now: Date
}): WhoopToday {
  return {
    status: 'ok',
    syncedAt: i.now.toISOString(),
    recovery: summarizeRecovery(i.recovery),
    sleep: summarizeSleep(i.sleep),
    strain: i.cycle && i.cycle.score_state === 'SCORED' ? num(i.cycle.score?.strain) : null,
    workouts: i.workouts.map(w => ({
      start: w.start, end: w.end, sport: (w.sport_name ?? '').trim() || 'activité',
      strain: w.score_state === 'SCORED' ? num(w.score?.strain) : null,
    })),
  }
}

// ─── Sport du rituel via WHOOP ────────────────────────────────────────

export const WHOOP_SPORT_MIN_MINUTES = 20

/**
 * Activité WHOOP qui coche le sport : commencée aujourd'hui (fuseau `tz`)
 * avant l'ouverture US (`openMin`, minutes du jour), d'au moins 20 min.
 * Renvoie l'instant de fin (heure « fait à »), sinon null.
 */
export function whoopSportHit(workouts: WhoopToday['workouts'], day: string, tz: string, openMin: number): string | null {
  let best: string | null = null
  for (const w of workouts) {
    const a = new Date(w.start)
    const b = new Date(w.end)
    if ((b.getTime() - a.getTime()) / 60000 < WHOOP_SPORT_MIN_MINUTES) continue
    const p = zonedParts(a, tz)
    if (dayKey(p) !== day || p.h * 60 + p.mi >= openMin) continue
    if (!best || w.end < best) best = w.end
  }
  return best
}

/**
 * Faut-il écrire l'étape « faite via WHOOP » (l'étape « À cocher » avec
 * l'option WHOOP) ? Seulement s'il n'y a encore aucune ligne pour elle ce
 * jour-là : un choix manuel (coché, décoché ou passé, source « manuel » ou
 * ancienne ligne sans source) gagne toujours.
 */
export function shouldMarkSportViaWhoop(row: Pick<RitualRow, 'done'> | undefined, hitEnd: string | null): boolean {
  return !!hitEnd && !row
}
