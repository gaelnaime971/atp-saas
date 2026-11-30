/**
 * Bandeau « Agenda ATP » de la page d'accueil publique : données que le
 * Terminal a déjà, lues côté serveur avec ses fonctions de lecture
 * (clé service, aucune règle d'accès modifiée) :
 * - prochaines annonces à fort impact et leur fenêtre ATP (calendrier) ;
 * - prochaines décisions de la Fed, de la BCE et de la BoJ ;
 * - score du sentiment de risque ATP (séries FRED + COT) ;
 * - une position extrême du COT (CFTC).
 * Une donnée absente n'apparaît pas. Heures de Paris. La page est
 * régénérée au plus toutes les heures (revalidate de app/(site)/page.tsx).
 */
import { assembleCalendar } from '@/lib/market/calendar/assemble'
import { upcomingHigh, atpWindowText } from '@/lib/market/overview/briefing'
import { BANKS, nextMeeting, type BankCode } from '@/lib/market/central-banks'
import { decisionCountdown } from '@/lib/market/countdown'
import { readCot, readSeries } from '@/lib/market/read'
import { COT_MARKETS, FRED_EXCLUDED } from '@/lib/market/catalog'
import { COT_CATEGORIES, cotSnapshot, marketRows, percentileReading } from '@/lib/market/cot'
import { SENTIMENT_COMPONENTS, SENTIMENT_FRED_CODES, SENTIMENT_YEARS, buildSentimentInputs, sentimentAt, type SentimentZone } from '@/lib/market/sentiment'
import { minusYears } from '@/lib/market/stats'
import { addDays, dateKey, formatTime, zonedTimeToUtc } from '@/lib/time'

export const SITE_TZ = 'Europe/Paris'

export interface AgendaEntry {
  key: string
  /** Libellé or (date et heure, ou rubrique). */
  label: string
  title: string
  note?: string
  /** Instant de l'événement : masqué côté client une fois passé. */
  at?: number
}

export interface SiteAgenda {
  entries: AgendaEntry[]
  /** Au moins une donnée vient de FRED (mention obligatoire en pied de page). */
  usesFred: boolean
  usesCftc: boolean
}

const MONTHS = ['JANV', 'FÉVR', 'MARS', 'AVR', 'MAI', 'JUIN', 'JUIL', 'AOÛT', 'SEPT', 'OCT', 'NOV', 'DÉC']
const DAYS = ['DIM.', 'LUN.', 'MAR.', 'MER.', 'JEU.', 'VEN.', 'SAM.']

/** « VEN. 4 DÉC » (date civile AAAA-MM-JJ). */
export function dayLabel(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return `${DAYS[w]} ${d} ${MONTHS[m - 1]}`
}

const BANK_TITLE: Record<BankCode, string> = { FED: 'Décision de la Fed', ECB: 'Décision de la BCE', BOJ: 'Décision de la BoJ' }
const ZONE_SHORT: Record<SentimentZone, string> = { aversion: 'aversion', neutre: 'neutre', appetit: 'appétit' }

export async function siteAgenda(now = Date.now()): Promise<SiteAgenda> {
  const tz = SITE_TZ
  const etToday = dateKey(now, 'America/New_York')
  const today = new Date(now).toISOString().slice(0, 10)
  const entries: AgendaEntry[] = []
  let usesFred = false
  let usesCftc = false

  // ─── Annonces fortes (hors Fed, reprise avec les banques centrales) ───
  try {
    const cal = await assembleCalendar(etToday, addDays(etToday, 14))
    const high = upcomingHigh(cal.events, now, 14).filter(e => e.kind !== 'fomc').slice(0, 3)
    for (const e of high) {
      const at = e.at as number
      entries.push({
        key: e.id, at,
        label: `${dayLabel(dateKey(at, tz))} · ${formatTime(at, tz)}`,
        title: e.title,
        note: `fenêtre ATP ${atpWindowText(at, tz)}`,
      })
    }
    // Dates des publications des agences US : via FRED.
    if (high.some(e => e.kind === 'release' && !e.licensed)) usesFred = true
  } catch {
    // calendrier illisible : rien
  }

  // ─── Banques centrales : prochaine décision de chacune ───
  const banks = (['FED', 'ECB', 'BOJ'] as BankCode[]).flatMap(code => {
    const b = BANKS[code]
    const m = nextMeeting(code, dateKey(now, b.zone))
    if (!m) return []
    const { at, day } = decisionCountdown(code, m, now, tz)
    const press = at !== null && b.pressTime ? zonedTimeToUtc(m.decisionDate, b.pressTime, b.zone).getTime() : null
    return [{
      key: `bank:${code}:${m.decisionDate}`,
      at: at ?? undefined,
      sort: at ?? zonedTimeToUtc(m.decisionDate, '12:00', b.zone).getTime(),
      label: at !== null ? `${dayLabel(day)} · ${formatTime(at, tz)}` : dayLabel(day),
      title: BANK_TITLE[code],
      note: press !== null ? `conférence à ${formatTime(press, tz)}` : at === null ? 'heure non fixée' : undefined,
    }]
  }).sort((a, b) => a.sort - b.sort)
  for (const b of banks) entries.push({ key: b.key, at: b.at, label: b.label, title: b.title, note: b.note })

  // ─── Sentiment de risque et COT ───
  try {
    const since = minusYears(today, SENTIMENT_YEARS + 2)
    const [series, cot] = await Promise.all([readSeries(SENTIMENT_FRED_CODES, since), readCot(since)])
    const cotRows = cot.ok ? cot.data : []
    if (series.ok) {
      const excluded = SENTIMENT_COMPONENTS.filter(c => FRED_EXCLUDED.some(x => c.source.includes(x.code))).map(c => c.id)
      const s = sentimentAt(buildSentimentInputs(series.data, cotRows), today, excluded)
      if (s.score !== null && s.zone) {
        entries.push({ key: 'sentiment', label: 'SENTIMENT DE RISQUE', title: `${Math.round(s.score)}/100`, note: ZONE_SHORT[s.zone] })
        usesFred = true
        if (cotRows.length) usesCftc = true
      }
    }
    const extreme = COT_MARKETS.flatMap(m => {
      const snap = cotSnapshot(marketRows(cotRows, m.code))
      return snap ? COT_CATEGORIES.flatMap(c => {
        const r = percentileReading(snap.categories[c.id].percentile)
        return r.extreme ? [{ market: m.code, category: c.label, reading: r.label }] : []
      }) : []
    })[0]
    if (extreme) {
      entries.push({ key: 'cot', label: `COT · ${extreme.market}`, title: extreme.category, note: extreme.reading.charAt(0).toLowerCase() + extreme.reading.slice(1) })
      usesCftc = true
    }
  } catch {
    // séries ou COT illisibles : rien
  }

  return { entries, usesFred, usesCftc }
}
