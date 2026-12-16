/**
 * Rituel avant session, modifiable.
 *
 * Une étape est soit « à heure fixe » (elle commence à `at`), soit « avant la
 * session » : ces étapes s'enchaînent dans l'ordre de la liste pour finir
 * `buffer` minutes avant l'ouverture US (10 min par défaut). Une 2e session
 * dans la journée : les étapes « avant la session » se placent aussi avant
 * elle ; les étapes à heure fixe restent uniques.
 *
 * Session US et journal ne font pas partie de la définition : ils suivent les
 * horaires du marché.
 *
 * Sans rituel enregistré, le rituel par défaut reprend celui d'avant : padel
 * à 07:00, méditation puis routine pré-marché enchaînées pour finir 10 min
 * avant l'ouverture, avec les durées déjà réglées.
 */

import type { BreathKind } from './breath'
import type { TaskCategory } from './quick-add'

export interface Span {
  s: number
  e: number
}

/** Clés des étapes d'avant le rituel modifiable (productivity_rituals, historique). */
export type RitualKey = 'sport' | 'med' | 'routine' | 'journal'

/** Durées réglées avant le rituel modifiable (productivity_settings) : reprises par le rituel par défaut. */
export interface RitualDurations {
  sport: number
  med: number
  routine: number
}
export const DEFAULT_DURATIONS: RitualDurations = { sport: 50, med: 10, routine: 25 }

// ─── Définition ───────────────────────────────────────────────────────

export const RITUAL_ICONS = [
  { k: 'padel', label: 'Raquette', cat: 'corps' },
  { k: 'dumbbell', label: 'Musculation', cat: 'corps' },
  { k: 'drop', label: 'Eau', cat: 'corps' },
  { k: 'sun', label: 'Réveil', cat: 'corps' },
  { k: 'med', label: 'Méditation', cat: 'corps' },
  { k: 'heart', label: 'Cœur', cat: 'corps' },
  { k: 'book', label: 'Lecture', cat: 'trading' },
  { k: 'news', label: 'Actus', cat: 'trading' },
  { k: 'chart', label: 'Analyse', cat: 'trading' },
  { k: 'routine', label: 'Checklist', cat: 'trading' },
  { k: 'flag', label: 'Objectif', cat: 'trading' },
  { k: 'coffee', label: 'Café', cat: 'perso' },
] as const satisfies readonly { k: string; label: string; cat: TaskCategory }[]

export type RitualIcon = (typeof RITUAL_ICONS)[number]['k']
export type RitualAct = 'check' | 'focus' | 'page'

export interface RitualStepDef {
  /** Identifiant stable : l'état du jour (fait, passé) y est rattaché. */
  id: string
  name: string
  /** Détail, affiché sous l'étape dans « Ma journée ». */
  note?: string
  ico: RitualIcon
  /** Durée en minutes. */
  d: number
  /** true : à heure fixe (`at`) ; false : avant la session, enchaînée. */
  fixed: boolean
  /** Début, en minutes dans la journée (étape à heure fixe). */
  at?: number
  act: RitualAct
  /** « À cocher » : WHOOP coche l'étape quand il voit une séance. */
  wh?: boolean
  /** « Mode focus » : exercice de respiration. */
  breath?: BreathKind
  /** « Ouvrir une page » : adresse interne (/…) ou https://… */
  url?: string
}

export interface RitualDef {
  steps: RitualStepDef[]
  /** Marge avant l'ouverture US, en minutes. */
  buffer: number
}

