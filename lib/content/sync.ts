/**
 * Lecture et écriture de la page « Contenu RS » dans Supabase : les idées
 * du studio (content_ideas) et les comptes suivis (content_followed_accounts).
 * Navigateur seulement (client Supabase de la session admin, RLS : ses
 * propres lignes). Chaque écriture vérifie son erreur ET le nombre de
 * lignes touchées (une ligne refusée par RLS ne renvoie pas d'erreur) :
 * elle rejette en cas d'échec, la page annule alors sa mise à jour.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { BOARD_COLUMNS, NICHES, type BoardColumn, type FollowedAccount, type Funnel, type Niche, type ScriptLine, type StudioIdea } from './types'
import { SCRIPT_MAX_LINES, SCRIPT_MIN_LINES } from './content'

// ─── Conversions base ↔ types ─────────────────────────────────────────

/** Niche : un code court en base, le libellé à l'écran. */
export const NICHE_SLUG: Record<Niche, string> = {
  'Trading FR': 'trading_fr',
  'Futures US': 'futures_us',
  Mental: 'mental',
  'Vente de formation': 'vente_formation',
}
const NICHE_OF_SLUG = Object.fromEntries(Object.entries(NICHE_SLUG).map(([k, v]) => [v, k])) as Record<string, Niche>

export interface AccountRow {
  id: string
  handle: string
  niche: string
  usual_views: number | null
  added_at: string
}

export interface IdeaRow {
  id: string
  hook: string
  funnel: string
  keyword: string | null
  plan: string | null
  goal: string | null
  board_column: string
  shot_at: string | null
  posted_at: string | null
  instagram_url: string | null
  source_reel_id: string | null
  source_handle: string | null
  source_hook: string | null
  source_alpha: number | string | null
  script_versions: unknown
  version_index: number
  starter_key: string | null
  created_at: string
}

const ACCOUNT_COLS = 'id, handle, niche, usual_views, added_at'
const IDEA_COLS = 'id, hook, funnel, keyword, plan, goal, board_column, shot_at, posted_at, instagram_url, source_reel_id, source_handle, source_hook, source_alpha, script_versions, version_index, starter_key, created_at'

const FUNNELS: readonly string[] = ['TOFU', 'MOFU', 'BOFU']
const orNull = (s: string) => (s.trim() ? s.trim() : null)
const num = (x: unknown): number | null => (x == null || x === '' || !Number.isFinite(Number(x)) ? null : Number(x))

export function rowToAccount(r: AccountRow): FollowedAccount {
  return {
    id: r.id,
    handle: r.handle,
    // Une niche inconnue (ajoutée plus tard en base) ne casse pas la page.
    niche: NICHE_OF_SLUG[r.niche] ?? NICHES[0],
    usual_views: num(r.usual_views),
    added_at: r.added_at,
  }
}

export function accountToRow(a: FollowedAccount): AccountRow {
  return { id: a.id, handle: a.handle, niche: NICHE_SLUG[a.niche], usual_views: a.usual_views, added_at: a.added_at }
}

/** Versions du script relues : on garde ce qui a la bonne forme (3 à 8 phrases {ai, text}). */
export function parseScriptVersions(x: unknown): ScriptLine[][] {
  if (!Array.isArray(x)) return []
  const out: ScriptLine[][] = []
  for (const v of x) {
    if (!Array.isArray(v) || v.length < SCRIPT_MIN_LINES || v.length > SCRIPT_MAX_LINES) continue
    const lines = v.map(l => (l && typeof l === 'object' && typeof (l as ScriptLine).text === 'string'
      ? { ai: typeof (l as ScriptLine).ai === 'string' ? (l as ScriptLine).ai : null, text: (l as ScriptLine).text }
      : null))
    if (lines.every(Boolean)) out.push(lines as ScriptLine[])
  }
  return out
}

export function rowToIdea(r: IdeaRow): StudioIdea {
  const versions = parseScriptVersions(r.script_versions)
  const vi = Number(r.version_index) || 0
  const hasSource = r.source_reel_id != null || r.source_handle != null || r.source_hook != null || r.source_alpha != null
  return {
    id: r.id,
    hook: r.hook,
    funnel: (FUNNELS.includes(r.funnel) ? r.funnel : 'TOFU') as Funnel,
    keyword: r.keyword ?? '',
    plan: r.plan ?? '',
    goal: r.goal ?? '',
    column: ((BOARD_COLUMNS as readonly string[]).includes(r.board_column) ? r.board_column : 'idea') as BoardColumn,
    shot_at: r.shot_at,
    posted_at: r.posted_at,
    instagram_url: r.instagram_url,
    source: hasSource ? { reel_id: r.source_reel_id, handle: r.source_handle, hook: r.source_hook, alpha: num(r.source_alpha) } : null,
    script_versions: versions,
    version_index: vi >= 0 && vi < versions.length ? vi : 0,
    starter_key: r.starter_key,
    created_at: r.created_at,
  }
}

