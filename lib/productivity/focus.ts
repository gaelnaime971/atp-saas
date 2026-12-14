/**
 * Mode focus : ce que lance le bouton « Mode focus » (ou la touche F) selon le moment.
 *  - avant la session, méditation pas encore faite → la méditation du rituel (elle coche l'étape) ;
 *  - pendant la session → la respiration anti-stress de 60 s ;
 *  - le reste du temps → une méditation libre, qui ne coche rien.
 */

export type FocusKind = 'ritual' | 'quick' | 'free'

export interface FocusMoment {
  /** Jour de bourse US (hors week-end et fériés). */
  trading: boolean
  /** Minutes dans la journée de l'admin. */
  nowMin: number
  open: number
  sessionEnd: number
  medDone: boolean
}

export function pickFocusKind(m: FocusMoment): FocusKind {
  if (m.trading && m.nowMin < m.open && !m.medDone) return 'ritual'
  if (m.trading && m.nowMin >= m.open && m.nowMin < m.sessionEnd) return 'quick'
  return 'free'
}

export const FOCUS_TITLE: Record<FocusKind, string> = {
  ritual: 'MODE FOCUS · MÉDITATION AVANT LA SESSION',
  quick: 'RESPIRATION ANTI-STRESS · 60 S',
  free: 'MODE FOCUS · MÉDITATION LIBRE',
}