export const RITUAL_MAX = 5
export const NAME_MAX = 28
export const NOTE_MAX = 60
export const URL_MAX = 200
export const DURATION_STEPS: readonly number[] = [5, 10, 15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 120]
export const BUFFER_OPTIONS: readonly number[] = [0, 5, 10, 15, 20, 30]
export const DEFAULT_BUFFER = 10
/** Avant 05:00, une étape est signalée. */
export const EARLIEST_START = 5 * 60
export const DEFAULT_SPORT_AT = 7 * 60
/** Routine pré-marché : la page Trading perso de l'admin. */
export const DEFAULT_ROUTINE_URL = '/admin/dashboard/trading-perso'
export const STEP_ID_RE = /^[a-z0-9][a-z0-9_-]{0,31}$/
/** Clés réservées à la session et au journal (hors définition). */
export const RESERVED_STEP_IDS: readonly string[] = ['session', 'journal']

const ICON_KEYS: readonly string[] = RITUAL_ICONS.map(x => x.k)

export function iconCategory(ico: string): TaskCategory {
  return RITUAL_ICONS.find(x => x.k === ico)?.cat ?? 'corps'
}

/** Le rituel d'avant, avec les durées déjà réglées. */
export function defaultRitual(dur: RitualDurations = DEFAULT_DURATIONS, breath: BreathKind = 'carre'): RitualDef {
  return {
    buffer: DEFAULT_BUFFER,
    steps: [
      { id: 'sport', name: 'Padel', note: 'avant la 1re session', ico: 'padel', d: dur.sport, fixed: true, at: DEFAULT_SPORT_AT, act: 'check', wh: true },
      { id: 'med', name: 'Méditation', ico: 'med', d: dur.med, fixed: false, act: 'focus', breath },
      { id: 'routine', name: 'Routine pré-marché', note: 'check-in, biais, niveaux, plan', ico: 'routine', d: dur.routine, fixed: false, act: 'page', url: DEFAULT_ROUTINE_URL },
    ],
  }
}

// ─── Validation (même règle que la base : productivity_ritual_steps_ok) ──

/**
 * Adresse d'une étape « Ouvrir une page » : seulement une adresse interne
 * (/…, mais pas //… ni /\…) ou https://… ; sans espace ni caractère de
 * contrôle, 200 caractères max. javascript:, data:, http:… sont refusées.
 */
export function isSafePageUrl(url: unknown): url is string {
  if (typeof url !== 'string' || !url || url.length > URL_MAX) return false
  if (/[\s\u0000-\u001f\u007f]/.test(url)) return false
  if (url.startsWith('/')) return !/^\/[/\\]/.test(url)
  if (!/^https:\/\/[^/\\]/.test(url)) return false
  try {
    return new URL(url).protocol === 'https:'
  } catch {
    return false
  }
}

const isInt = (x: unknown, lo: number, hi: number) => typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi

export const URL_REFUSED = 'Adresse refusée : une page du site (/…) ou une adresse https://… seulement.'

/** Raison du refus d'une étape, ou null si elle est valable. */
export function stepProblem(x: RitualStepDef): string | null {
  if (typeof x.name !== 'string' || !x.name.trim()) return 'Donne un nom à l’étape.'
  if (x.name.length > NAME_MAX) return `Nom : ${NAME_MAX} caractères maximum.`
  if (x.note != null && (typeof x.note !== 'string' || x.note.length > NOTE_MAX)) return `Détail : ${NOTE_MAX} caractères maximum.`
  if (!ICON_KEYS.includes(x.ico)) return 'Icône inconnue.'
  if (!isInt(x.d, 5, 120)) return 'Durée : de 5 à 120 min.'
  if (typeof x.fixed !== 'boolean') return 'Choisis quand faire l’étape.'
  if (x.fixed && !isInt(x.at, 0, 1439)) return 'Heure de début invalide.'
  if (x.act !== 'check' && x.act !== 'focus' && x.act !== 'page') return 'Action inconnue.'
  if (x.wh != null && (typeof x.wh !== 'boolean' || (x.wh && x.act !== 'check'))) return 'WHOOP ne coche que les étapes « À cocher ».'
  if (x.breath != null && x.breath !== 'carre' && x.breath !== 'coherence') return 'Respiration inconnue.'
  if (x.act === 'page' && !isSafePageUrl(x.url)) return URL_REFUSED
  if (x.act !== 'page' && x.url != null && (typeof x.url !== 'string' || x.url.length > URL_MAX)) return 'Adresse trop longue.'
  return null
}

