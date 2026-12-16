/**
 * Données enregistrées de la page Productivité (tables Supabase, migration
 * 20261215000001_productivity.sql) et règles pures qui les lisent.
 *
 * Le « jour » est TOUJOURS la date dans le fuseau de référence de l'admin
 * (productivity_settings.home_tz, America/Guadeloupe par défaut), calculée
 * dans le navigateur. Jamais une date UTC.
 */

import { zonedParts, addDays, dayKey, isTradingDay, isWeekday, weekdayOf, HOME_TZ, type CalendarDay } from './time'
import { usHoliday } from './us-market-calendar'
import { dayScore, type DiffusionState } from './score'
import type { TaskCategory } from './quick-add'
import type { RitualKey, RitualDef, RitualDayKind, RitualStepDef } from './ritual'
import { DEFAULT_DURATIONS, DEFAULT_BUFFER, defaultRitual, ritualCounts } from './ritual'
import { DEFAULT_THRESHOLD } from './body'
import type { BreathKind } from './breath'

/** 'YYYY-MM-DD' : se compare comme une chaîne. */
export type DayKey = string

export type PostChannel = 'ig' | 'x' | 'dc'
export type InboxChannel = 'wa' | 'sms' | 'ig' | 'x' | 'dc'
export const INBOX_CHANNELS: readonly InboxChannel[] = ['wa', 'sms', 'ig', 'x', 'dc']
export const POST_CHANNELS: readonly PostChannel[] = ['ig', 'x', 'dc']
/** État d'un canal sans ligne enregistrée (1re étape de son cycle). */
export const DEFAULT_POST_STATE: Record<PostChannel, DiffusionState> = { ig: 'todo', x: 'todo', dc: 'later' }
export const SLOTS_PER_DAY = 2

// ─── Lignes des tables ────────────────────────────────────────────────

/** admin_tasks, colonnes lues par la page (seulement les tâches avec un jour prévu). */
export interface TaskRow {
  id: string
  title: string
  category: TaskCategory | null
  priority: number
  top3: boolean
  planned_date: DayKey | null
  planned_min: number | null
  duration_min: number | null
  done: boolean
  done_at: string | null
  abandoned_at: string | null
}

export interface RitualRow {
  day: DayKey
  step: RitualKey
  done: boolean
  done_at: string | null
  skipped: boolean
  /** « manuel » (ou absent, anciennes lignes) : choix à la main ; « whoop » : coché par une activité WHOOP. */
  source?: 'manuel' | 'whoop' | null
}

/**
 * État du jour d'une étape du rituel (productivity_ritual_marks), pour
 * toutes les étapes, même nouvelles. Les lignes de productivity_rituals
 * (avant le rituel modifiable) restent lues : pour un même jour et une même
 * étape, la ligne d'ici gagne.
 */
export interface RitualMarkRow {
  day: DayKey
  step_id: string
  done: boolean
  done_at: string | null
  skipped: boolean
  source?: 'manuel' | 'whoop' | null
}

/**
 * Version du rituel (productivity_ritual_versions) : le rituel d'un jour J
 * est la dernière version dont valid_from <= J. steps null = rituel par défaut.
 */
export interface RitualVersionRow {
  valid_from: DayKey
  steps: RitualStepDef[] | null
  buffer_min: number
}

export interface PostRow {
  day: DayKey
  channel: PostChannel
  state: DiffusionState
  at_min: number | null
}

export interface SlotRow {
  day: DayKey
  slot: number
  done: boolean
  done_at: string | null
  channels_zeroed: string[]
}

export interface DayRow {
  day: DayKey
  closed_at: string | null
  score: number | null
  pillar_rituals: number | null
  pillar_tasks: number | null
  pillar_diffusion: number | null
  pillar_messages: number | null
  energy: number | null
  victory: string | null
  moved_count: number | null
  abandoned_count: number | null
}

export interface SettingsRow {
  home_tz: string
  stress_threshold: number
  sport_min: number
  med_min: number
  routine_min: number
  breath: BreathKind
  month_goal: number | null
  month_goal_unit: string
}

export const DEFAULT_SETTINGS: SettingsRow = {
  home_tz: HOME_TZ,
  stress_threshold: DEFAULT_THRESHOLD,
  sport_min: DEFAULT_DURATIONS.sport,
  med_min: DEFAULT_DURATIONS.med,
  routine_min: DEFAULT_DURATIONS.routine,
  breath: 'carre',
  month_goal: null,
  month_goal_unit: '€',
}

