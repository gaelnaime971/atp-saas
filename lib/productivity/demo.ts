/**
 * ════════════════════════════════════════════════════════════════════
 *  DONNÉES DE DÉMO — page Productivité (étape 1)
 * ════════════════════════════════════════════════════════════════════
 *
 * TOUT ce qui est fictif sur la page vit ici, et seulement ici :
 * tâches, agenda Google, WHOOP, diffusion, messages, trading, objectifs.
 * Aux étapes suivantes, chaque bloc sera remplacé par une vraie source
 * (tables Supabase, Google Agenda, API WHOOP, sessions de trading) :
 * le nom de la source cible est indiqué au-dessus de chaque export.
 *
 * Les heures sont en minutes dans la journée, fuseau de l'admin.
 * Les blocs du rituel, de la session et du journal ne sont PAS ici :
 * ils sont calculés à partir de l'ouverture US réelle.
 */

import type { DiffusionState } from './score'
import type { TaskCategory } from './quick-add'
import type { RecoveryZone } from './body'

/** Affiché en badge discret sur les cartes encore en démo. */
export const DEMO_BADGE = 'Démo'

// ─── Tâches (future table productivity_tasks) ─────────────────────────

export interface DemoTask {
  id: string
  title: string
  /** Libellé court pour la frise. */
  short?: string
  cat: TaskCategory
  top?: boolean
  prio?: 0 | 1 | 2
  /** Heure planifiée (minutes), sinon « Sans horaire ». */
  at?: number
  /** Durée planifiée, en minutes. */
  d?: number
  /** Récurrence affichée. */
  rec?: string
  /** 0 = aujourd'hui, n = dans n jours. */
  day?: number
  dayLabel?: string
  done?: boolean
  /** Icône de la frise (clé de l'objet d'icônes). */
  icon?: string
}

export const DEMO_TASKS: DemoTask[] = [
  { id: 't1', title: 'Relancer les 3 prospects ULTRA de la semaine', short: 'Relancer 3 prospects ULTRA', cat: 'business', top: true, prio: 2, at: 855, d: 15, icon: 'users' },
  { id: 't2', title: 'Valider le récap du live sur Discord', short: 'Valider le récap du live', cat: 'contenu', top: true, at: 775, d: 5, icon: 'hash' },
  { id: 't3', title: 'Tourner le reel « 80 % mental » et écrire le thread X', short: 'Reel « 80 % mental » + thread X', cat: 'contenu', top: true, at: 930, d: 60, icon: 'clapper' },
  { id: 't4', title: 'Créer le code promo de fin d’année sur Whop', cat: 'business' },
  { id: 't5', title: 'Préparer l’atelier mental de mardi avec la coach', cat: 'business' },
  { id: 't6', title: 'Envoyer les factures de novembre', cat: 'business', rec: 'Chaque mois' },
  { id: 't7', title: 'Réserver le padel de samedi', cat: 'perso', done: true },
  { id: 't8', title: 'Backtest : 20 setups FVG sur YM', cat: 'trading' },
]

// ─── Agenda Google (future synchro Google Agenda) ─────────────────────

export interface DemoEvent {
  id: string
  cat: TaskCategory
  icon: string
  title: string
  note?: string
  s: number
  e: number
  /** Rendez-vous Google avec visio. */
  meet?: boolean
  /** Créneau messages n° (0 ou 1). */
  slot?: number
  /** Bloc « Clôture de journée ». */
  closing?: boolean
  /** Bloc sans action, ignoré par la carte Maintenant. */
  passive?: boolean
}

