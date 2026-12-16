/**
 * Pages du SPA admin et leur adresse directe :
 *   /admin/dashboard           → vue globale
 *   /admin/dashboard/<page>    → la page (ex. /admin/dashboard/productivite)
 * Même protection que /admin/dashboard (proxy.ts : session admin obligatoire).
 */

export const ADMIN_PAGES = [
  'overview', 'traders', 'results', 'crm', 'notes',
  'calendar', 'sessions', 'coaching', 'revenus', 'reports',
  'tasks', 'broadcast', 'bibliotheque', 'bilan',
  'prospects', 'pipeline', 'content',
  'recap-live', 'trading-perso', 'settings',
  'terminal-agenda', 'productivite',
] as const

export type AdminPage = (typeof ADMIN_PAGES)[number]

export const ADMIN_HOME = '/admin/dashboard'

export function isAdminPage(x: unknown): x is AdminPage {
  return typeof x === 'string' && (ADMIN_PAGES as readonly string[]).includes(x)
}

/** Adresse directe d'une page admin. */
export function adminPagePath(page: AdminPage): string {
  return page === 'overview' ? ADMIN_HOME : `${ADMIN_HOME}/${page}`
}

/** Page admin d'une adresse (/admin/dashboard[/page][?…][#…]), ou null si ce n'en est pas une. */
export function adminPageFromPath(path: string): AdminPage | null {
  const m = /^\/admin\/dashboard(?:\/([a-z-]+))?\/?(?:[?#].*)?$/.exec(path)
  if (!m) return null
  if (!m[1]) return 'overview'
  return isAdminPage(m[1]) && m[1] !== 'overview' ? m[1] : null
}
