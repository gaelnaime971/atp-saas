/**
 * Identité de l'éditeur, reprise telle quelle des CGV et mentions de
 * /paiement (app/paiement/page.tsx). Forme juridique et régime de TVA
 * donnés par l'éditeur le 29/11/2026. Capital social et ville du greffe
 * (RCS) : pas encore fournis. Ne rien compléter ici sans source.
 */
export const EDITOR = {
  name: 'Omega Investment',
  legalForm: 'SASU',
  vat: 'TVA non applicable, art. 293 B du CGI',
  siren: '919 495 424',
  address: '316 Route De Neron, 97160, Le Moule, Guadeloupe, France',
  email: 'omega.investment971@gmail.com',
  director: 'Gaël Naime',
  activity: 'Prestation de formation et accompagnement en trading',
} as const

/** Conditions d'utilisation de l'espace membre (route publique). */
export const CGU_PATH = '/cgu'
/** Mentions légales (route publique). */
export const LEGAL_NOTICE_PATH = '/mentions-legales'
/** CGV : page /paiement. */
export const CGV_PATH = '/paiement'
/** Contrat d'accompagnement : page « Contrat » de l'espace membre. */
export const CONTRACT_PATH = '/dashboard?page=contrat'

/** Hébergeur : adresse publiée par Vercel (vercel.com/legal/privacy-policy, mise à jour du 1er juin 2026). */
export const HOST = {
  name: 'Vercel Inc.',
  address: '440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis',
  contactUrl: 'https://vercel.com/contact',
} as const
