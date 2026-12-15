import { describe, it, expect } from 'vitest'
import { parseHeartRate, toDaySamples, heartSeries, heartAt, heartSummary } from './heart-rate'

const view = (...bytes: number[]) => new DataView(new Uint8Array(bytes).buffer)

describe('Cœur en direct · mesure Bluetooth Heart Rate', () => {
  it('format 8 bits (bit 0 des drapeaux à 0)', () => {
    expect(parseHeartRate(view(0x00, 72))).toBe(72)
    // Autres drapeaux (contact capteur, RR) sans effet sur le format.
    expect(parseHeartRate(view(0x16, 64, 0x10, 0x03))).toBe(64)
  })

  it('format 16 bits petit-boutiste (bit 0 à 1)', () => {
    expect(parseHeartRate(view(0x01, 0x48, 0x00))).toBe(72)
    expect(parseHeartRate(view(0x01, 0x2c, 0x01))).toBe(300)
  })

  it('mesure trop courte ou nulle : illisible', () => {
    expect(parseHeartRate(view(0x00))).toBeNull()
    expect(parseHeartRate(view(0x01, 0x48))).toBeNull()
    expect(parseHeartRate(view(0x00, 0))).toBeNull()
  })
})

describe('Cœur en direct · séries', () => {
  const t0 = 1_000_000
  const samples = [{ ms: t0, bpm: 60 }, { ms: t0 + 4000, bpm: 70 }, { ms: t0 + 8000, bpm: 90 }]

  it('convertit en secondes de la journée', () => {
    expect(toDaySamples(samples, t0 + 8000, 3600)).toEqual([{ t: 3592, bpm: 60 }, { t: 3596, bpm: 70 }, { t: 3600, bpm: 90 }])
  })

  it('série régulière : dernière mesure connue à chaque pas', () => {
    expect(heartSeries(samples, t0 + 8000, 5, 2)).toEqual([60, 60, 70, 70, 90])
    expect(heartSeries([], t0, 5, 2)).toEqual([])
  })

  it('valeur à un instant, résumé moyenne et pic', () => {
    expect(heartAt(samples, t0 + 5000)).toBe(70)
    expect(heartAt(samples, t0 - 1)).toBe(60)
    expect(heartSummary(samples, t0, t0 + 8000)).toEqual({ avg: 73, peak: 90, peakMs: t0 + 8000 })
    expect(heartSummary(samples, t0 + 9000, t0 + 10000)).toBeNull()
  })
})
