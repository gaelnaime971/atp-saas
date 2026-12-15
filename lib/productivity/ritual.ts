/**
 * Placement automatique du rituel avant session.
 *
 * Tout finit 10 min avant l'ouverture US : routine pré-marché juste avant,
 * méditation juste avant la routine. Le sport (avant la 1re session
 * seulement) garde son heure, sauf s'il déborderait sur la méditation :
 * on l'avance alors pour qu'il finisse pile au début de la méditation.
 */

export type RitualKey = 'sport' | 'med' | 'routine' | 'journal'

export interface RitualDurations {
  sport: number
  med: number
  routine: number
}

export interface Span {
  s: number
  e: number
}

export const RITUAL_MARGIN = 10
export const DEFAULT_DURATIONS: RitualDurations = { sport: 50, med: 10, routine: 25 }
export const RITUAL_OPTIONS: Record<keyof RitualDurations, readonly number[]> = {
  sport: [30, 45, 50, 60, 75, 90],
  med: [5, 10, 15, 20],
  routine: [15, 20, 25, 30, 40],
}

export interface SessionRitual {
  med: Span
  routine: Span
}

export function ritualBefore(sessionStart: number, dur: RitualDurations): SessionRitual {
  const routineEnd = sessionStart - RITUAL_MARGIN
  const routineStart = routineEnd - dur.routine
  return {
    routine: { s: routineStart, e: routineEnd },
    med: { s: routineStart - dur.med, e: routineStart },
  }
}

export interface DayRitual {
  sport: Span
  sessions: SessionRitual[]
}

/** Rituel de la journée : sport avant la 1re session, méditation + routine avant chaque session. */
export function placeRitual(sessionStarts: readonly number[], dur: RitualDurations, sportStart: number): DayRitual {
  const sorted = [...sessionStarts].sort((a, b) => a - b)
  const sessions = sorted.map(s => ritualBefore(s, dur))
  let s = sportStart
  if (sessions.length) s = Math.min(sportStart, sessions[0].med.s - dur.sport)
  return { sport: { s, e: s + dur.sport }, sessions }
}

/** Option suivante (+1) ou précédente (−1) dans la liste des durées ; reste sur place aux bornes. */
export function stepDuration(key: keyof RitualDurations, current: number, dir: 1 | -1): number {
  const list = RITUAL_OPTIONS[key]
  const i = list.indexOf(current)
  if (i < 0) return list[0]
  const j = Math.max(0, Math.min(list.length - 1, i + dir))
  return list[j]
}

// ─── État des étapes de la séquence du jour ─────────────────────────

export type RitualStepKey = RitualKey | 'session'
export type RitualStepState = 'done' | 'skipped' | 'missed' | 'current' | 'pending'

export interface RitualStepInput {
  k: RitualStepKey
  /** Créneau prévu, en minutes dans la journée. */
  s: number
  e: number
  done: boolean
  skipped?: boolean
}

const MORNING: readonly RitualStepKey[] = ['sport', 'med', 'routine']

/**
 * État de chaque étape, dans l'ordre de la séquence.
 *
 *  - Sport, méditation et routine pas faites à l'ouverture US passent en
 *    « Pas fait » (sans session ce jour-là : à la fin de leur créneau).
 *    On peut toujours les cocher à la main ensuite.
 *  - L'étape en cours est la première étape pas faite dont le moment n'est
 *    pas passé : avant l'ouverture, la prochaine étape du matin dont le
 *    créneau n'est pas fini ; pendant la session, la session ; après, le
 *    journal, jusqu'à ce qu'il soit fait.
 *  - Une étape du matin dont le créneau est fini avant l'ouverture reste
 *    « à faire » (ni en cours, ni « Pas fait ») jusqu'à l'ouverture.
 *
 * @param open heure d'ouverture US, ou null un jour sans session
 */
export function ritualStepStates(steps: readonly RitualStepInput[], now: number, open: number | null): RitualStepState[] {
  let curPlaced = false
  return steps.map(x => {
    if (x.done) return 'done'
    if (x.skipped && x.k !== 'session') return 'skipped'
    const morning = MORNING.includes(x.k)
    if (morning && now >= (open ?? x.e)) return 'missed'
    // Le journal reste à faire jusqu'à ce qu'il soit fait ; la session
    // n'est « pas faite » que tant qu'elle n'est pas finie.
    const stillOpen = morning ? x.e > now : true
    if (!curPlaced && stillOpen) {
      curPlaced = true
      return 'current'
    }
    return 'pending'
  })
}

// ─── États du rituel pour toute la page (frise, carte Rituel, carte Maintenant) ───

export interface DayRitualInput {
  ritual: DayRitual
  dur: RitualDurations
  /** Jour avec session US (jour de bourse). */
  trading: boolean
  /** Jour avec sport (jour de bourse, ou férié en semaine). */
  sportDay: boolean
  open: number
  sessionEnd: number
  /** Minutes du journal après la fin de session, et sa durée. */
  journalAfter?: number
  journalDur?: number
  done: Partial<Record<RitualKey, boolean>>
  skip: Partial<Record<RitualKey, boolean>>
  now: number
}

export interface DayRitualStep {
  k: RitualStepKey
  s: number
  e: number
  state: RitualStepState
}

/**
 * Séquence du jour et état de chaque étape, calculés UNE fois pour toute la
 * page avec ritualStepStates : la frise, la carte Rituel et la carte
 * Maintenant lisent ce même résultat.
 */
export function dayRitualSteps(i: DayRitualInput): DayRitualStep[] {
  const sr = i.trading ? i.ritual.sessions[0] : undefined
  const jAfter = i.journalAfter ?? 10
  const jDur = i.journalDur ?? 15
  const spans: { k: RitualStepKey; s: number; e: number }[] = []
  if (i.sportDay) spans.push({ k: 'sport', s: i.ritual.sport.s, e: i.ritual.sport.s + i.dur.sport })
  if (sr) {
    spans.push({ k: 'med', s: sr.med.s, e: sr.med.e })
    spans.push({ k: 'routine', s: sr.routine.s, e: sr.routine.e })
    spans.push({ k: 'session', s: i.open, e: i.sessionEnd })
    spans.push({ k: 'journal', s: i.sessionEnd + jAfter, e: i.sessionEnd + jAfter + jDur })
  }
  const states = ritualStepStates(
    spans.map(x => ({
      ...x,
      done: x.k === 'session' ? i.now >= i.sessionEnd : !!i.done[x.k],
      skipped: x.k !== 'session' && !!i.skip[x.k],
    })),
    i.now,
    sr ? i.open : null,
  )
  return spans.map((x, n) => ({ ...x, state: states[n] }))
}

/** Accès par clé : état d'une étape, ou undefined si elle n'existe pas ce jour-là. */
export function stateByKey(steps: readonly DayRitualStep[]): Partial<Record<RitualStepKey, RitualStepState>> {
  const out: Partial<Record<RitualStepKey, RitualStepState>> = {}
  for (const x of steps) out[x.k] = x.state
  return out
}