/** Raison du refus d'un rituel, ou null s'il est valable. */
export function ritualProblem(def: RitualDef): string | null {
  if (!BUFFER_OPTIONS.includes(def.buffer)) return 'Marge invalide.'
  if (!Array.isArray(def.steps)) return 'Rituel invalide.'
  if (def.steps.length > RITUAL_MAX) return `${RITUAL_MAX} étapes maximum.`
  const ids = new Set<string>()
  for (const x of def.steps) {
    if (!STEP_ID_RE.test(x.id) || RESERVED_STEP_IDS.includes(x.id) || ids.has(x.id)) return 'Étape invalide.'
    ids.add(x.id)
    const p = stepProblem(x)
    if (p) return p
  }
  return null
}

/**
 * Lit une liste d'étapes venue de la base. null si elle est absente ou
 * invalide : on retombe alors sur le rituel par défaut.
 */
export function parseSteps(raw: unknown): RitualStepDef[] | null {
  if (!Array.isArray(raw)) return null
  const steps: RitualStepDef[] = raw.map(r => {
    const o = (r ?? {}) as Record<string, unknown>
    const x: RitualStepDef = {
      id: String(o.id ?? ''), name: String(o.name ?? ''), ico: String(o.ico ?? '') as RitualIcon,
      d: Number(o.d), fixed: o.fixed === true, act: String(o.act ?? '') as RitualAct,
    }
    if (typeof o.note === 'string') x.note = o.note
    if (x.fixed) x.at = Number(o.at)
    if (typeof o.wh === 'boolean') x.wh = o.wh
    if (o.breath === 'carre' || o.breath === 'coherence') x.breath = o.breath
    if (typeof o.url === 'string') x.url = o.url
    return x
  })
  return ritualProblem({ steps, buffer: DEFAULT_BUFFER }) ? null : steps
}

/** Étape prête à être enregistrée : sans champ vide ni réglage d'une autre action. */
export function cleanStep(x: RitualStepDef): RitualStepDef {
  const out: RitualStepDef = { id: x.id, name: x.name, ico: x.ico, d: x.d, fixed: x.fixed, act: x.act }
  if (x.note) out.note = x.note
  if (x.fixed) out.at = x.at
  if (x.act === 'check' && x.wh) out.wh = true
  if (x.act === 'focus') out.breath = x.breath ?? 'carre'
  if (x.act === 'page' && x.url) out.url = x.url
  return out
}

// ─── Horaires ─────────────────────────────────────────────────────────

/**
 * Créneau de chaque étape un jour d'ouverture `open` : les étapes « avant la
 * session » s'enchaînent, dans l'ordre de la liste, pour finir à
 * `open - buffer` ; les étapes à heure fixe commencent à `at`.
 */
export function ritualTimes(steps: readonly RitualStepDef[], open: number, buffer: number): Record<string, Span> {
  const T: Record<string, Span> = {}
  let end = open - buffer
  for (let i = steps.length - 1; i >= 0; i--) {
    const x = steps[i]
    if (x.fixed) continue
    T[x.id] = { s: end - x.d, e: end }
    end -= x.d
  }
  for (const x of steps) if (x.fixed) T[x.id] = { s: x.at ?? 0, e: (x.at ?? 0) + x.d }
  return T
}

/** Étapes triées par heure de début (l'ordre d'enchaînement est conservé). */
export function sortByTime(steps: readonly RitualStepDef[], open: number, buffer: number): RitualStepDef[] {
  const T = ritualTimes(steps, open, buffer)
  return steps.map((x, i) => ({ x, i })).sort((a, b) => T[a.x.id].s - T[b.x.id].s || a.i - b.i).map(o => o.x)
}

export interface PlacedStep extends Span {
  step: RitualStepDef
}

