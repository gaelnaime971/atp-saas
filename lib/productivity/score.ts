/**
 * Score du jour : moyenne de 4 piliers, chacun de 0 à 1, ramenée sur 100.
 *  - Rituels  : étapes faites / 4 (sport, méditation, routine, journal)
 *  - Tâches   : tâches du jour faites, le Top 3 compte double
 *  - Diffusion: 3 canaux, publié = 1, programmé = ½
 *  - Messages : 2 créneaux ; un créneau en cours compte au prorata des
 *               canaux mis à zéro (5 canaux)
 */

export type DiffusionState = 'todo' | 'later' | 'ready' | 'prog' | 'pub'

export interface ScoreTask {
  top?: boolean
  done: boolean
}

export interface ScoreInput {
  ritualsDone: number
  ritualsTotal?: number
  /** Tâches du jour seulement (pas celles reportées à plus tard). */
  tasks: readonly ScoreTask[]
  diffusion: readonly DiffusionState[]
  slotsDone: number
  slotsTotal?: number
  /** Canaux mis à zéro dans le créneau en cours. */
  channelsZeroed: number
  channelsTotal?: number
}

export interface DayScore {
  score: number
  /** Rituels, Tâches, Diffusion, Messages : fractions de 0 à 1. */
  pillars: [number, number, number, number]
}

export function diffusionValue(s: DiffusionState): number {
  return s === 'pub' ? 1 : s === 'prog' ? 0.5 : 0
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x))

export function tasksPillar(tasks: readonly ScoreTask[]): number {
  let total = 0
  let done = 0
  for (const t of tasks) {
    const w = t.top ? 2 : 1
    total += w
    if (t.done) done += w
  }
  return total ? done / total : 0
}

export function dayScore(i: ScoreInput): DayScore {
  const ritualsTotal = i.ritualsTotal ?? 4
  const slotsTotal = i.slotsTotal ?? 2
  const channelsTotal = i.channelsTotal ?? 5
  const rituals = clamp01(ritualsTotal ? i.ritualsDone / ritualsTotal : 0)
  const tasks = tasksPillar(i.tasks)
  const diffusion = i.diffusion.length
    ? clamp01(i.diffusion.reduce((a, s) => a + diffusionValue(s), 0) / i.diffusion.length)
    : 0
  const inSlot = i.slotsDone < slotsTotal ? i.channelsZeroed / channelsTotal : 0
  const messages = clamp01(Math.min(slotsTotal, i.slotsDone + inSlot) / slotsTotal)
  const pillars: DayScore['pillars'] = [rituals, tasks, diffusion, messages]
  const score = Math.round(((rituals + tasks + diffusion + messages) / 4) * 100)
  return { score, pillars }
}

export type ScoreTierKey = 'alpha' | 'solide' | 'lancee' | 'route'

export function scoreTier(score: number): { key: ScoreTierKey; label: string } {
  if (score >= 80) return { key: 'alpha', label: 'Journée alpha' }
  if (score >= 60) return { key: 'solide', label: 'Solide' }
  if (score >= 40) return { key: 'lancee', label: 'Bien lancée' }
  return { key: 'route', label: 'En route' }
}

/** Série : nombre de jours consécutifs à 70 et plus, en partant du plus récent. */
export function streakAtLeast(scoresNewestFirst: readonly (number | null)[], min = 70): number {
  let n = 0
  for (const s of scoresNewestFirst) {
    if (s == null || s < min) break
    n++
  }
  return n
}

export interface CapProgress {
  pct: number
  daysLeft: number
  perDay: number
}

/** Objectif du mois : avancement, jours restants après aujourd'hui, montant par jour. */
export function capProgress(current: number, target: number, day: number, daysInMonth: number): CapProgress {
  const daysLeft = Math.max(0, daysInMonth - day)
  const rest = Math.max(0, target - current)
  return {
    pct: target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0,
    daysLeft,
    perDay: Math.round(rest / Math.max(1, daysLeft)),
  }
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate()
}
