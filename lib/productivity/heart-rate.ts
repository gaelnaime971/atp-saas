/**
 * Cœur en direct : lecture de la mesure Bluetooth standard « Heart Rate
 * Measurement » (service 0x180D, caractéristique 0x2A37), et séries pour
 * la carte Corps. Rien n'est enregistré en base.
 */

import type { HeartSample } from './body'

/**
 * Fréquence en bpm d'une mesure Heart Rate. Octet 0 = drapeaux ; bit 0 à 1 :
 * valeur sur 16 bits (petit-boutiste), sinon sur 8 bits. null si illisible.
 */
export function parseHeartRate(view: DataView): number | null {
  if (view.byteLength < 2) return null
  const flags = view.getUint8(0)
  if (flags & 0x01) {
    if (view.byteLength < 3) return null
    const v = view.getUint16(1, true)
    return v > 0 ? v : null
  }
  const v = view.getUint8(1)
  return v > 0 ? v : null
}

/** Une mesure reçue : instant (ms) et bpm. */
export interface LiveSample {
  ms: number
  bpm: number
}

/** Mesures converties en secondes de la journée (pour heartAlert). */
export function toDaySamples(samples: readonly LiveSample[], nowMs: number, nowSec: number): HeartSample[] {
  return samples.map(x => ({ t: nowSec - (nowMs - x.ms) / 1000, bpm: x.bpm }))
}

/**
 * Série régulière pour la courbe : `n` points, un toutes les `stepSec`
 * secondes jusqu'à maintenant. Chaque point prend la dernière mesure connue
 * (ou la première, avant elle). Vide sans mesure.
 */
export function heartSeries(samples: readonly LiveSample[], nowMs: number, n: number, stepSec: number): number[] {
  if (!samples.length) return []
  const out: number[] = []
  let j = 0
  for (let i = 0; i < n; i++) {
    const at = nowMs - (n - 1 - i) * stepSec * 1000
    while (j + 1 < samples.length && samples[j + 1].ms <= at) j++
    out.push(samples[j].bpm)
  }
  return out
}

/** Dernière mesure à ou avant l'instant donné (ms). */
export function heartAt(samples: readonly LiveSample[], ms: number): number | null {
  let v: number | null = null
  for (const x of samples) {
    if (x.ms > ms) break
    v = x.bpm
  }
  return v ?? samples[0]?.bpm ?? null
}

/** Moyenne et pic entre deux instants (ms), pour le résumé de la session. */
export function heartSummary(samples: readonly LiveSample[], fromMs: number, toMs: number): { avg: number; peak: number; peakMs: number } | null {
  const w = samples.filter(x => x.ms >= fromMs && x.ms <= toMs)
  if (!w.length) return null
  let peak = w[0]
  for (const x of w) if (x.bpm > peak.bpm) peak = x
  return { avg: Math.round(w.reduce((a, x) => a + x.bpm, 0) / w.length), peak: peak.bpm, peakMs: peak.ms }
}