export interface DayPlacement {
  /** Étapes à heure fixe : une fois dans la journée. */
  fixed: PlacedStep[]
  /** Étapes « avant la session », placées avant chaque session. */
  sessions: { start: number; steps: PlacedStep[] }[]
}

/** Placement de la journée : étapes à heure fixe, et l'enchaînement avant chaque session. */
export function placeDay(steps: readonly RitualStepDef[], sessionStarts: readonly number[], buffer: number): DayPlacement {
  const fixed = steps.filter(x => x.fixed).map(x => ({ step: x, s: x.at ?? 0, e: (x.at ?? 0) + x.d })).sort((a, b) => a.s - b.s)
  const chain = steps.filter(x => !x.fixed)
  const sessions = [...sessionStarts].sort((a, b) => a - b).map(start => {
    const T = ritualTimes(chain, start, buffer)
    return { start, steps: chain.map(x => ({ step: x, ...T[x.id] })) }
  })
  return { fixed, sessions }
}

/** Étapes d'une journée à une session, triées par heure. */
export function placedForSession(steps: readonly RitualStepDef[], open: number, buffer: number): PlacedStep[] {
  const p = placeDay(steps, [open], buffer)
  return [...p.fixed, ...p.sessions[0].steps].sort((a, b) => a.s - b.s)
}

// ─── Alertes de l'éditeur ─────────────────────────────────────────────

export type StepWarning =
  | { kind: 'after-open' }
  | { kind: 'overlap'; other: PlacedStep }
  | { kind: 'too-early' }

/**
 * Alerte (orange) de chaque étape : une étape à heure fixe qui finit après
 * l'ouverture, puis un chevauchement avec une autre étape, puis un début
 * avant 05:00.
 */
export function stepWarnings(steps: readonly RitualStepDef[], open: number, buffer: number): Record<string, StepWarning | null> {
  const placed = placedForSession(steps, open, buffer)
  const out: Record<string, StepWarning | null> = {}
  for (const p of placed) {
    const other = placed.find(o => o.step.id !== p.step.id && o.s < p.e && p.s < o.e)
    out[p.step.id] = p.step.fixed && p.e > open ? { kind: 'after-open' }
      : other ? { kind: 'overlap', other }
        : p.s < EARLIEST_START ? { kind: 'too-early' }
          : null
  }
  return out
}

// ─── Modifications (éditeur) ──────────────────────────────────────────

/** Nouvelle étape, en premier dans l'enchaînement. null au-delà de 5 étapes. */
export function addStep(steps: readonly RitualStepDef[], id: string, open: number, buffer: number): RitualStepDef[] | null {
  if (steps.length >= RITUAL_MAX) return null
  const fc = steps.findIndex(x => !x.fixed)
  const list = steps.slice()
  list.splice(fc < 0 ? list.length : fc, 0, { id, name: 'Nouvelle étape', ico: 'flag', d: 10, fixed: false, act: 'check' })
  return sortByTime(list, open, buffer)
}

export interface RemovedStep {
  step: RitualStepDef
  idx: number
}

export function removeStep(steps: readonly RitualStepDef[], id: string): { steps: RitualStepDef[]; removed: RemovedStep | null } {
  const idx = steps.findIndex(x => x.id === id)
  if (idx < 0) return { steps: steps.slice(), removed: null }
  return { steps: steps.filter(x => x.id !== id), removed: { step: steps[idx], idx } }
}

/** « Annuler » après une suppression : l'étape revient à sa place. */
export function restoreStep(steps: readonly RitualStepDef[], r: RemovedStep, open: number, buffer: number): RitualStepDef[] {
  if (steps.length >= RITUAL_MAX || steps.some(x => x.id === r.step.id)) return steps.slice()
  const list = steps.slice()
  list.splice(Math.min(r.idx, list.length), 0, r.step)
  return sortByTime(list, open, buffer)
}

