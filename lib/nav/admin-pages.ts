/**
 * Pages du SPA admin et leur adresse directe :
 *   /admin/dashboard           → vue globale
 *   /admin/dashboard/<page>    → la page (ex. /admin/dashboard/productivite)
 * Quelques pages ont une adresse à elles (PATHS), ex. le studio du contenu :
 * /admin/dashboard/contenu-rs/studio.
 * Même protection que /admin/dashboard (proxy.ts : session admin obligatoire).
 */

export const ADMIN_PAGES = [
  'overview', 'traders', 'results', 'crm', 'notes',
  'calendar', 'sessions', 'coaching', 'revenus', 'reports',
  'tasks', 'broadcast', 'bibliotheque', 'bilan',
  'prospects', 'pipeline', 'content', 'content-studio', 'content-legacy',
  'recap-live', 'trading-perso', 'settings',
  'terminal-agenda', 'productivite',
] as const

export type AdminPage = (typeof ADMIN_PAGES)[number]

export const ADMIN_HOME = '/admin/dashboard'

/** Adresses qui ne reprennent pas l'id de la page. */
const PATHS: Partial<Record<AdminPage, string>> = {
  content: 'contenu-rs',
  'content-studio': 'contenu-rs/studio',
  // Ancienne page Contenu RS (calendrier), gardée jusqu'à validation de la nouvelle.
  'content-legacy': 'contenu-rs/ancien',
}

export function isAdminPage(x: unknown): x is AdminPage {
  return typeof x === 'string' && (ADMIN_PAGES as readonly string[]).includes(x)
}

/** Adresse directe d'une page admin. */
export function adminPagePath(page: AdminPage): string {
  return page === 'overview' ? ADMIN_HOME : `${ADMIN_HOME}/${PATHS[page] ?? page}`
}

/**
 * Page d'une adresse relative à /admin/dashboard (« contenu-rs/studio »,
 * « productivite »…), ou null. L'id brut reste accepté (« content »).
 */
export function adminPageFromSegments(rest: string): AdminPage | null {
  if (!rest) return 'overview'
  for (const [page, p] of Object.entries(PATHS) as [AdminPage, string][]) {
    if (p === rest) return page
  }
  return isAdminPage(rest) && rest !== 'overview' ? rest : null
}

/** Page admin d'une adresse (/admin/dashboard[/page…][?…][#…]), ou null si ce n'en est pas une. */
export function adminPageFromPath(path: string): AdminPage | null {
  const m = /^\/admin\/dashboard(?:\/([a-z-]+(?:\/[a-z-]+)*))?\/?(?:[?#].*)?$/.exec(path)
  if (!m) return null
  return adminPageFromSegments(m[1] ?? '')
}
