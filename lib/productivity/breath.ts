/** Respiration du mode focus : carrée 4-4-4-4 ou cohérence cardiaque 5-5. */

export type BreathKind = 'carre' | 'coherence'

export interface BreathPhase {
  label: 'Inspire' | 'Bloque' | 'Expire'
  /** secondes restantes dans la phase (4..1 ou 5..1) */
  count: number
  /** l'orbe est gonflé (inspiration ou blocage poumons pleins) */
  big: boolean
}

export function breathPhase(kind: BreathKind, elapsedSec: number): BreathPhase {
  const t = Math.max(0, Math.floor(elapsedSec))
  if (kind === 'carre') {
    const c = t % 16
    const ph = Math.floor(c / 4)
    return { label: (['Inspire', 'Bloque', 'Expire', 'Bloque'] as const)[ph], count: 4 - (c % 4), big: ph < 2 }
  }
  const c = t % 10
  return { label: c < 5 ? 'Inspire' : 'Expire', count: 5 - (c % 5), big: c < 5 }
}

/** Durée d'une phase, pour la transition de l'orbe. */
export function breathPhaseSeconds(kind: BreathKind): number {
  return kind === 'carre' ? 4 : 5
}