/** « Plus tôt » (−1) ou « Plus tard » (+1) dans l'enchaînement. */
export function moveInChain(steps: readonly RitualStepDef[], id: string, dir: -1 | 1, open: number, buffer: number): RitualStepDef[] {
  const chain = steps.filter(x => !x.fixed).map(x => x.id)
  const ci = chain.indexOf(id)
  const other = chain[ci + dir]
  if (ci < 0 || other === undefined) return steps.slice()
  const list = steps.slice()
  const a = list.findIndex(x => x.id === id)
  const b = list.findIndex(x => x.id === other)
  ;[list[a], list[b]] = [list[b], list[a]]
  return sortByTime(list, open, buffer)
}

/** Durée suivante (+1) ou précédente (−1) ; la même aux bornes. */
export function nextDuration(d: number, dir: -1 | 1): number {
  const v = dir > 0 ? DURATION_STEPS.find(n => n > d) : DURATION_STEPS.filter(n => n < d).pop()
  return v ?? d
}

export function nextBuffer(b: number, dir: -1 | 1): number {
  const v = dir > 0 ? BUFFER_OPTIONS.find(n => n > b) : BUFFER_OPTIONS.filter(n => n < b).pop()
  return v ?? b
}

// ─── États des étapes de la séquence du jour ─────────────────────────

/** Clé d'une étape de la séquence : id d'une étape du rituel, 'session' ou 'journal'. */
export type RitualStepKey = string
export type RitualStepKind = 'pre' | 'session' | 'journal'
export type RitualStepState = 'done' | 'skipped' | 'missed' | 'late' | 'current' | 'pending'

export interface RitualStepInput {
  k: RitualStepKey
  kind: RitualStepKind
  /** Créneau prévu, en minutes dans la journée. */
  s: number
  e: number
  done: boolean
  skipped?: boolean
}

/**
 * État de chaque étape, dans l'ordre de la séquence.
 *
 *  - Une étape du rituel pas faite à l'ouverture US passe en « Pas fait »
 *    (sans session ce jour-là : à la fin de son créneau). On peut toujours
 *    la cocher à la main ensuite.
 *  - Avant l'ouverture, une étape dont le créneau est fini sans être faite
 *    est « À rattraper » : elle n'est plus l'étape en cours.
 *  - L'étape en cours est la première étape pas faite dont le moment n'est
 *    pas passé : avant l'ouverture, la prochaine étape du rituel dont le
 *    créneau n'est pas fini ; pendant la session, la session ; après, le
 *    journal, jusqu'à ce qu'il soit fait.
 *
 * @param open heure d'ouverture US, ou null un jour sans session
 */
export function ritualStepStates(steps: readonly RitualStepInput[], now: number, open: number | null): RitualStepState[] {
  let curPlaced = false
  return steps.map(x => {
    if (x.done) return 'done'
    if (x.skipped && x.kind !== 'session') return 'skipped'
    const pre = x.kind === 'pre'
    if (pre && now >= (open ?? x.e)) return 'missed'
    if (pre && x.e <= now) return 'late'
    if (!curPlaced) {
      curPlaced = true
      return 'current'
    }
    return 'pending'
  })
}

// ─── Séquence du jour pour toute la page (frise, carte Rituel, carte Maintenant) ───

/** Jour de bourse ; férié NYSE en semaine (étapes à heure fixe seules) ; autre jour (rien). */
export type RitualDayKind = 'trading' | 'holiday' | 'off'

export interface StepMarkState {
  done: boolean
  skipped: boolean
}

export interface DayRitualInput {
  def: RitualDef
  dayKind: RitualDayKind
  open: number
  sessionEnd: number
  /** Minutes du journal après la fin de session, et sa durée. */
  journalAfter?: number
  journalDur?: number
  marks: Readonly<Record<string, StepMarkState | undefined>>
  now: number
}

export interface DayRitualStep {
  k: RitualStepKey
  kind: RitualStepKind
  s: number
  e: number
  state: RitualStepState
  /** Étape du rituel (absente pour la session et le journal). */
  step?: RitualStepDef
}

