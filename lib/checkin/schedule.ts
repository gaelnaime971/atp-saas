import type { Answers, DailyCheckinRow } from './verdict'

/**
 * Ouverture automatique de la fenêtre du check-in : une seule fois par
 * jour, à la première visite du dashboard trader.
 *
 * - Jamais pour un admin (le proxy le renvoie déjà vers /admin, double garde).
 * - Pas tant que le profil n'est pas chargé ou que la lecture a échoué.
 * - Pas pendant l'écran de bienvenue d'un nouveau membre (onboarded = false) :
 *   une seule fenêtre à la fois, le check-in viendra à la visite suivante.
 * - Jamais s'il existe déjà une ligne pour ce jour, « fait » ou « passé ».
 * - Jamais deux fois pour le même jour dans le même onglet (`autoOpenedFor`).
 */
export function shouldAutoOpen(input: {
  today: string
  loadedFor: string | null
  row: Pick<DailyCheckinRow, 'checkin_date'> | null
  role: string | null
  onboarded: boolean | null
  autoOpenedFor: string | null
}): boolean {
  const { today, loadedFor, row, role, onboarded, autoOpenedFor } = input
  if (loadedFor !== today) return false
  if (role === null || role === 'admin') return false
  if (onboarded === false) return false
  if (row && row.checkin_date === today) return false
  if (autoOpenedFor === today) return false
  return true
}

/**
 * Coches de la routine pré-marché qui correspondent clairement aux
 * réponses du check-in. On ne coche que ce que les réponses affirment :
 * une réponse défavorable ne décoche jamais rien.
 *
 * - « Je suis reposé »       : nuit « Bien » et énergie « En forme ».
 * - « Pas de stress externe » : nouvelle « Rien de spécial » et besoin
 *                               que la session rapporte « Non ».
 * - « Mindset stable »       : état d'esprit « Calme ».
 */
export const ROUTINE_CHECK_RESTED = 'Je suis reposé'
export const ROUTINE_CHECK_NO_STRESS = 'Pas de stress externe'
export const ROUTINE_CHECK_MINDSET = 'Mindset stable'

export function routineChecksFromAnswers(answers: Answers): Record<string, true> {
  const [sleep, energy, mood, news, pressure] = answers
  const out: Record<string, true> = {}
  if (sleep === 2 && energy === 2) out[ROUTINE_CHECK_RESTED] = true
  if (news === 1 && pressure === 2) out[ROUTINE_CHECK_NO_STRESS] = true
  if (mood === 2) out[ROUTINE_CHECK_MINDSET] = true
  return out
}