export interface ProdData {
  settings: SettingsRow
  tasks: TaskRow[]
  /** Lignes d'avant le rituel modifiable (historique). */
  rituals: RitualRow[]
  marks: RitualMarkRow[]
  versions: RitualVersionRow[]
  posts: PostRow[]
  slots: SlotRow[]
  days: DayRow[]
}

// ─── Jour dans le fuseau de référence ─────────────────────────────────

/** Jour (dans `tz`) d'un instant. */
export function dayKeyAt(instant: Date, tz: string): DayKey {
  return dayKey(zonedParts(instant, tz))
}

export function parseDayKey(k: DayKey): CalendarDay {
  const [y, m, d] = k.split('-').map(Number)
  return { y, m, d }
}

/** Nombre de jours de `from` à `to` (positif si `to` est après). */
export function dayDiff(from: DayKey, to: DayKey): number {
  const a = parseDayKey(from)
  const b = parseDayKey(to)
  return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86400000)
}

export function shiftDay(k: DayKey, n: number): DayKey {
  return dayKey(addDays(parseDayKey(k), n))
}

/** Lundi de la semaine du jour. */
export function mondayOf(k: DayKey): DayKey {
  return shiftDay(k, -((weekdayOf(parseDayKey(k)) + 6) % 7))
}

// ─── Tâches d'un jour (reportées comprises) ───────────────────────────

export interface DayTask {
  row: TaskRow
  /** Faite ce jour-là ou avant. */
  done: boolean
  /** Prévue un jour passé et pas faite : revient ce jour-là, « reportée ». */
  carried: boolean
}

const atDay = (iso: string | null, tz: string): DayKey | null => (iso ? dayKeyAt(new Date(iso), tz) : null)

/** Jour où la tâche a été faite. Faite sans heure (kanban) : son jour prévu. */
function doneDay(t: TaskRow, tz: string): DayKey | null {
  if (!t.done) return null
  return atDay(t.done_at, tz) ?? t.planned_date
}

/**
 * Tâches du jour `day` :
 *  - prévues ce jour-là (faites ou non) ;
 *  - prévues un jour passé, pas faites avant ce jour : « reportées ».
 *    Faites ce jour-là, elles restent dans la liste, cochées.
 * Une tâche mise de côté à la clôture (abandoned_at) quitte la page.
 * Pour un jour passé, elle compte encore les jours avant sa mise de côté.
 * Les tâches sans jour prévu (kanban seul) n'apparaissent jamais.
 */
export function tasksOfDay(rows: readonly TaskRow[], day: DayKey, tz: string, today: DayKey): DayTask[] {
  const out: DayTask[] = []
  for (const t of rows) {
    if (!t.planned_date || t.planned_date > day) continue
    const ab = atDay(t.abandoned_at, tz)
    if (ab && (day === today || ab < day)) continue
    const dd = doneDay(t, tz)
    if (t.planned_date === day) {
      out.push({ row: t, done: dd != null && dd <= day, carried: false })
    } else {
      if (dd != null && dd < day) continue
      out.push({ row: t, done: dd === day, carried: true })
    }
  }
  return out
}

/** Tâches prévues après `today`, pas mises de côté. */
export function upcomingTasks(rows: readonly TaskRow[], today: DayKey): TaskRow[] {
  return rows
    .filter(t => t.planned_date && t.planned_date > today && !t.abandoned_at)
    .sort((a, b) => (a.planned_date! < b.planned_date! ? -1 : a.planned_date! > b.planned_date! ? 1 : (a.planned_min ?? 9999) - (b.planned_min ?? 9999)))
}

// ─── Rituel, diffusion, messages d'un jour ────────────────────────────

/**
 * Ancienne règle (jours d'avant le rituel modifiable) : étapes qui comptent
 * ce jour-là (férié NYSE en semaine : le sport seul).
 */
export function ritualKeysFor(day: DayKey): RitualKey[] {
  const cd = parseDayKey(day)
  if (!isTradingDay(cd) && isWeekday(cd) && usHoliday(cd)) return ['sport']
  return ['sport', 'med', 'routine', 'journal']
}

/** Jour de bourse, férié NYSE en semaine, ou autre jour. */
export function ritualDayKind(day: DayKey): RitualDayKind {
  const cd = parseDayKey(day)
  if (isTradingDay(cd)) return 'trading'
  return isWeekday(cd) && usHoliday(cd) ? 'holiday' : 'off'
}