export const JOURNAL_AFTER = 10
export const JOURNAL_DUR = 15

/**
 * Séquence du jour et état de chaque étape, calculés UNE fois pour toute la
 * page : la frise, la carte Rituel, la carte Maintenant et le cockpit lisent
 * ce même résultat.
 */
export function dayRitualSteps(i: DayRitualInput): DayRitualStep[] {
  if (i.dayKind === 'off') return []
  const jAfter = i.journalAfter ?? JOURNAL_AFTER
  const jDur = i.journalDur ?? JOURNAL_DUR
  const spans: Omit<DayRitualStep, 'state'>[] = []
  if (i.dayKind === 'holiday') {
    for (const p of placeDay(i.def.steps, [], i.def.buffer).fixed) spans.push({ k: p.step.id, kind: 'pre', s: p.s, e: p.e, step: p.step })
  } else {
    for (const p of placedForSession(i.def.steps, i.open, i.def.buffer)) spans.push({ k: p.step.id, kind: 'pre', s: p.s, e: p.e, step: p.step })
    spans.push({ k: 'session', kind: 'session', s: i.open, e: i.sessionEnd })
    spans.push({ k: 'journal', kind: 'journal', s: i.sessionEnd + jAfter, e: i.sessionEnd + jAfter + jDur })
  }
  const states = ritualStepStates(
    spans.map(x => ({
      ...x,
      done: x.kind === 'session' ? i.now >= i.sessionEnd : !!i.marks[x.k]?.done,
      skipped: x.kind !== 'session' && !!i.marks[x.k]?.skipped,
    })),
    i.now,
    i.dayKind === 'trading' ? i.open : null,
  )
  return spans.map((x, n) => ({ ...x, state: states[n] }))
}

/** Accès par clé : état d'une étape, ou undefined si elle n'existe pas ce jour-là. */
export function stateByKey(steps: readonly DayRitualStep[]): Partial<Record<RitualStepKey, RitualStepState>> {
  const out: Partial<Record<RitualStepKey, RitualStepState>> = {}
  for (const x of steps) out[x.k] = x.state
  return out
}

/**
 * Pilier Rituel du score : étapes faites sur étapes pas passées, journal
 * compris. Férié NYSE en semaine : les étapes à heure fixe seules.
 */
export function ritualCounts(def: RitualDef, dayKind: RitualDayKind, marks: Readonly<Record<string, StepMarkState | undefined>>): { done: number; total: number } {
  const keys = dayKind === 'holiday'
    ? def.steps.filter(x => x.fixed).map(x => x.id)
    : [...def.steps.map(x => x.id), 'journal']
  const counted = keys.filter(k => !marks[k]?.skipped)
  return { done: counted.filter(k => marks[k]?.done).length, total: counted.length }
}

// ─── Textes partagés ──────────────────────────────────────────────────

export const BREATH_LABEL: Record<BreathKind, string> = { carre: 'respiration carrée', coherence: 'cohérence cardiaque' }

/** « ton dashboard trading », « calendar.google.com », « la page /admin/… ». */
export function pageLabel(url: string | undefined): string {
  const v = String(url ?? '').trim()
  if (!v) return 'la page choisie'
  if (/^https:\/\//i.test(v)) return v.replace(/^https:\/\//i, '').replace(/^www\./i, '').split(/[/?#]/)[0]
  if (v === DEFAULT_ROUTINE_URL || /^\/dashboard(?:[/?#]|$)/.test(v)) return 'ton dashboard trading'
  return `la page ${v}`
}

/** Action d'une étape, en quelques mots (en-tête de l'éditeur). */
export function actSummary(x: RitualStepDef): string {
  return x.act === 'focus' ? 'mode focus' : x.act === 'page' ? `ouvre ${pageLabel(x.url)}` : `à cocher${x.wh ? ' · WHOOP' : ''}`
}
