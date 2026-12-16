/**
 * Frise « Ma journée » : lignes à afficher entre les blocs.
 *
 *  - un bloc par élément de l'agenda ;
 *  - entre deux blocs : un temps libre affiché à partir de 20 min, avec
 *    « Planifier ici » à partir de 30 min s'il n'est pas déjà passé ;
 *    en dessous de 20 min, un simple espace ;
 *  - un repère « Maintenant » à sa place, avant le prochain bloc.
 * Les heures sont en minutes dans la journée (fractions acceptées).
 */

export const GAP_MIN = 20
export const PLAN_MIN = 30

export interface TimeSpan {
  s: number
  e: number
}

export type TimelineRow<B extends TimeSpan> =
  | { type: 'block'; block: B }
  | { type: 'gap'; start: number; minutes: number; canPlan: boolean; past: boolean }
  | { type: 'now'; next: B }
  | { type: 'spacer'; past: boolean }

/**
 * @param blocks blocs visibles, triés par heure de début
 * @param now    heure courante, en minutes
 * @param showPast vrai quand les blocs passés sont affichés aussi
 */
export function timelineRows<B extends TimeSpan>(blocks: readonly B[], now: number, showPast = false): TimelineRow<B>[] {
  const rows: TimelineRow<B>[] = []
  let prevEnd: number | null = null
  let nowPlaced = false
  for (const b of blocks) {
    const ps: number | null = prevEnd
    const gapStart = ps === null ? -1 : ps
    if (!nowPlaced && now < b.s && now >= gapStart && (ps !== null || !showPast)) {
      rows.push({ type: 'now', next: b })
      nowPlaced = true
    } else if (ps !== null) {
      const g = b.s - ps
      if (g >= GAP_MIN) {
        rows.push({ type: 'gap', start: ps, minutes: g, canPlan: ps >= now && g >= PLAN_MIN, past: ps <= now })
      } else {
        rows.push({ type: 'spacer', past: ps <= now })
      }
    }
    rows.push({ type: 'block', block: b })
    if (b.s <= now && now < b.e) nowPlaced = true
    prevEnd = ps === null ? b.e : Math.max(ps, b.e)
  }
  return rows
}

/**
 * Premier créneau libre d'au moins `minutes`, qui commence à `from` ou après
 * (arrondi aux 5 min). `null` s'il n'y en a plus avant `dayEnd`.
 */
export function firstFreeSlot(blocks: readonly TimeSpan[], from: number, minutes = PLAN_MIN, dayEnd = 20 * 60): number | null {
  const sorted = [...blocks].sort((a, b) => a.s - b.s)
  let cursor = Math.ceil(from / 5) * 5
  for (const b of sorted) {
    if (b.s - cursor >= minutes) return cursor
    cursor = Math.max(cursor, b.e)
  }
  return dayEnd - cursor >= minutes ? cursor : null
}

/** Premier bloc pas encore fini ni fait, en sautant ceux qu'on exclut. */
export function nextOpenBlock<B extends TimeSpan>(
  blocks: readonly B[],
  now: number,
  isDone: (b: B) => boolean,
  exclude: (b: B) => boolean = () => false,
): B | undefined {
  return blocks.find(b => b.e > now && !isDone(b) && !exclude(b))
}

/** Position en % d'une heure sur la mini-carte 07:00 → 20:00. */
export function mapPercent(minutes: number, start = 7 * 60, end = 20 * 60): number {
  return Math.max(0, Math.min(100, ((minutes - start) / (end - start)) * 100))
}

/** Prochain bloc qui commence après `now` (jamais un bloc déjà commencé ou passé). */
export function nextUpcomingBlock<B extends TimeSpan>(
  blocks: readonly B[],
  now: number,
  isDone: (b: B) => boolean,
  exclude: (b: B) => boolean = () => false,
): B | undefined {
  return [...blocks].sort((a, b) => a.s - b.s).find(b => b.s > now && !isDone(b) && !exclude(b))
}

/**
 * « Pas fait » dans la frise. Étape du rituel : uniquement si son état
 * (ritualStepStates, via dayRitualSteps) est « missed » : une étape ratée
 * avant l'ouverture est « À rattraper » (blockFlag), pas « Pas fait ».
 * Tâche : passée et pas faite.
 */
export function blockMissed(
  b: TimeSpan & { ritual?: string; taskId?: string },
  now: number,
  done: boolean,
  ritualState?: string,
): boolean {
  if (b.ritual) return ritualState === 'missed'
  return !!b.taskId && b.e <= now && !done
}

/**
 * Bloc encore affiché dans « Ma journée » sans déplier le passé : pas encore
 * fini, ou étape du rituel « À rattraper » (finie avant l'ouverture, pas faite).
 */
export function blockOpen(b: TimeSpan & { ritual?: string }, now: number, ritualState?: string): boolean {
  return b.e > now || (!!b.ritual && ritualState === 'late')
}

/** Signal orange d'un bloc : « Pas fait », « À rattraper » (étape du rituel avant l'ouverture), ou rien. */
export function blockFlag(
  b: TimeSpan & { ritual?: string; taskId?: string },
  now: number,
  done: boolean,
  ritualState?: string,
): 'missed' | 'late' | null {
  if (blockMissed(b, now, done, ritualState)) return 'missed'
  return b.ritual && ritualState === 'late' ? 'late' : null
}
