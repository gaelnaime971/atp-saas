/**
 * Pages accessibles sans connexion (proxy.ts). Préfixes : une page est
 * publique si son chemin commence par l'un d'eux. « / » (l'accueil) est
 * traité à part dans le proxy. Toute nouvelle page doit être classée ici
 * ou dans PROTECTED_PREFIXES (garde : public-routes.test.ts).
 */
export const PUBLIC_ROUTES = [
  '/login', '/admin/login', '/admin/setup', '/invite', '/logout', '/offre', '/methode-atp',
  '/trading-night-guadeloupe', '/paiement', '/padel', '/koh-samui', '/marches', '/maquettes',
  '/whop', '/aaron',
  // Pages légales : lisibles sans connexion.
  '/cgu', '/mentions-legales',
  // Lien de désabonnement des e-mails : n'agit que sur un jeton signé
  // HMAC (lib/email/unsubscribe), rien de personnel sans jeton valide.
  '/unsubscribe',
] as const

/** Pages qui demandent une connexion, par préfixe (le proxy renvoie vers /login ou /admin/login). */
export const PROTECTED_PREFIXES = [
  '/admin/dashboard', '/dashboard', '/jarvis',
] as const

export function isProtectedPage(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(prefix => pathname === prefix || pathname.startsWith(`${prefix}/`))
}

export function isPublicRoute(pathname: string, routes: readonly string[] = PUBLIC_ROUTES): boolean {
  return routes.some(route => pathname.startsWith(route))
}