/** Version du rituel qui vaut pour ce jour-là (la dernière commencée avant ou ce jour-là). */
export function versionFor(versions: readonly RitualVersionRow[], day: DayKey): RitualVersionRow | undefined {
  let best: RitualVersionRow | undefined
  for (const v of versions) if (v.valid_from <= day && (!best || v.valid_from > best.valid_from)) best = v
  return best
}

/** Rituel d'un jour : sa version, sinon le rituel par défaut (durées réglées). */
export function ritualDefFor(versions: readonly RitualVersionRow[], day: DayKey, settings: Pick<SettingsRow, 'sport_min' | 'med_min' | 'routine_min' | 'breath'>): RitualDef {
  const v = versionFor(versions, day)
  const base = defaultRitual({ sport: settings.sport_min, med: settings.med_min, routine: settings.routine_min }, settings.breath)
  return { steps: v?.steps ?? base.steps, buffer: v?.buffer_min ?? DEFAULT_BUFFER }
}

export interface StepMark {
  done: boolean
  done_at: string | null
  skipped: boolean
  source?: 'manuel' | 'whoop' | null
}

/** État du jour de chaque étape : anciennes lignes, puis nouvelles (qui gagnent). */
export function marksOf(data: Pick<ProdData, 'rituals'> & Partial<Pick<ProdData, 'marks'>>, day: DayKey): Record<string, StepMark> {
  const out: Record<string, StepMark> = {}
  for (const r of data.rituals) if (r.day === day) out[r.step] = { done: r.done, done_at: r.done_at, skipped: r.skipped, source: r.source }
  for (const r of data.marks ?? []) if (r.day === day) out[r.step_id] = { done: r.done, done_at: r.done_at, skipped: r.skipped, source: r.source }
  return out
}

/**
 * Le jour suit-il la règle du rituel modifiable ? Oui s'il a une ligne
 * d'état nouvelle ou une version de rituel ; sinon (jours d'avant), il
 * garde l'ancienne règle : son score ne change pas.
 */
export function usesRitualV2(data: Partial<Pick<ProdData, 'marks' | 'versions'>>, day: DayKey): boolean {
  return (data.marks ?? []).some(r => r.day === day) || !!versionFor(data.versions ?? [], day)
}

export function postStates(rows: readonly PostRow[], day: DayKey): Record<PostChannel, DiffusionState> {
  const out = { ...DEFAULT_POST_STATE }
  for (const r of rows) if (r.day === day) out[r.channel] = r.state
  return out
}

/** Créneaux faits (à la suite depuis le 1er) et canaux à zéro dans le créneau en cours. */
export function slotState(rows: readonly SlotRow[], day: DayKey): { slot: number; zeroed: InboxChannel[] } {
  const mine = rows.filter(r => r.day === day)
  let slot = 0
  while (slot < SLOTS_PER_DAY && mine.some(r => r.slot === slot && r.done)) slot++
  const cur = mine.find(r => r.slot === slot)
  const zeroed = slot < SLOTS_PER_DAY && cur
    ? INBOX_CHANNELS.filter(k => cur.channels_zeroed.includes(k))
    : []
  return { slot, zeroed }
}

// ─── Score recalculé depuis les données enregistrées ──────────────────

/**
 * Pilier Rituel d'un jour (faites / comptées). Une seule règle pour le score
 * en direct et les jours passés recalculés :
 *  - rituel modifiable (le jour a une ligne d'état nouvelle ou une version) :
 *    étapes faites sur étapes pas passées, journal compris ;
 *  - sinon (jours d'avant) : l'ancienne règle, pour que leur score ne bouge pas.
 */
export function dayRitualCounts(
  data: Pick<ProdData, 'rituals'> & Partial<Pick<ProdData, 'marks' | 'versions' | 'settings'>>,
  day: DayKey,
): { done: number; total: number } {
  if (usesRitualV2(data, day)) {
    return ritualCounts(ritualDefFor(data.versions ?? [], day, data.settings ?? DEFAULT_SETTINGS), ritualDayKind(day), marksOf(data, day))
  }
  const keys = ritualKeysFor(day)
  const rits = data.rituals.filter(r => r.day === day)
  return { done: keys.filter(k => rits.some(r => r.step === k && r.done)).length, total: keys.length }
}

