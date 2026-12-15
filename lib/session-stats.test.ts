import { describe, it, expect } from 'vitest'
import { atpScore, atpScoreDisplay, riskScoreFromRatio } from './session-stats'
import type { TradingSession } from './types'

/**
 * ATP Score : axe « Gestion du risque » (formule d'octobre : ratio perte max /
 * perte moyenne, 1 → 100, 3 → 55, 5 ou plus → 0) et règle des axes « en
 * attente » (pas de note : jamais 0, raison affichée, hors score global).
 */

let seq = 0
function session(pnl: number | null, date = '2026-11-02', setup: string | null = null): TradingSession {
  seq++
  return {
    id: `s${seq}`,
    trader_id: 't',
    session_date: date,
    pnl: pnl as number,
    result: pnl == null ? null : pnl > 0 ? 'win' : pnl < 0 ? 'loss' : 'breakeven',
    trades_count: 1,
    instrument: 'NQ',
    setup,
    notes: null,
    created_at: '2026-11-02T00:00:00Z',
  }
}

const riskAxis = (pnls: (number | null)[]) => atpScore(pnls.map(p => session(p))).axes.find(a => a.key === 'risk')!
const riskOf = (pnls: (number | null)[]) => riskAxis(pnls).score

describe('formule du Risque (octobre)', () => {
  it('points de calage : 1 → 100, 3 → 55, 5 → 0, au-delà → 0', () => {
    expect(riskScoreFromRatio(1)).toBe(100)
    expect(riskScoreFromRatio(3)).toBe(55)
    expect(riskScoreFromRatio(5)).toBe(0)
    expect(riskScoreFromRatio(8)).toBe(0)
  })
  it('linéaire entre les points', () => {
    expect(riskScoreFromRatio(2)).toBeCloseTo(77.5)
    expect(riskScoreFromRatio(4)).toBeCloseTo(27.5)
  })
  it('jamais au-dessus de 100, jamais en dessous de 0', () => {
    for (let r = 0; r <= 10; r += 0.05) {
      const v = riskScoreFromRatio(r)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(100)
    }
  })
})

describe('ATP Score — axe Risque', () => {
  it('cas du membre (anonymisé) : 4 pertes, ratio 2,945 → 56 (57 avec l’ancienne formule)', () => {
    // 15 gains, 4 sessions à 0, 4 pertes : 600 ; 115,32 ; 57,52 ; 42 → moyenne 203,71.
    const gains = [120, 80, 150, 60, 200, 90, 110, 75, 130, 95, 170, 85, 140, 65, 100]
    const pnls = [...gains, 0, 0, 0, 0, -600, -115.32, -57.52, -42]
    const axis = riskAxis(pnls)
    expect(axis.score).toBe(56)
    expect(axis.pending).toBeNull()
  })

  it('aucune perte → en attente (au moins 3 pertes), pas 0', () => {
    const a = riskAxis([100, 200, 300, 50])
    expect(a.score).toBeNull()
    expect(a.pending).toBe('au moins 3 pertes enregistrées')
  })

  it('une seule perte → en attente', () => {
    expect(riskAxis([100, 200, -150, 50]).pending).toBe('au moins 3 pertes enregistrées')
  })

  it('deux pertes → en attente', () => {
    expect(riskAxis([100, -80, -150, 50]).score).toBeNull()
  })

  it('toutes les pertes égales → 100 pile', () => {
    expect(riskOf([-100, -100, -100, 200])).toBe(100)
  })

  it('ratio 5 → 0 pile', () => {
    // huit pertes de 10 et une de 100 : moyenne 20, ratio 5
    expect(riskOf([...Array(8).fill(-10), -100, 500])).toBe(0)
  })

  it('ratio 3 → 55 ; ratio 4,9 → 3 (l’ancien code tombait déjà à 0)', () => {
    expect(riskOf([-50, -50, -50, -50, -300])).toBe(55)
    // vingt pertes de 10 et une de 61 : moyenne 12,43 · ratio 4,91
    expect(riskOf([...Array(20).fill(-10), -61, 500])).toBe(3)
  })

  it('pertes saisies en positif → comptées comme gains, axe en attente', () => {
    expect(riskOf([300, 120, 90, 200, 150])).toBeNull()
  })

  it('pnl null, 0, vide ou texte → ignorés, aucun NaN', () => {
    const r = atpScore([
      session(-100), session(-120), session(-140), session(null), session(0),
      { ...session(0), pnl: '' as unknown as number },
      { ...session(0), pnl: 'abc' as unknown as number },
    ])
    // pertes 100, 120, 140 : moyenne 120 · ratio 1,17 → 96
    expect(r.axes.find(a => a.key === 'risk')!.score).toBe(96)
    for (const a of r.axes) if (a.score != null) expect(Number.isFinite(a.score)).toBe(true)
    expect(Number.isFinite(r.score as number)).toBe(true)
  })
})

