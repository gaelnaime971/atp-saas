/**
 * Règles de la page « Contenu RS » (maquette-contenu-rs.html) : formats,
 * timing du script, mots à risque, vérifications « Avant de tourner »,
 * objectif de la semaine et déplacements dans le tableau du studio.
 * Fonctions pures, testées dans content.test.ts.
 */

import { dayKeyAt, dayDiff, mondayOf, shiftDay, parseDayKey, type DayKey } from '@/lib/productivity/store'
import {
  BOARD_COLUMNS, type BoardColumn, type FollowedAccount, type Funnel, type MyReel, type Niche,
  type StudioIdea, type WatchReel,
} from './types'

// ─── Formats ──────────────────────────────────────────────────────────

const dec1 = (n: number) => n.toFixed(1).replace('.', ',').replace(/,0$/, '')

/** 9 800 → « 9,8 k », 74 000 → « 74 k », 1 200 000 → « 1,2 M ». */
export function formatViews(views: number): string {
  if (views >= 1e6) return `${dec1(views / 1e6)} M`
  if (views >= 1e4) return `${Math.round(views / 1000)} k`
  if (views >= 1000) return `${dec1(views / 1000)} k`
  return String(Math.round(views))
}

/** Vues ÷ vues habituelles. */
export function alphaOf(views: number, usual: number | null): number | null {
  return usual && usual > 0 ? views / usual : null
}

/** 8,2 → « ×8,2 ». */
export function formatAlpha(alpha: number): string {
  return `×${alpha.toFixed(1).replace('.', ',')}`
}

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']

/** « 12 déc. » */
export function shortDate(k: DayKey): string {
  const d = parseDayKey(k)
  return `${d.d} ${MONTHS[d.m - 1]}`
}

/** « il y a 3 j », « hier », « aujourd’hui ». */
export function agoLabel(postedAt: string, now: Date, tz: string): string {
  const n = dayDiff(dayKeyAt(new Date(postedAt), tz), dayKeyAt(now, tz))
  if (n <= 0) return 'aujourd’hui'
  if (n === 1) return 'hier'
  return `il y a ${n} j`
}

