/**
 * Mode focus : ce que lance le bouton « Mode focus » (ou la touche F) selon le moment.
 *  - avant la session, s'il reste une étape « Mode focus » du rituel à faire →
 *    la 1re d'entre elles (elle prend le nom et la durée de l'étape, et la coche à la fin) ;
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
  /** Une étape « Mode focus » du rituel reste à faire aujourd'hui (ni faite, ni passée). */
  focusPending: boolean
}

export function pickFocusKind(m: FocusMoment): FocusKind {
  if (m.trading && m.nowMin < m.open && m.focusPending) return 'ritual'
  if (m.trading && m.nowMin >= m.open && m.nowMin < m.sessionEnd) return 'quick'
  return 'free'
}

/** Titre du mode focus ; pour une étape du rituel, son nom. */
export function focusTitle(kind: FocusKind, stepName?: string): string {
  if (kind === 'quick') return 'RESPIRATION ANTI-STRESS · 60 S'
  if (kind === 'free') return 'MODE FOCUS · MÉDITATION LIBRE'
  return `MODE FOCUS · ${(stepName || 'Étape').toUpperCase()} AVANT LA SESSION`
}
