/**
 * Stocks de pétrole de l'EIA (Weekly Petroleum Status Report) : tableau 1
 * publié en fichier CSV ouvert par l'EIA (données publiques du
 * gouvernement fédéral, sans clé). On lit la variation sur une semaine
 * des stocks commerciaux de brut (hors réserve stratégique), en millions
 * de barils. Pur pour l'analyse (eia.test.ts) ; lecture côté serveur.
 */
import type { PublishedFigure } from '@/lib/market/calendar/figure'

export const EIA_TABLE1_URL = 'https://ir.eia.gov/wpsr/table1.csv'
export const EIA_SCHEDULE_URL = 'https://www.eia.gov/petroleum/supply/weekly/schedule.php'

export interface EiaCrude { weekEnding: string; level: number; previousLevel: number }

function csvCells(line: string): string[] {
  return [...line.matchAll(/"([^"]*)"|([^,]+)/g)].map(m => (m[1] ?? m[2] ?? '').trim())
}

/** « 11/20/26 » → « 2026-11-20 ». */
function usDate(v: string): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(v)
  if (!m) return null
  const y = m[3].length === 2 ? `20${m[3]}` : m[3]
  return `${y}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`
}

export function parseEiaTable1(csv: string): EiaCrude {
  const lines = csv.replace(/\r/g, '').split('\n').filter(Boolean)
  const head = csvCells(lines[0] ?? '')
  const weekEnding = usDate(head[1] ?? '')
  const row = lines.map(csvCells).find(c => /^Commercial \(Excluding SPR\)$/i.test(c[0] ?? ''))
  const level = Number(row?.[1])
  const previousLevel = Number(row?.[2])
  if (!weekEnding || !row || !Number.isFinite(level) || !Number.isFinite(previousLevel)) throw new Error('Fichier EIA inattendu')
  return { weekEnding, level, previousLevel }
}

/**
 * Chiffre de la publication du `releaseDate` : publié si la semaine du
 * fichier se termine dans les 8 jours qui précèdent (vendredi précédent),
 * sinon « en attente ». Pas de « précédent » (absent du fichier).
 */
export function eiaFigure(d: EiaCrude, releaseDate: string): PublishedFigure {
  const days = (Date.parse(`${releaseDate}T00:00:00Z`) - Date.parse(`${d.weekEnding}T00:00:00Z`)) / 86_400_000
  if (days < 1 || days > 8) return { status: 'pending' }
  return { status: 'published', actual: d.level - d.previousLevel, previous: null, period: d.weekEnding }
}

export async function fetchEiaTable1(): Promise<EiaCrude> {
  const res = await fetch(EIA_TABLE1_URL, { cache: 'no-store', signal: AbortSignal.timeout(15_000), headers: { 'User-Agent': 'ATP-Terminal/1.0' } })
  if (!res.ok) throw new Error(`EIA : HTTP ${res.status}`)
  return parseEiaTable1(await res.text())
}
