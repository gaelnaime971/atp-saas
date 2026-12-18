/**
 * Page « Contenu RS » de l'admin : la veille des meilleurs réels et le studio.
 * Types calqués sur les futures tables (snake_case, une ligne = une entrée).
 * Aujourd'hui, la page tourne sur les données de démo de ./demo.
 */

/** Étape du funnel : attirer, convaincre, vendre. */
export type Funnel = 'TOFU' | 'MOFU' | 'BOFU'

export type Niche = 'Trading FR' | 'Futures US' | 'Mental' | 'Vente de formation'

/** Compte Instagram suivi (future table content_accounts). */
export interface FollowedAccount {
  id: string
  /** « @nom », toujours avec @. */
  handle: string
  /** null tant que le premier relevé n'a pas classé le compte. */
  niche: Niche | null
  /** Vues habituelles d'un réel du compte (médiane), null avant le premier relevé. */
  usual_views: number | null
  added_at: string
}

/** Réel relevé chez un compte suivi (future table content_watch_reels). */
export interface WatchReel {
  id: string
  account_id: string
  /** Première phrase de la légende (corrigée par l'IA plus tard). */
  hook: string
  /** Pourquoi il marche, en une phrase. */
  why: string
  views: number
  duration_sec: number
  funnel: Funnel
  /** Structure du hook (« Contre-pied », « Aveu »…). */
  hook_structure: string
  /** Visuel de la vignette : face caméra ou écran. */
  visual: 'face' | 'screen'
  /** Format affiché (« Écran + voix · anglais »). */
  format_label: string
  /** Mot-clé demandé en commentaire, null s'il n'y en a pas. */
  keyword: string | null
  posted_at: string
  /** Lien Instagram, null en démo. */
  permalink: string | null
}

/** Colonnes du tableau du studio, dans l'ordre. */
export const BOARD_COLUMNS = ['idea', 'script', 'shot', 'posted'] as const
export type BoardColumn = (typeof BOARD_COLUMNS)[number]

/** Chiffres d'un réel posté, relevés la nuit. */
export interface IdeaResult {
  views: number
  dms: number
  calls: number
}

/** Idée du studio (future table content_ideas). */
export interface StudioIdea {
  id: string
  /** Réel de la veille d'origine, null pour une idée d'un relevé plus ancien. */
  source_reel_id: string | null
  source_handle: string
  /** Vues ÷ vues habituelles du réel d'origine. */
  source_alpha: number
  source_hook: string
  funnel: Funnel
  /** Mot-clé de l'appel (« Commente MENTAL »), '' s'il n'y en a pas encore. */
  keyword: string
  /** Où mène le réel (commentaire → DM → appel). */
  goal: string
  /** Plan de tournage. */
  plan: string
  column: BoardColumn
  /** Versions du script écrites par l'IA : une phrase par case. Vide tant que l'IA n'a pas écrit. */
  script_versions: string[][]
  version_index: number
  /** Mes modifications : version → phrase → texte. */
  edits: Record<number, Record<number, string>>
  /** Passée dans « Posté » à cet instant (ISO), null sinon. */
  posted_at: string | null
  result: IdeaResult | null
  created_at: string
}

/** Un de mes réels publiés (future table content_my_reels). */
export interface MyReel {
  id: string
  posted_at: string
  title: string
  funnel: Funnel
  keyword: string | null
  views: number
  comments: number
  dms: number
  calls: number
}

/** Constat de la semaine (calculé par l'IA plus tard). */
export interface WatchInsight {
  value: string
  text: string
}

/** Tout ce que lit la page. */
export interface ContentData {
  accounts: FollowedAccount[]
  reels: WatchReel[]
  ideas: StudioIdea[]
  myReels: MyReel[]
  /** Mes vues habituelles par réel. */
  myUsualViews: number
  insights: WatchInsight[]
  /** Dernier relevé de la veille (ISO) et nombre de réels lus. */
  lastScanAt: string
  lastScanCount: number
}
