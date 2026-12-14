/**
 * Corps : zones de récupération WHOOP et alerte cardiaque en session.
 */

export type RecoveryZone = 'vert' | 'jaune' | 'rouge'

/** 67 et plus : vert · 34 à 66 : jaune · 33 et moins : rouge. */
export function recoveryZone(recovery: number): RecoveryZone {
  const r = Math.round(recovery)
  if (r >= 67) return 'vert'
  if (r >= 34) return 'jaune'
  return 'rouge'
}

/** Zone rouge : le check-in passe tout seul en prudence (risque ÷ 2). */
export function forcesPrudence(recovery: number): boolean {
  return recoveryZone(recovery) === 'rouge'
}

/** Pré-remplissage du check-in à partir de la zone (réponses sommeil et énergie). */
export function checkinPrefill(zone: RecoveryZone): { sleep: 'bien' | 'moyen' | 'mal'; energy: 'en_forme' | 'moyenne' | 'fatigue' } {
  if (zone === 'vert') return { sleep: 'bien', energy: 'en_forme' }
  if (zone === 'jaune') return { sleep: 'moyen', energy: 'moyenne' }
  return { sleep: 'mal', energy: 'fatigue' }
}

export const ALERT_HOLD_SEC = 180
export const ALERT_SNOOZE_SEC = 600
export const ALERT_THRESHOLDS = [15, 20, 25, 30] as const
export const DEFAULT_THRESHOLD = 25

export interface HeartSample {
  /** secondes */
  t: number
  bpm: number
}

export interface HeartAlertInput {
  samples: readonly HeartSample[]
  /** secondes */
  now: number
  rest: number
  /** écart au repos qui déclenche l'alerte, en bpm */
  delta: number
  inSession: boolean
  connected: boolean
  /** instant où l'alerte a été masquée, en secondes */
  dismissedAt?: number | null
}

export interface HeartAlert {
  /** Fréquence au-dessus du seuil depuis 3 min, en session. */
  raw: boolean
  /** raw, sauf si l'alerte a été masquée il y a moins de 10 min. */
  on: boolean
  threshold: number
}

/**
 * Alerte : pendant la session, fréquence strictement au-dessus de
 * repos + seuil sur toute la fenêtre des 3 dernières minutes. Il faut des
 * mesures qui couvrent la fenêtre (à 10 s près). Masquable 10 min.
 */
export function heartAlert(i: HeartAlertInput): HeartAlert {
  const threshold = i.rest + i.delta
  let raw = false
  if (i.connected && i.inSession) {
    const win = i.samples.filter(x => x.t >= i.now - ALERT_HOLD_SEC && x.t <= i.now)
    const covered = win.some(x => x.t <= i.now - ALERT_HOLD_SEC + 10) && win.some(x => x.t >= i.now - 10)
    raw = covered && win.every(x => x.bpm > threshold)
  }
  const snoozed = i.dismissedAt != null && i.now - i.dismissedAt < ALERT_SNOOZE_SEC
  return { raw, on: raw && !snoozed, threshold }
}

/** Seuil suivant dans la liste 15 → 20 → 25 → 30 → 15. */
export function nextThreshold(delta: number): number {
  const i = ALERT_THRESHOLDS.indexOf(delta as (typeof ALERT_THRESHOLDS)[number])
  return ALERT_THRESHOLDS[(i + 1) % ALERT_THRESHOLDS.length]
}