/** Colonnes modifiables d'une idée (tout sauf id, clé de départ et date de création). */
export function ideaFields(x: StudioIdea): Omit<IdeaRow, 'id' | 'starter_key' | 'created_at'> {
  return {
    hook: x.hook,
    funnel: x.funnel,
    keyword: orNull(x.keyword),
    plan: orNull(x.plan),
    goal: orNull(x.goal),
    board_column: x.column,
    shot_at: x.shot_at,
    posted_at: x.posted_at,
    instagram_url: x.instagram_url,
    source_reel_id: x.source?.reel_id ?? null,
    source_handle: x.source?.handle ?? null,
    source_hook: x.source?.hook ?? null,
    source_alpha: x.source?.alpha ?? null,
    script_versions: x.script_versions,
    version_index: x.script_versions.length ? x.version_index : 0,
  }
}

export function ideaToRow(x: StudioIdea): IdeaRow {
  return { id: x.id, starter_key: x.starter_key, created_at: x.created_at, ...ideaFields(x) }
}

/** Deux versions d'une idée donnent la même ligne en base (rien à écrire). */
export function sameIdeaRow(a: StudioIdea, b: StudioIdea): boolean {
  return JSON.stringify(ideaToRow(a)) === JSON.stringify(ideaToRow(b))
}

// ─── Lecture ──────────────────────────────────────────────────────────

function must<T>(r: { data: T | null; error: { message: string } | null }, what: string): T {
  if (r.error) throw new Error(`${what} : ${r.error.message}`)
  return r.data as T
}

export async function loadContent(sb: SupabaseClient): Promise<{ userId: string; ideas: StudioIdea[]; accounts: FollowedAccount[] }> {
  const [user, ideas, accounts] = await Promise.all([
    sb.auth.getUser(),
    sb.from('content_ideas').select(IDEA_COLS).order('created_at', { ascending: true }).order('id', { ascending: true }).limit(1000),
    sb.from('content_followed_accounts').select(ACCOUNT_COLS).order('added_at', { ascending: true }).order('id', { ascending: true }).limit(1000),
  ])
  const userId = user.data.user?.id
  if (!userId) throw new Error('session absente')
  return {
    userId,
    ideas: (must(ideas, 'idées') as IdeaRow[]).map(rowToIdea),
    accounts: (must(accounts, 'comptes suivis') as AccountRow[]).map(rowToAccount),
  }
}

// ─── Écritures ────────────────────────────────────────────────────────

function wrote(r: { data: unknown[] | null; error: { message: string } | null }, what: string, n = 1) {
  if (r.error) throw new Error(`${what} : ${r.error.message}`)
  if ((r.data?.length ?? 0) !== n) throw new Error(`${what} : écriture refusée`)
}

/** Crée l'idée (ou la recrée après « Annuler » : même id, même date de création). */
export async function insertIdea(sb: SupabaseClient, userId: string, x: StudioIdea) {
  wrote(await sb.from('content_ideas').insert({ user_id: userId, ...ideaToRow(x) }).select('id'), 'idée')
}

/** Enregistre tout ce qui se modifie dans l'idée (colonne, dates, script, version…). */
export async function updateIdea(sb: SupabaseClient, x: StudioIdea) {
  wrote(await sb.from('content_ideas').update(ideaFields(x)).eq('id', x.id).select('id'), 'idée')
}

export async function deleteIdea(sb: SupabaseClient, id: string) {
  wrote(await sb.from('content_ideas').delete().eq('id', id).select('id'), 'suppression de l’idée')
}

/**
 * Idées de départ : une ligne par clé, et une clé déjà présente en base est
 * ignorée (ON CONFLICT DO NOTHING) : jamais de doublon, même depuis deux
 * onglets. Renvoie les ids réellement créés.
 */
export async function insertStarterIdeas(sb: SupabaseClient, userId: string, list: readonly StudioIdea[]): Promise<string[]> {
  if (!list.length) return []
  const r = await sb.from('content_ideas')
    .upsert(list.map(x => ({ user_id: userId, ...ideaToRow(x) })), { onConflict: 'user_id,starter_key', ignoreDuplicates: true })
    .select('id')
  if (r.error) throw new Error(`idées de départ : ${r.error.message}`)
  return (r.data ?? []).map(x => (x as { id: string }).id)
}

/** Suit le compte (ou le suit à nouveau après « Annuler » : même id, même date d'ajout). */
export async function insertAccount(sb: SupabaseClient, userId: string, a: FollowedAccount) {
  wrote(await sb.from('content_followed_accounts').insert({ user_id: userId, ...accountToRow(a) }).select('id'), 'compte suivi')
}

export async function deleteAccount(sb: SupabaseClient, id: string) {
  wrote(await sb.from('content_followed_accounts').delete().eq('id', id).select('id'), 'compte suivi')
}
