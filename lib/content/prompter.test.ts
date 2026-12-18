import { describe, expect, it } from 'vitest'
import { prompterReducer, PROMPTER_START, secondsLeft, isStarted, type PrompterState } from './prompter'

const D = [2, 3, 1.5]
const tick = (s: PrompterState, ms: number, speed: 'lent' | 'normal' | 'rapide' = 'normal') => {
  for (let t = 0; t < ms; t += 100) s = prompterReducer(s, { type: 'tick', dt: 100, durations: D, speed })
  return s
}

describe('mode tournage', () => {
  it('décompte 3-2-1, puis lecture', () => {
    let s = prompterReducer(PROMPTER_START, { type: 'toggle' })
    expect(s.countdown).toBe(3)
    s = tick(s, 1000)
    expect(s.countdown).toBe(2)
    s = tick(s, 2000)
    expect(s).toMatchObject({ countdown: 0, playing: true, line: 0, elapsed: 0 })
  })

  it('chaque phrase reste le temps de la dire, la suivante arrive seule, puis fin', () => {
    let s: PrompterState = { ...PROMPTER_START, playing: true }
    s = tick(s, 1900)
    expect(s.line).toBe(0)
    s = tick(s, 200)
    expect(s.line).toBe(1)
    s = tick(s, 3000 + 1500)
    expect(s).toMatchObject({ line: 2, playing: false, done: true })
  })

  it('« Rapide » lit 1,2 fois plus vite', () => {
    const s = tick({ ...PROMPTER_START, playing: true }, 1700, 'rapide')
    expect(s.line).toBe(1)
    expect(secondsLeft({ ...PROMPTER_START }, D, 'rapide')).toBe(Math.round(6.5 / 1.2))
  })

  it('pause, reprise, recommencer, annuler le décompte', () => {
    let s = tick({ ...PROMPTER_START, playing: true }, 500)
    s = prompterReducer(s, { type: 'toggle' })
    expect(s.playing).toBe(false)
    expect(isStarted(s)).toBe(true)
    expect(tick(s, 1000).elapsed).toBe(s.elapsed) // en pause, rien ne bouge
    s = prompterReducer(s, { type: 'toggle' })
    expect(s.playing).toBe(true)
    const done: PrompterState = { ...PROMPTER_START, line: 2, done: true }
    expect(prompterReducer(done, { type: 'toggle' })).toMatchObject({ line: 0, countdown: 3, done: false })
    expect(prompterReducer({ ...PROMPTER_START, countdown: 2 }, { type: 'toggle' }).countdown).toBe(0)
  })

  it('phrase précédente / suivante à la main', () => {
    let s = prompterReducer(PROMPTER_START, { type: 'next', last: 2 })
    expect(s.line).toBe(1)
    s = prompterReducer(prompterReducer(s, { type: 'next', last: 2 }), { type: 'next', last: 2 })
    expect(s.line).toBe(2)
    expect(prompterReducer(PROMPTER_START, { type: 'prev' }).line).toBe(0)
  })
})