export const DEMO_EVENTS: DemoEvent[] = [
  { id: 'coach', cat: 'business', icon: 'video', title: 'Visio · coach neurosciences', note: 'atelier mental', s: 510, e: 540, meet: true },
  { id: 'dej', cat: 'perso', icon: 'coffee', title: 'Déjeuner', s: 780, e: 825, passive: true },
  { id: 'msg1', cat: 'business', icon: 'inbox', title: 'Créneau messages', note: 'WhatsApp, SMS, DM', s: 825, e: 855, slot: 0 },
  { id: 'call', cat: 'business', icon: 'video', title: 'Appel découverte · coaching', note: 'Google Meet', s: 870, e: 915, meet: true },
  { id: 'assoc', cat: 'business', icon: 'users', title: 'Point associé', note: 'Google Meet', s: 1050, e: 1080, meet: true },
  { id: 'msg2', cat: 'business', icon: 'inbox', title: 'Créneau messages', note: 'WhatsApp, SMS, DM', s: 1095, e: 1125, slot: 1 },
  { id: 'clo', cat: 'corps', icon: 'moon', title: 'Clôture de journée', note: 'bilan et demain', s: 1140, e: 1155, closing: true },
]

/** Heure du sport avant la 1re session (WHOOP détecte la séance). */
export const DEMO_SPORT = { start: 7 * 60, title: 'Padel', effort: '9,1' }

/** Créneaux messages (heures de début et de fin). */
export const DEMO_SLOTS = [
  { s: 825, e: 855 },
  { s: 1095, e: 1125 },
]

/** Demain, pour la clôture. */
export const DEMO_TOMORROW_MEETINGS = 2

// ─── WHOOP (future API WHOOP + fréquence cardiaque Bluetooth) ─────────

export const DEMO_RECOVERY = 72
export const DEMO_WHOOP_SYNC = '07:58'
export const DEMO_STRAIN = '9,8'

export interface DemoZoneMetrics {
  hrv: number
  hrvDelta: string
  hrvTone: 'accent' | 'warn'
  rest: number
  restDelta: string
  restTone: 'accent' | 'warn' | 'muted'
  sleep: string
  sleepDetail: string
}

export const DEMO_ZONE_METRICS: Record<RecoveryZone, DemoZoneMetrics> = {
  vert: { hrv: 68, hrvDelta: '+11 % vs ta moyenne 30 j', hrvTone: 'accent', rest: 52, restDelta: '−2 vs ta moyenne', restTone: 'accent', sleep: '7 h 12', sleepDetail: 'Performance 86 % · réveil 06:41' },
  jaune: { hrv: 57, hrvDelta: '−7 % vs ta moyenne 30 j', hrvTone: 'warn', rest: 55, restDelta: '+1 vs ta moyenne', restTone: 'muted', sleep: '6 h 20', sleepDetail: 'Performance 74 % · réveil 06:10' },
  rouge: { hrv: 44, hrvDelta: '−28 % vs ta moyenne 30 j', hrvTone: 'warn', rest: 59, restDelta: '+5 vs ta moyenne', restTone: 'warn', sleep: '5 h 08', sleepDetail: 'Performance 61 % · réveil 05:20' },
}

/** Délai simulé de la connexion Bluetooth du bracelet. */
export const DEMO_CONNECT_MS = 1500

/** Pic de stress simulé pendant la session : minutes après l'ouverture. */
export const DEMO_STRESS = { from: 32, to: 50 }

/** Résumé cardiaque de la session terminée. */
export const DEMO_SESSION_HEART = { avg: 81, peak: 98 }

const noise = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43758.5453
  return x - Math.floor(x) - 0.5
}
const smooth = (a: number, b: number, x: number) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return u * u * (3 - 2 * u)
}

/**
 * Fréquence cardiaque simulée (déterministe) à l'instant `t` (secondes dans
 * la journée). Montée pendant la session, pic de stress, et descente quand
 * une respiration a commencé à `calmAt`.
 */
