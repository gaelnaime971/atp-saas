/**
 * Page « Contenu RS » de l'admin : la veille des meilleurs réels et le studio.
 * Types calqués sur les tables (snake_case, une ligne = une entrée).
 * En base (supabase/migrations/20261218000001_content_studio.sql, ./sync) :
 * les comptes suivis et les idées du studio. En démo jusqu'à la connexion
 * Instagram (./demo) : les réels de la veille, mes réels, les constats.
 */

/** Étape du funnel : attirer, convaincre, vendre. */
export type Funnel = 'TOFU' | 'MOFU' | 'BOFU'

export const NICHES = ['Trading FR', 'Futures US', 'Mental', 'Vente de formation'] as const
export type Niche = (typeof NICHES)[number]

/** Compte Instagram suivi (table content_followed_accounts). */
export interface FollowedAccount {
  id: string
  /** « @nom », toujours avec @, en minuscules. */
  handle: string
  niche: Niche
  /** Vues habituelles d'un réel du compte (médiane), null avant le relevé Instagram. */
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

/**
 * Une phrase du script. `ai` : le texte écrit par l'IA, null pour une phrase
 * que j'ai écrite (idée perso, phrase ajoutée). `text` : le texte actuel.
 * « Revenir au texte de l'IA » remet `text` à `ai`.
 */
export interface ScriptLine {
  ai: string | null
  text: string
}

/** Réel d'origine d'une idée (copie lisible : le réel peut disparaître de la veille). */
export interface IdeaSource {
  /** Réel de la veille, null tant que la veille n'est pas en base (étape 3). */
  reel_id: string | null
  handle: string | null
  hook: string | null
  /** Vues ÷ vues habituelles du réel d'origine. */
  alpha: number | null
}

/** Idée du studio (table content_ideas). */
export interface StudioIdea {
  id: string
  /** Hook de départ (saisi dans « Nouvelle idée », ou celui de l'idée de départ). */
  hook: string
  funnel: Funnel
  /** Mot-clé de l'appel (« Commente MENTAL »), '' s'il n'y en a pas. */
  keyword: string
  /** Plan de tournage, '' s'il n'y en a pas. */
  plan: string
  /** Ce que déclenche l'appel (commentaire → DM → appel), '' s'il n'y en a pas. */
  goal: string
  column: BoardColumn
  /** Passée dans « Tourné » à cet instant (ISO), null avant. */
  shot_at: string | null
  /** Passée dans « Posté » à cet instant (ISO), null sinon : compte pour l'objectif de la semaine. */
  posted_at: string | null
  /** Lien du réel publié sur Instagram (facultatif). */
  instagram_url: string | null
  /** null : mon idée à moi (« Ton idée »), sans texte de l'IA. */
  source: IdeaSource | null
  /** Versions du script (une phrase par case). Vide tant que personne ne l'a écrit. */
  script_versions: ScriptLine[][]
  version_index: number
  /** Idée de « Démarrer avec 3 idées prêtes » : sa clé, sinon null. */
  starter_key: string | null
  created_at: string
}

/** Un de mes réels publiés (démo ; future table content_my_reels). */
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

/**
 * Données de démo de la page (jusqu'à la connexion Instagram). `accounts` :
 * les comptes fictifs des réels de démo, jamais affichés comme comptes suivis.
 */
export interface ContentData {
  accounts: FollowedAccount[]
  reels: WatchReel[]
  myReels: MyReel[]
  /** Mes vues habituelles par réel. */
  myUsualViews: number
  insights: WatchInsight[]
  /** Dernier relevé de la veille (ISO) et nombre de réels lus. */
  lastScanAt: string
  lastScanCount: number
}
