/**
 * Lecture et écriture des données de la page Productivité dans Supabase.
 * Navigateur seulement (client Supabase de la session admin, RLS).
 * Chaque écriture rejette en cas d'échec : la page annule alors sa mise à
 * jour optimiste.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import {
  DEFAULT_SETTINGS, shiftDay,
  type DayKey, type DayRow, type PostRow, type ProdData, type RitualMarkRow, type RitualRow, type RitualVersionRow, type SettingsRow, type SlotRow, type TaskRow,
} from './store'
import { BUFFER_OPTIONS, DEFAULT_BUFFER, cleanStep, parseSteps, ritualProblem, type RitualStepDef } from './ritual'

const TASK_COLS = 'id, title, category, priority, top3, planned_date, planned_min, duration_min, done, done_at, abandoned_at'
const RITUAL_COLS = 'day, step, done, done_at, skipped, source'
const MARK_COLS = 'day, step_id, done, done_at, skipped, source'
const VERSION_COLS = 'valid_from, steps, buffer_min'
const POST_COLS = 'day, channel, state, at_min'
const SLOT_COLS = 'day, slot, done, done_at, channels_zeroed'
const DAY_COLS = 'day, closed_at, score, pillar_rituals, pillar_tasks, pillar_diffusion, pillar_messages, energy, victory, moved_count, abandoned_count'
const SETTINGS_COLS = 'home_tz, stress_threshold, sport_min, med_min, routine_min, breath, month_goal, month_goal_unit'

/** Jours relus : la semaine en cours, la série, et une marge pour l'écart de fuseau. */
export const HISTORY_DAYS = 40

function must<T>(r: { data: T | null; error: { message: string } | null }, what: string): T {
  if (r.error) throw new Error(`${what} : ${r.error.message}`)
  return r.data as T
}

const num = (x: unknown): number | null => (x == null ? null : Number(x))

/**
 * Relit tout ce dont la page a besoin. `aroundDay` est le jour approximatif
 * (fuseau par défaut) : la fenêtre de lecture a une marge de plusieurs jours.
 */
export async function loadProductivity(sb: SupabaseClient, aroundDay: DayKey): Promise<{ data: ProdData; userId: string }> {
  const since = shiftDay(aroundDay, -HISTORY_DAYS)
  const [user, settings, tasks, rituals, marks, versions, posts, slots, days] = await Promise.all([
    sb.auth.getUser(),
    sb.from('productivity_settings').select(SETTINGS_COLS).maybeSingle(),
    sb.from('admin_tasks').select(TASK_COLS)
      .not('planned_date', 'is', null)
      // Les tâches pas faites (reportées, quel que soit leur jour), et tout ce qui est récent.
      .or(`and(done.eq.false,abandoned_at.is.null),planned_date.gte.${since},done_at.gte.${since}`)
      .limit(2000),
    sb.from('productivity_rituals').select(RITUAL_COLS).gte('day', since),
    sb.from('productivity_ritual_marks').select(MARK_COLS).gte('day', since),
    // Toutes les versions (peu de lignes) : celle d'avant la fenêtre vaut encore.
    sb.from('productivity_ritual_versions').select(VERSION_COLS).order('valid_from', { ascending: true }).limit(1000),
    sb.from('productivity_posts').select(POST_COLS).gte('day', since),
    sb.from('productivity_inbox_slots').select(SLOT_COLS).gte('day', since),
    sb.from('productivity_days').select(DAY_COLS).gte('day', since),
  ])
  const userId = user.data.user?.id
  if (!userId) throw new Error('session absente')
  const st = must(settings, 'réglages') as Partial<SettingsRow> | null
  return {
    userId,
    data: {
      settings: { ...DEFAULT_SETTINGS, ...(st ?? {}), month_goal: num(st?.month_goal) },
      tasks: (must(tasks, 'tâches') as TaskRow[]).map(t => ({ ...t, priority: Number(t.priority ?? 0), top3: !!t.top3, done: !!t.done })),
      rituals: must(rituals, 'rituel') as RitualRow[],
      marks: must(marks, 'rituel du jour') as RitualMarkRow[],
      versions: (must(versions, 'définition du rituel') as { valid_from: DayKey; steps: unknown; buffer_min: unknown }[]).map(v => ({
        valid_from: v.valid_from,
        steps: parseSteps(v.steps),
        buffer_min: BUFFER_OPTIONS.includes(Number(v.buffer_min)) ? Number(v.buffer_min) : DEFAULT_BUFFER,
      })),
      posts: must(posts, 'diffusion') as PostRow[],
      slots: (must(slots, 'messages') as SlotRow[]).map(r => ({ ...r, channels_zeroed: r.channels_zeroed ?? [] })),
      days: (must(days, 'clôtures') as DayRow[]).map(d => ({
        ...d,
        pillar_rituals: num(d.pillar_rituals), pillar_tasks: num(d.pillar_tasks),
        pillar_diffusion: num(d.pillar_diffusion), pillar_messages: num(d.pillar_messages),
      })),
    },
  }
}