describe('ATP Score — axes en attente (les 7 axes)', () => {
  it('chaque axe sans note a une raison ; chaque axe noté n’en a pas ; toutes les notes entre 0 et 100', () => {
    const cases: TradingSession[][] = [
      [],
      [session(100)],
      [session(100), session(-50), session(80, '2026-11-03')],
      [-100, -120, -140, 200, 300].map((p, i) => session(p, `2026-11-0${i + 1}`)),
    ]
    for (const ss of cases) {
      for (const a of atpScore(ss, []).axes) {
        if (a.score == null) expect(a.pending, a.key).toBeTruthy()
        else {
          expect(a.pending, a.key).toBeNull()
          expect(a.score).toBeGreaterThanOrEqual(0)
          expect(a.score).toBeLessThanOrEqual(100)
        }
      }
    }
  })

  it('un axe en attente ne fait pas baisser le score global', () => {
    // Win Rate, PF, Régularité notés ; Risque en attente (2 pertes).
    const days = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05']
    const r = atpScore([session(300, days[0]), session(-100, days[1]), session(200, days[2]), session(-100, days[3])])
    const noted = r.axes.filter(a => a.score != null)
    expect(r.axes.find(a => a.key === 'risk')!.score).toBeNull()
    expect(r.validCount).toBe(noted.length)
    expect(r.score).toBe(Math.round(noted.reduce((s, a) => s + (a.score as number), 0) / noted.length))
  })

  it('R moyen négatif → 0, jamais une note négative', () => {
    const setup = JSON.stringify({ r_value: -1 })
    const r = atpScore([1, 2, 3].map(i => session(-50 * i, `2026-11-0${i}`, setup)))
    expect(r.axes.find(a => a.key === 'rr')!.score).toBe(0)
  })

  it('7 axes dans un ordre stable, libellé et valeur portés par le même objet', () => {
    const r = atpScore([-100, -120, -140, 200, 300].map(p => session(p)))
    expect(r.axes.map(a => a.key)).toEqual(['winrate', 'pf', 'plan', 'consistency', 'rr', 'risk', 'prep'])
    expect(r.axes.find(a => a.key === 'risk')!.label).toBe('Gestion risque')
    expect(r.axes.find(a => a.key === 'prep')!.label).toBe('Préparation')
  })
})

describe('ATP Score — mention « Provisoire » sous 5 axes notés', () => {
  const s = (pnl: number, day: string, setup: string | null = null) => session(pnl, day, setup)
  // Win Rate, PF, Régularité notés ; + Risque avec 3 pertes ; + Plan avec plan_score.
  const base = [s(300, '2026-11-02'), s(-100, '2026-11-03'), s(200, '2026-11-04'), s(-100, '2026-11-05')]
  const withRisk = [...base, s(-120, '2026-11-06'), s(400, '2026-11-09')]
  const planSetup = JSON.stringify({ plan_score: 8 })
  const withPlan = withRisk.map(x => ({ ...x, setup: planSetup }))

  it('4 axes notés → Provisoire, ton neutre', () => {
    const r = atpScore(withRisk)
    expect(r.validCount).toBe(4)
    expect(atpScoreDisplay(r)).toEqual({ label: 'Provisoire', tone: 'neutral', provisional: true })
    expect(r.score).not.toBeNull() // le score reste calculé
  })

  it('5 axes notés → mention normale', () => {
    const r = atpScore(withPlan)
    expect(r.validCount).toBe(5)
    const d = atpScoreDisplay(r)
    expect(d.provisional).toBe(false)
    expect(d.label).toBe(r.label)
    expect(d.tone).toBe(r.tone)
  })

  it('3 axes notés → Provisoire', () => {
    expect(atpScoreDisplay(atpScore(base)).label).toBe('Provisoire')
  })
})
