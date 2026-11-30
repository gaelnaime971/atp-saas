import { describe, expect, it } from 'vitest'
import { zonedTimeToUtc } from '@/lib/time'
import { createChartSim, formatSimPrice, INITIAL_LAST_PRICE, SIM_CANDLES, SIM_HI, SIM_LO } from './chart-sim'
import { formatCountdown, usMarketView } from './us-market'

const ny = (date: string, time: string) => zonedTimeToUtc(date, time, 'America/New_York').getTime()

describe('graphique fictif de /login', () => {
  it('graine fixe : deux simulations donnent les mêmes bougies', () => {
    const a = createChartSim()
    const b = createChartSim()
    for (let i = 0; i < 100; i++) { a.advance(); b.advance() }
    expect(a.candles).toEqual(b.candles)
    expect(createChartSim().candles.at(-1)!.c).toBe(INITIAL_LAST_PRICE)
  })
  it('64 bougies, prix dans les bornes, au quart de point', () => {
    const sim = createChartSim()
    for (let i = 0; i < 2000; i++) sim.advance()
    expect(sim.candles).toHaveLength(SIM_CANDLES)
    for (const c of sim.candles) {
      expect(c.l).toBeGreaterThanOrEqual(SIM_LO)
      expect(c.h).toBeLessThanOrEqual(SIM_HI)
      expect((c.c * 4) % 1).toBe(0)
    }
  })
  it('format du prix', () => {
    expect(formatSimPrice(21444)).toBe('21 444,00')
    expect(formatSimPrice(21438.75)).toBe('21 438,75')
  })
})

describe('marché US de /login (sessions du Terminal)', () => {
  it('ouvert en séance : compte à rebours jusqu’à la clôture', () => {
    const v = usMarketView(ny('2026-12-01', '15:00'))
    expect(v).toEqual({ open: true, label: 'CLÔTURE US DANS', countdown: '01:00:00' })
  })
  it('fermé avant l’ouverture', () => {
    const v = usMarketView(ny('2026-12-01', '08:05'))
    expect(v).toEqual({ open: false, label: 'OUVERTURE US DANS', countdown: '01:25:00' })
  })
  it('week-end : ouverture du lundi, au format jours', () => {
    expect(usMarketView(ny('2026-12-05', '09:30')).countdown).toBe('2 j 00 h 00')
  })
  it('férié (Noël) et clôture anticipée (veille de Noël) respectés', () => {
    expect(usMarketView(ny('2026-12-25', '11:00')).open).toBe(false)
    expect(usMarketView(ny('2026-12-24', '13:30')).open).toBe(false)
    expect(usMarketView(ny('2026-12-24', '12:00')).countdown).toBe('01:00:00')
  })
  it('format du compte à rebours', () => {
    expect(formatCountdown(5_087_000)).toBe('01:24:47')
    expect(formatCountdown(-1)).toBe('00:00:00')
  })
})