export function demoHeartRate(t: number, o: { rest: number; open: number; sessionEnd: number; calmAt?: number | null }): number {
  const open = o.open * 60
  const end = o.sessionEnd * 60
  let base: number
  if (t < open) base = o.rest + 11 + 2 * Math.sin(t / 37)
  else if (t < end) {
    const a = open + DEMO_STRESS.from * 60
    const b = open + DEMO_STRESS.to * 60
    base = o.rest + 22 + 2 * Math.sin(t / 41) + 24 * smooth(a, a + 90, t) * (1 - smooth(b, b + 120, t))
  } else base = o.rest + 14 + 2 * Math.sin(t / 37)
  if (o.calmAt != null) base -= (t < open ? 7 : 24) * smooth(o.calmAt, o.calmAt + 80, t)
  return Math.round(base + 2.4 * noise(Math.floor(t / 2)))
}

// ─── Diffusion (future table productivity_posts) ──────────────────────

export interface DemoChannel {
  k: 'ig' | 'x' | 'dc'
  name: string
  what: string
  icon: string
  /** 3 jours précédents publiés ou non. */
  week: [boolean, boolean, boolean]
  /** Cycle des états au clic. */
  cycle: DiffusionState[]
}

export const DEMO_CHANNELS: DemoChannel[] = [
  { k: 'ig', name: 'Instagram', what: 'Réel · 3 par semaine', icon: 'clapper', week: [true, false, true], cycle: ['todo', 'prog', 'pub'] },
  { k: 'x', name: 'X', what: 'Post · 1 par jour', icon: 'xg', week: [true, true, false], cycle: ['todo', 'ready', 'pub'] },
  { k: 'dc', name: 'Discord', what: 'Récap du live · chaque jour', icon: 'hash', week: [true, true, true], cycle: ['later', 'ready', 'pub'] },
]

export const DEMO_DIFFUSION: Record<DemoChannel['k'], DiffusionState> = { ig: 'prog', x: 'todo', dc: 'later' }
export const DEMO_PROGRAMMED_AT = '18:00'
export const DEMO_DIFF_LINKS = ['Hookboard', 'Brouillons X · 2', 'Récap live']

// ─── Messages (future table productivity_inbox_slots) ─────────────────

export interface DemoInbox {
  k: 'wa' | 'sms' | 'ig' | 'x' | 'dc'
  name: string
  icon: string
  href: string
}

export const DEMO_INBOXES: DemoInbox[] = [
  { k: 'wa', name: 'WhatsApp', icon: 'chat', href: 'https://web.whatsapp.com' },
  { k: 'sms', name: 'SMS', icon: 'sms', href: '' },
  { k: 'ig', name: 'DM Instagram', icon: 'send', href: 'https://www.instagram.com/direct/inbox/' },
  { k: 'x', name: 'DM X', icon: 'xg', href: 'https://x.com/messages' },
  { k: 'dc', name: 'MP Discord', icon: 'hash', href: 'https://discord.com/channels/@me' },
]

/** Prospects à relancer aujourd'hui (future lecture de la table prospects). */
export const DEMO_FOLLOW_UPS = 3

// ─── Trading (futures trading_sessions, daily_checkins, live_trades) ──

export const DEMO_INSTRUMENTS = 'NQ · YM'
export const DEMO_SESSION_RESULT = { pnl: 1240, trades: 3, note: 'plan respecté' }
/** P&L des jours passés de la semaine, lundi → vendredi. */
export const DEMO_WEEK_PNL: (number | null)[] = [860, -320, 1410, 640, null]

/** Mini-bougies décoratives du bloc Session. */
export const DEMO_CANDLES = [3, -2, 4, 1, -3, 5, 2, -1, 4, -2, 3, 1, -4, 2, 5, 1]

// ─── Score et objectifs (future table productivity_days) ──────────────

/** Scores des jours passés de la semaine, lundi → dimanche. */
export const DEMO_WEEK_SCORES: (number | null)[] = [84, 72, 88, 79, 91, null, null]
export const DEMO_AVERAGE = 81
export const DEMO_CAP = { current: 13450, target: 20000, unit: '€' }