// ─── Écritures (upsert : une ligne par jour et par élément) ───────────

async function upsert(sb: SupabaseClient, table: string, row: object, onConflict: string) {
  const r = await sb.from(table).upsert(row, { onConflict }).select(onConflict.split(',')[0])
  if (r.error) throw new Error(`${table} : ${r.error.message}`)
  if (!r.data?.length) throw new Error(`${table} : écriture refusée`)
}

export const saveMark = (sb: SupabaseClient, userId: string, r: RitualMarkRow) =>
  upsert(sb, 'productivity_ritual_marks', { user_id: userId, ...r }, 'user_id,day,step_id')

/**
 * Enregistre le rituel à partir du jour `r.valid_from` (une version par jour
 * de départ : les jours passés gardent la leur). Vérifié ici, puis par la
 * base (productivity_ritual_steps_ok) : 5 étapes max, longueurs, adresses.
 */
export async function saveRitualVersion(sb: SupabaseClient, userId: string, r: RitualVersionRow) {
  const steps: RitualStepDef[] | null = r.steps ? r.steps.map(cleanStep) : null
  const problem = steps ? ritualProblem({ steps, buffer: r.buffer_min }) : BUFFER_OPTIONS.includes(r.buffer_min) ? null : 'Marge invalide.'
  if (problem) throw new Error(`rituel : ${problem}`)
  await upsert(sb, 'productivity_ritual_versions', { user_id: userId, valid_from: r.valid_from, steps, buffer_min: r.buffer_min }, 'user_id,valid_from')
}

export const savePost = (sb: SupabaseClient, userId: string, r: PostRow) =>
  upsert(sb, 'productivity_posts', { user_id: userId, ...r }, 'user_id,day,channel')

export const saveSlot = (sb: SupabaseClient, userId: string, r: SlotRow) =>
  upsert(sb, 'productivity_inbox_slots', { user_id: userId, ...r }, 'user_id,day,slot')

export const saveDay = (sb: SupabaseClient, userId: string, r: DayRow) =>
  upsert(sb, 'productivity_days', { user_id: userId, ...r }, 'user_id,day')

export const saveSettings = (sb: SupabaseClient, userId: string, r: SettingsRow) =>
  upsert(sb, 'productivity_settings', { user_id: userId, ...r }, 'user_id')

// ─── Tâches (admin_tasks, partagée avec le kanban) ────────────────────

export interface NewTask {
  title: string
  category: TaskRow['category']
  priority: number
  top3: boolean
  planned_date: DayKey
  planned_min: number | null
  duration_min: number
}

/** Crée la tâche ; elle apparaît aussi dans le kanban (« À faire »). */
export async function insertTask(sb: SupabaseClient, t: NewTask): Promise<TaskRow> {
  const r = await sb.from('admin_tasks')
    .insert({ ...t, done: false, status: 'todo' })
    .select(TASK_COLS).single()
  const row = must(r, 'tâche') as TaskRow
  return { ...row, priority: Number(row.priority ?? 0), top3: !!row.top3, done: !!row.done }
}

export type TaskPatch = Partial<Pick<TaskRow, 'planned_date' | 'planned_min' | 'duration_min' | 'done' | 'done_at' | 'abandoned_at'>> & {
  status?: 'todo' | 'in_progress' | 'done'
}

/** Coche ou décoche : écrit `done` ET `status`, pour que le kanban reste d'accord. */
export const doneTaskPatch = (done: boolean, at: Date): TaskPatch =>
  ({ done, status: done ? 'done' : 'todo', done_at: done ? at.toISOString() : null })

export async function updateTasks(sb: SupabaseClient, ids: readonly string[], patch: TaskPatch) {
  if (!ids.length) return
  const r = await sb.from('admin_tasks').update(patch).in('id', ids as string[]).select('id')
  if (r.error) throw new Error(`tâches : ${r.error.message}`)
  if ((r.data?.length ?? 0) !== ids.length) throw new Error('tâches : écriture refusée')
}
