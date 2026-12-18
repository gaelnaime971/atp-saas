/**
 * Mode tournage (prompteur) : décompte 3-2-1, puis chaque phrase reste
 * affichée le temps de la dire (lineDuration) et la suivante arrive seule.
 * Réducteur pur : l'horloge (tick) vient du composant.
 */

export type Speed = 'lent' | 'normal' | 'rapide'
export const SPEED_FACTOR: Record<Speed, number> = { lent: 0.8, normal: 1, rapide: 1.2 }
export const COUNTDOWN = 3

export interface PrompterState {
  /** Phrase affichée. */
  line: number
  /** Temps passé sur la phrase, en ms (à vitesse normale). */
  elapsed: number
  /** Décompte restant (3, 2, 1), 0 hors décompte. */
  countdown: number
  countdownElapsed: number
  playing: boolean
  done: boolean
}

export const PROMPTER_START: PrompterState = { line: 0, elapsed: 0, countdown: 0, countdownElapsed: 0, playing: false, done: false }

export type PrompterAction =
  | { type: 'tick'; dt: number; durations: number[]; speed: Speed }
  | { type: 'toggle' }
  | { type: 'prev' }
  | { type: 'next'; last: number }

export const isStarted = (s: PrompterState) => s.playing || s.countdown > 0 || s.elapsed > 0 || s.line > 0

export function prompterReducer(s: PrompterState, a: PrompterAction): PrompterState {
  switch (a.type) {
    case 'tick': {
      if (s.countdown > 0) {
        let cd = s.countdown
        let ce = s.countdownElapsed + a.dt
        while (ce >= 1000 && cd > 0) { ce -= 1000; cd -= 1 }
        return cd > 0 ? { ...s, countdown: cd, countdownElapsed: ce } : { ...s, countdown: 0, countdownElapsed: 0, playing: true, elapsed: 0 }
      }
      if (!s.playing || !a.durations.length) return s
      let line = Math.min(s.line, a.durations.length - 1)
      let el = s.elapsed + a.dt * SPEED_FACTOR[a.speed]
      while (el >= a.durations[line] * 1000) {
        if (line >= a.durations.length - 1) return { ...s, line, elapsed: a.durations[line] * 1000, playing: false, done: true }
        el -= a.durations[line] * 1000
        line += 1
      }
      return { ...s, line, elapsed: el }
    }
    case 'toggle':
      if (s.countdown > 0) return { ...s, countdown: 0, countdownElapsed: 0 }
      if (s.playing) return { ...s, playing: false }
      if (s.done) return { ...PROMPTER_START, countdown: COUNTDOWN }
      if (isStarted(s)) return { ...s, playing: true }
      return { ...s, countdown: COUNTDOWN, countdownElapsed: 0, done: false }
    case 'prev':
      return { ...s, line: Math.max(0, s.line - 1), elapsed: 0, done: false }
    case 'next':
      return s.line >= a.last ? s : { ...s, line: s.line + 1, elapsed: 0, done: false }
  }
}

/** Secondes restantes à la vitesse choisie. */
export function secondsLeft(s: PrompterState, durations: number[], speed: Speed): number {
  let rest = 0
  for (let i = s.line; i < durations.length; i++) rest += durations[i]
  return Math.max(0, Math.round((rest - s.elapsed / 1000) / SPEED_FACTOR[speed]))
}
