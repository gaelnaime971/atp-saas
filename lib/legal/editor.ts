/**
 * Identité de l'éditeur, reprise telle quelle des CGV et mentions de
 * /paiement (app/paiement/page.tsx). Rien d'autre n'est déclaré dans le
 * code : ne pas compléter ici sans source.
 */
export const EDITOR = {
  name: 'Omega Investment',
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