/**
 * Score d'un jour, recalculé depuis les lignes enregistrées (même formule
 * que le score en direct). null si rien n'a été enregistré ce jour-là.
 */
export function storedDayScore(
  data: Pick<ProdData, 'tasks' | 'rituals' | 'posts' | 'slots'> & Partial<Pick<ProdData, 'marks' | 'versions' | 'settings'>>,
  day: DayKey, tz: string, today: DayKey,
) {
  const tasks = tasksOfDay(data.tasks, day, tz, today)
  const rits = data.rituals.filter(r => r.day === day)
  const marks = (data.marks ?? []).filter(r => r.day === day)
  const posts = data.posts.filter(r => r.day === day)
  const slots = data.slots.filter(r => r.day === day)
  if (!tasks.length && !rits.length && !marks.length && !posts.length && !slots.length) return null
  const rit = dayRitualCounts(data, day)
  const ps = postStates(posts, day)
  const ss = slotState(slots, day)
  return dayScore({
    ritualsDone: rit.done,
    ritualsTotal: rit.total,
    tasks: tasks.map(t => ({ top: t.row.top3, done: t.done })),
    diffusion: POST_CHANNELS.map(k => ps[k]),
    slotsDone: ss.slot,
    channelsZeroed: ss.zeroed.length,
  })
}

export const isClosed = (d: DayRow | undefined): d is DayRow & { closed_at: string; score: number } =>
  !!d && !!d.closed_at && d.score != null

export interface WeekBar {
  day: DayKey
  value: number | null
  /** Score figé à la clôture (sinon recalculé, affiché plus clair). */
  frozen: boolean
}

/** Barres des jours passés de la semaine (lundi → hier). */
export function pastWeekBars(data: ProdData, today: DayKey, tz: string): WeekBar[] {
  const out: WeekBar[] = []
  for (let d = mondayOf(today); d < today; d = shiftDay(d, 1)) {
    const row = data.days.find(x => x.day === d)
    if (isClosed(row)) out.push({ day: d, value: row.score, frozen: true })
    else out.push({ day: d, value: storedDayScore(data, d, tz, today)?.score ?? null, frozen: false })
  }
  return out
}

/** Scores des jours avant aujourd'hui, du plus récent au plus ancien, pour la série. */
export function pastScoresNewestFirst(data: ProdData, today: DayKey, tz: string, back = 30): (number | null)[] {
  const week = pastWeekBars(data, today, tz)
  const out: (number | null)[] = []
  for (let i = 1; i <= back; i++) {
    const d = shiftDay(today, -i)
    const inWeek = week.find(w => w.day === d)
    if (inWeek) out.push(inWeek.value)
    else {
      const row = data.days.find(x => x.day === d)
      out.push(isClosed(row) ? row.score : null)
    }
  }
  return out
}

export function average(values: readonly (number | null)[]): number | null {
  const v = values.filter((x): x is number => x != null)
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null
}

// ─── Mises à jour locales (optimistes) ────────────────────────────────

/** Remplace la ligne de même clé, ou l'ajoute. */
export function putRow<T>(list: readonly T[], row: T, same: (a: T, b: T) => boolean): T[] {
  const i = list.findIndex(x => same(x, row))
  if (i < 0) return [...list, row]
  const out = list.slice()
  out[i] = row
  return out
}

/** Remet l'ancienne ligne (ou retire la ligne si elle n'existait pas). */
export function restoreRow<T>(list: readonly T[], key: T, old: T | undefined, same: (a: T, b: T) => boolean): T[] {
  if (old) return putRow(list, old, same)
  return list.filter(x => !same(x, key))
}

export const sameRitual = (a: RitualRow, b: RitualRow) => a.day === b.day && a.step === b.step
export const sameMark = (a: RitualMarkRow, b: RitualMarkRow) => a.day === b.day && a.step_id === b.step_id
export const sameVersion = (a: RitualVersionRow, b: RitualVersionRow) => a.valid_from === b.valid_from
export const samePost = (a: PostRow, b: PostRow) => a.day === b.day && a.channel === b.channel
export const sameSlot = (a: SlotRow, b: SlotRow) => a.day === b.day && a.slot === b.slot
export const sameDay = (a: DayRow, b: DayRow) => a.day === b.day
export const sameTask = (a: TaskRow, b: TaskRow) => a.id === b.id