/** 24 → « 0:24 ». */
export function formatDuration(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`
}

// ─── Script : timing ──────────────────────────────────────────────────

/** Débit de lecture face caméra. */
export const WORDS_PER_SEC = 2.6
/** Respiration entre deux phrases. */
export const PAUSE_SEC = 0.4
/** Une phrase reste au moins ce temps à l'écran. */
export const MIN_LINE_SEC = 1.5

/** Mots d'une phrase (la ponctuation seule ne compte pas). */
export function countWords(s: string): number {
  return String(s || '').split(/\s+/).filter(w => /[0-9A-Za-zÀ-ÿ]/.test(w)).length
}

/** Temps pour dire une phrase, en secondes : 2,6 mots/s + 0,4 s. */
export function lineDuration(s: string): number {
  return Math.max(MIN_LINE_SEC, countWords(s) / WORDS_PER_SEC + PAUSE_SEC)
}

export interface ScriptTiming {
  /** Durée de chaque phrase, en secondes. */
  durations: number[]
  /** « 0–3 s », « 3–8 s »… (bornes arrondies). */
  labels: string[]
  /** Durée totale arrondie, en secondes. */
  total: number
}

export function scriptTiming(lines: readonly string[]): ScriptTiming {
  const durations = lines.map(lineDuration)
  let acc = 0
  const labels = durations.map(d => {
    const a = Math.round(acc)
    acc += d
    return `${a}–${Math.round(acc)} s`
  })
  return { durations, labels, total: Math.round(acc) }
}

/** Le script affiché : la version choisie, avec mes modifications. */
export function currentScript(idea: Pick<StudioIdea, 'script_versions' | 'version_index' | 'edits'>): string[] {
  const n = idea.script_versions.length
  if (!n) return []
  const v = ((idea.version_index % n) + n) % n
  const ov = idea.edits[v] ?? {}
  return idea.script_versions[v].map((s, i) => (ov[i] !== undefined ? ov[i] : s))
}

/** La phrase i a été modifiée (différente du texte de l'IA). */
export function lineChanged(idea: Pick<StudioIdea, 'script_versions' | 'version_index' | 'edits'>, i: number): boolean {
  const n = idea.script_versions.length
  if (!n) return false
  const v = ((idea.version_index % n) + n) % n
  const ov = idea.edits[v]?.[i]
  return ov !== undefined && ov !== idea.script_versions[v][i]
}

// ─── Mots à risque (promesses de gains) ───────────────────────────────

/**
 * Mots et tournures qui promettent un gain : gagner, gains, rentable,
 * riche, millionnaire, argent, revenus, salaire, garanti, liberté
 * financière, montants (500 €, 2 k€, $300, +2R, +30 %).
 * Liste de la maquette. Le début de mot est vérifié : « regagner » ne
 * déclenche pas, « je divise mon risque par deux » non plus.
 */
const L = 'a-zà-ÿ'
const RISK_SRC = `(?<![${L}0-9])(?:gagn[${L}]*|gains?(?![${L}])|rentab[${L}]*|riches?(?![${L}])|richesse|millionnaire[${L}]*|argent(?![${L}])|revenus?(?![${L}])|salaires?(?![${L}])|garanti[${L}]*|libert[ée] financi[èe]re|\\d[\\d\\s.,]*(?:k€|€|\\$|euros?)(?![${L}])|[€$]\\s?\\d[\\d.,]*|\\+\\s?\\d[\\d.,]*\\s?[R%k]?)`
const RISK_SPLIT = new RegExp(`(${RISK_SRC})`, 'i')
const RISK_ONE = new RegExp(`^${RISK_SRC}$`, 'i')

export interface TextPart {
  text: string
  risky: boolean
}

/** Découpe une phrase : les mots à risque sont isolés pour être soulignés. */
export function riskParts(s: string): TextPart[] {
  return String(s).split(RISK_SPLIT)
    .filter(t => t !== undefined && t !== '')
    .map(t => ({ text: t, risky: RISK_ONE.test(t) }))
}

/** Mots à risque trouvés dans le script, dans l'ordre. */
export function riskyWords(lines: readonly string[]): string[] {
  return lines.flatMap(s => riskParts(s).filter(p => p.risky).map(p => p.text.trim()))
}

// ─── « Avant de tourner » : 4 vérifications ───────────────────────────

export const HOOK_MAX_WORDS = 10
export const DURATION_MIN = 12
export const DURATION_MAX = 35

export type CheckKey = 'gains' | 'hook' | 'keyword' | 'duration'

export interface ScriptCheck {
  key: CheckKey
  ok: boolean
  label: string
  /** Conseil quand la vérification ne passe pas. */
  hint: string
  /** Valeur à droite (« 7 mots », « ≈ 24 s »…). */
  value: string
}

export function scriptChecks(lines: readonly string[], keyword: string): ScriptCheck[] {
  const risky = riskyWords(lines)
  const hookWords = countWords(lines[0] ?? '')
  const call = lines[lines.length - 1] ?? ''
  const kw = keyword.trim().toUpperCase()
  const kwOk = !kw || call.toUpperCase().includes(kw)
  const total = scriptTiming(lines).total
  const durOk = total >= DURATION_MIN && total <= DURATION_MAX
  const gainsOk = risky.length === 0
  return [
    {
      key: 'gains', ok: gainsOk,
      label: gainsOk ? 'Aucune promesse de gains' : 'Promesse de gains repérée',
      hint: gainsOk ? '' : `Retire « ${risky[0]} » : montre ta méthode, pas un résultat.`,
      value: gainsOk ? '' : `${risky.length} ${risky.length > 1 ? 'mots' : 'mot'}`,
    },
    {
      key: 'hook', ok: hookWords <= HOOK_MAX_WORDS,
      label: hookWords <= HOOK_MAX_WORDS ? 'Hook court' : 'Hook trop long',
      hint: hookWords <= HOOK_MAX_WORDS ? '' : `Vise ${HOOK_MAX_WORDS} mots au plus : il doit tenir en 3 secondes.`,
      value: `${hookWords} mots`,
    },
    {
      key: 'keyword', ok: kwOk,
      label: !kw ? 'Pas de mot-clé prévu' : kwOk ? 'Mot-clé dans l’appel' : 'Mot-clé absent de l’appel',
      hint: kwOk ? '' : `Ajoute « Commente ${kw} » à la dernière phrase.`,
      value: kw || '—',
    },
    {
      key: 'duration', ok: durOk,
      label: durOk ? `Durée dans la zone ${DURATION_MIN}–${DURATION_MAX} s` : total > DURATION_MAX ? 'Trop long' : 'Très court',
      hint: durOk ? '' : total > DURATION_MAX
        ? `Au-delà de ${DURATION_MAX} s, la plupart décrochent : coupe une phrase.`
        : `Sous ${DURATION_MIN} s, ajoute un exemple concret.`,
      value: `≈ ${total} s`,
    },
  ]
}

// ─── Tableau du studio ────────────────────────────────────────────────

export const COLUMN_LABEL: Record<BoardColumn, string> = {
  idea: 'Idées', script: 'Script prêt', shot: 'Tourné', posted: 'Posté',
}

export const columnIndex = (c: BoardColumn) => BOARD_COLUMNS.indexOf(c)

/** Colonne voisine (−1 à gauche, +1 à droite), null au bord. */
export function neighborColumn(c: BoardColumn, dir: -1 | 1): BoardColumn | null {
  return BOARD_COLUMNS[columnIndex(c) + dir] ?? null
}

/**
 * Déplace une idée dans une colonne. Entrer dans « Posté » note l'instant
 * (il compte pour l'objectif de cette semaine) ; en sortir l'efface.
 * Même colonne ou idée inconnue : rien ne change (même tableau).
 */
export function moveIdea(ideas: readonly StudioIdea[], id: string, to: BoardColumn, now: Date): StudioIdea[] {
  const cur = ideas.find(x => x.id === id)
  if (!cur || cur.column === to) return ideas as StudioIdea[]
  return ideas.map(x => x.id !== id ? x : {
    ...x,
    column: to,
    posted_at: to === 'posted' ? now.toISOString() : null,
    result: to === 'posted' ? x.result : null,
  })
}

/** « C’est dans la boîte » : l'idée passe dans « Tourné », sauf si elle est déjà plus loin. */
export function markShot(ideas: readonly StudioIdea[], id: string, now: Date): StudioIdea[] {
  const cur = ideas.find(x => x.id === id)
  if (!cur || columnIndex(cur.column) >= columnIndex('shot')) return ideas as StudioIdea[]
  return moveIdea(ideas, id, 'shot', now)
}

// ─── Objectif de la semaine ───────────────────────────────────────────

export const WEEK_GOAL = 3

const STATUS: Record<BoardColumn, string> = {
  idea: 'À scripter', script: 'À tourner', shot: 'À poster', posted: 'Posté',
}

export interface WeekSlot {
  id: string
  column: BoardColumn
  /** Segments remplis sur 4 (Idées → Posté). */
  filled: number
  status: string
}

export interface WeekGoal {
  monday: DayKey
  sunday: DayKey
  /** « Du 14 au 20 déc. » */
  rangeLabel: string
  /** « encore 2 jours », « dernier jour ». */
  leftLabel: string
  /** Réels passés dans « Posté » cette semaine (lundi → dimanche, fuseau de l'admin). */
  posted: number
  slots: WeekSlot[]
  next: string
}

function rangeLabel(a: DayKey, b: DayKey): string {
  const x = parseDayKey(a)
  const y = parseDayKey(b)
  return x.m === y.m ? `Du ${x.d} au ${y.d} ${MONTHS[y.m - 1]}` : `Du ${x.d} ${MONTHS[x.m - 1]} au ${y.d} ${MONTHS[y.m - 1]}`
}

/**
 * Objectif « 3 réels cette semaine », calculé depuis le tableau : d'abord
 * les réels postés cette semaine, puis ceux en cours, du plus avancé au
 * moins avancé. Une carte compte pour la semaine où elle est passée dans
 * « Posté ».
 */
export function weekGoal(ideas: readonly StudioIdea[], now: Date, tz: string): WeekGoal {
  const today = dayKeyAt(now, tz)
  const monday = mondayOf(today)
  const sunday = shiftDay(monday, 6)
  const inWeek = (iso: string | null) => {
    if (!iso) return false
    const k = dayKeyAt(new Date(iso), tz)
    return k >= monday && k <= sunday
  }
  const postedNow = ideas
    .filter(x => x.column === 'posted' && inWeek(x.posted_at))
    .sort((a, b) => (a.posted_at ?? '').localeCompare(b.posted_at ?? ''))
  const open = ideas
    .map((x, i) => ({ x, i }))
    .filter(({ x }) => x.column !== 'posted')
    .sort((a, b) => columnIndex(b.x.column) - columnIndex(a.x.column) || a.i - b.i)
    .map(({ x }) => x)
  const slots = [...postedNow, ...open].slice(0, WEEK_GOAL).map(x => ({
    id: x.id, column: x.column, filled: columnIndex(x.column) + 1, status: STATUS[x.column],
  }))
  const left = dayDiff(today, sunday)
  const first = open[0]
  const next = postedNow.length >= WEEK_GOAL ? 'Objectif atteint cette semaine'
    : !first ? 'Prochaine étape : trouver une idée dans la veille'
      : first.column === 'shot' ? 'Prochaine étape : poster le réel tourné'
        : first.column === 'script' ? 'Prochaine étape : tourner le script prêt'
          : 'Prochaine étape : écrire un script'
  return {
    monday, sunday,
    rangeLabel: rangeLabel(monday, sunday),
    leftLabel: left <= 0 ? 'dernier jour' : `encore ${left} jour${left > 1 ? 's' : ''}`,
    posted: postedNow.length,
    slots,
    next,
  }
}

// ─── Veille ───────────────────────────────────────────────────────────

export type WatchSort = 'alpha' | 'views' | 'recent'
export const WATCH_DAYS = 7

export interface WatchItem {
  reel: WatchReel
  account: FollowedAccount
  alpha: number
}

/** Réels des 7 derniers jours, filtrés et triés. */
export function watchList(
  reels: readonly WatchReel[], accounts: readonly FollowedAccount[],
  f: { niche: Niche | 'Tout'; funnel: Funnel | 'Tout'; sort: WatchSort }, now: Date, tz: string,
): WatchItem[] {
  const today = dayKeyAt(now, tz)
  const byId = new Map(accounts.map(a => [a.id, a]))
  const list: WatchItem[] = []
  for (const reel of reels) {
    const account = byId.get(reel.account_id)
    const alpha = account ? alphaOf(reel.views, account.usual_views) : null
    if (!account || alpha === null) continue
    if (dayDiff(dayKeyAt(new Date(reel.posted_at), tz), today) > WATCH_DAYS) continue
    if (f.niche !== 'Tout' && account.niche !== f.niche) continue
    if (f.funnel !== 'Tout' && reel.funnel !== f.funnel) continue
    list.push({ reel, account, alpha })
  }
  return list.sort((a, b) => f.sort === 'views' ? b.reel.views - a.reel.views
    : f.sort === 'recent' ? b.reel.posted_at.localeCompare(a.reel.posted_at)
      : b.alpha - a.alpha)
}

export const FUNNELS: Funnel[] = ['TOFU', 'MOFU', 'BOFU']
export const FUNNEL_VERB: Record<Funnel, string> = { TOFU: 'attirer', MOFU: 'convaincre', BOFU: 'vendre' }

export interface FunnelMix {
  /** Mes réels publiés ce mois-ci (fuseau de l'admin). */
  total: number
  /** Premier jour du mois. */
  since: DayKey
  rows: { funnel: Funnel; count: number; share: number }[]
}

export function funnelMix(myReels: readonly MyReel[], now: Date, tz: string): FunnelMix {
  const today = dayKeyAt(now, tz)
  const since = `${today.slice(0, 7)}-01`
  const month = myReels.filter(r => dayKeyAt(new Date(r.posted_at), tz) >= since)
  const counts = FUNNELS.map(f => month.filter(r => r.funnel === f).length)
  const max = Math.max(1, ...counts)
  return { total: month.length, since, rows: FUNNELS.map((f, i) => ({ funnel: f, count: counts[i], share: counts[i] / max })) }
}

/** Ce qui manque si l'étape est vide. */
const FUNNEL_GAP: Record<Funnel, string> = {
  TOFU: 'rien n’attire de nouvelles personnes',
  MOFU: 'rien ne montre ta méthode',
  BOFU: 'rien ne pousse vers le coaching',
}

export interface Priority {
  funnel: Funnel
  text: string
  /** Réel à reprendre, null s'il n'y en a pas cette semaine. */
  pick: WatchItem | null
}

/**
 * « À tourner en priorité » : l'étape la moins couverte ce mois-ci (à
 * égalité, la plus proche de la vente), et le meilleur réel de la semaine
 * dans cette étape, parmi ceux qui durent 12 à 35 s (au-delà, ça décroche).
 */
export function priorityPick(mix: FunnelMix, items: readonly WatchItem[]): Priority {
  const order: Funnel[] = ['BOFU', 'MOFU', 'TOFU']
  const funnel = order.reduce((best, f) => {
    const c = mix.rows.find(r => r.funnel === f)!.count
    const b = mix.rows.find(r => r.funnel === best)!.count
    return c < b ? f : best
  }, order[0])
  const count = mix.rows.find(r => r.funnel === funnel)!.count
  const pick = items
    .filter(x => x.reel.funnel === funnel && x.reel.duration_sec >= DURATION_MIN && x.reel.duration_sec <= DURATION_MAX)
    .sort((a, b) => b.alpha - a.alpha)[0] ?? null
  const head = count === 0
    ? `Aucun réel ${funnel} ce mois-ci : ${FUNNEL_GAP[funnel]}.`
    : `Seulement ${count} réel${count > 1 ? 's' : ''} ${funnel} ce mois-ci : c’est l’étape la moins couverte.`
  const tail = pick
    ? ` Le plus fort de la semaine dans cette étape : « ${pick.reel.hook.replace(/[.!?…]+$/, '')} » (${formatAlpha(pick.alpha)}).`
    : ' Aucun réel de cette étape dans la veille cette semaine.'
  return { funnel, text: head + tail, pick }
}

// ─── Comptes suivis ───────────────────────────────────────────────────

/**
 * Nom Instagram saisi → « @nom ». Lettres, chiffres, points et _ ; 30
 * caractères au plus ; pas de point au début, à la fin ni deux de suite.
 */
export function normalizeHandle(input: string): { ok: true; handle: string } | { ok: false; error: string } {
  const raw = input.trim().replace(/^@/, '').toLowerCase()
  if (!raw) return { ok: false, error: 'Écris le nom du compte, par exemple @mental.du.trader.' }
  if (!/^[a-z0-9._]{1,30}$/.test(raw) || raw.startsWith('.') || raw.endsWith('.') || raw.includes('..')) {
    return { ok: false, error: 'Un nom Instagram : lettres, chiffres, points et _, 30 caractères au plus.' }
  }
  return { ok: true, handle: `@${raw}` }
}
