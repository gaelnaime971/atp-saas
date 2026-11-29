/**
 * Publications à date calculée (pur, testé dans scheduled.test.ts).
 *
 * 1. Publications PRIVÉES (chiffres sous licence) : seule l'heure est
 *    publique. On affiche l'événement, son impact et, s'il est fort, la
 *    fenêtre ATP ; JAMAIS le chiffre ni de consensus.
 * 2. Stocks de pétrole EIA (chiffre public, fichier officiel de l'EIA).
 *
 * Dates : règle officielle de l'organisme, exceptions publiées, puis
 * corrections saisies par l'admin dans Agenda Terminal (une correction
 * remplace l'occurrence calculée la plus proche à ±10 jours, sinon elle
 * ajoute une occurrence). Heures : New York. Jours ouvrés : jours de
 * semaine où le NYSE est ouvert.
 */
import { addDays, parseDateKey, weekdayOf, zonedTimeToUtc, MARKET_ZONES } from '@/lib/time'
import type { CalendarEvent } from '@/lib/market/calendar/events'
import type { FigureDef, Impact } from '@/lib/market/calendar/releases'

const ET = MARKET_ZONES.newYork

export type ScheduledCode =
  | 'ism_mfg' | 'ism_svc' | 'adp' | 'spg_mfg' | 'spg_svc' | 'chicago_pmi' | 'cb_confidence'
  | 'umich_prelim' | 'umich_final' | 'eia_crude'

export interface ScheduledDef {
  code: ScheduledCode
  title: string
  agency: string
  /** Heure habituelle à New York. */
  timeEt: string
  impact: Impact
  /** Chiffre sous licence : jamais affiché. */
  licensed: boolean
  /** Règle de date, en clair (page Calendrier, Agenda Terminal, rapport). */
  rule: string
  /** Calendrier officiel de l'organisme. */
  calendarUrl: string
  figure?: FigureDef
}

export const SCHEDULED: ScheduledDef[] = [
  { code: 'ism_mfg', title: 'ISM manufacturier', agency: 'ISM', timeEt: '10:00', impact: 'high', licensed: true,
    rule: '1er jour ouvré du mois, 10:00 à New York', calendarUrl: 'https://www.ismworld.org/supply-management-news-and-reports/reports/rob-report-calendar/' },
  { code: 'ism_svc', title: 'ISM services', agency: 'ISM', timeEt: '10:00', impact: 'high', licensed: true,
    rule: '3e jour ouvré du mois, 10:00 à New York', calendarUrl: 'https://www.ismworld.org/supply-management-news-and-reports/reports/rob-report-calendar/' },
  { code: 'adp', title: 'Emploi privé ADP', agency: 'ADP', timeEt: '08:15', impact: 'medium', licensed: true,
    rule: 'mercredi de la semaine du rapport sur l’emploi (BLS), 8:15 à New York', calendarUrl: 'https://adpemploymentreport.com/' },
  { code: 'spg_mfg', title: 'PMI manufacturier S&P Global (définitif)', agency: 'S&P Global', timeEt: '09:45', impact: 'low', licensed: true,
    rule: '1er jour ouvré du mois, 9:45 à New York', calendarUrl: 'https://www.pmi.spglobal.com/Public/Release/ReleaseDates' },
  { code: 'spg_svc', title: 'PMI services S&P Global (définitif)', agency: 'S&P Global', timeEt: '09:45', impact: 'low', licensed: true,
    rule: '3e jour ouvré du mois, 9:45 à New York', calendarUrl: 'https://www.pmi.spglobal.com/Public/Release/ReleaseDates' },
  { code: 'chicago_pmi', title: 'PMI de Chicago', agency: 'ISM-Chicago / MNI', timeEt: '09:45', impact: 'low', licensed: true,
    rule: 'dernier jour ouvré du mois, 9:45 à New York', calendarUrl: 'https://www.mni-indicators.com/' },
  { code: 'cb_confidence', title: 'Confiance des consommateurs (Conference Board)', agency: 'Conference Board', timeEt: '10:00', impact: 'medium', licensed: true,
    rule: 'dernier mardi du mois, 10:00 à New York (exceptions publiées)', calendarUrl: 'https://www.conference-board.org/topics/consumer-confidence' },
  { code: 'umich_prelim', title: 'Confiance des consommateurs (Univ. du Michigan, provisoire)', agency: 'Université du Michigan', timeEt: '10:00', impact: 'medium', licensed: true,
    rule: '2 semaines avant le définitif, 10:00 à New York', calendarUrl: 'https://www.sca.isr.umich.edu/' },
  { code: 'umich_final', title: 'Confiance des consommateurs (Univ. du Michigan, définitif)', agency: 'Université du Michigan', timeEt: '10:00', impact: 'medium', licensed: true,
    rule: 'date du calendrier officiel (via FRED), 10:00 à New York', calendarUrl: 'https://www.sca.isr.umich.edu/' },
  { code: 'eia_crude', title: 'Stocks de pétrole (EIA)', agency: 'EIA', timeEt: '10:30', impact: 'low', licensed: false,
    rule: 'mercredi 10:30 à New York ; jeudi 12:00 après un lundi férié (calendrier EIA)', calendarUrl: 'https://www.eia.gov/petroleum/supply/weekly/schedule.php',
    figure: { series: 'EIA:crude_commercial', transform: 'change_mb', label: 'stocks commerciaux de brut, sur une semaine' } },
]

export const SCHEDULED_BY_CODE = new Map(SCHEDULED.map(d => [d.code, d]))
export const isScheduledCode = (v: unknown): v is ScheduledCode => typeof v === 'string' && SCHEDULED_BY_CODE.has(v as ScheduledCode)

/**
 * Exceptions publiées par l'organisme (date et heure), relevées à la main
 * le 29/11/2026 :
 * - Conference Board : « The next release is Tuesday, December 22nd at
 *   10 AM ET » (conference-board.org, mis à jour le 24/11/2026) ;
 * - EIA : tableau « alternate release dates » de schedule.php (jeudi 12:00
 *   après un lundi férié ; aucun changement en décembre 2026).
 */
export const OFFICIAL_EXCEPTIONS: { code: ScheduledCode; ruleDate: string; date: string; timeEt: string }[] = [
  { code: 'cb_confidence', ruleDate: '2026-12-29', date: '2026-12-22', timeEt: '10:00' },
  { code: 'eia_crude', ruleDate: '2027-01-20', date: '2027-01-21', timeEt: '12:00' },
  { code: 'eia_crude', ruleDate: '2027-02-17', date: '2027-02-18', timeEt: '12:00' },
  { code: 'eia_crude', ruleDate: '2027-06-02', date: '2027-06-03', timeEt: '12:00' },
  { code: 'eia_crude', ruleDate: '2027-07-07', date: '2027-07-08', timeEt: '12:00' },
  { code: 'eia_crude', ruleDate: '2027-09-08', date: '2027-09-09', timeEt: '12:00' },
  { code: 'eia_crude', ruleDate: '2027-10-13', date: '2027-10-14', timeEt: '12:00' },
]

// ─── Jours ouvrés ───────────────────────────────────────────────

export function isBusinessDay(day: string, nyseClosed: ReadonlySet<string>): boolean {
  const w = weekdayOf(day)
  return w !== 0 && w !== 6 && !nyseClosed.has(day)
}

const monthKey = (day: string) => day.slice(0, 7)
const firstOfMonth = (y: number, m: number) => `${y}-${String(m).padStart(2, '0')}-01`

/** n-ième jour ouvré du mois (1 = premier). */
export function nthBusinessDay(year: number, month: number, n: number, nyseClosed: ReadonlySet<string>): string {
  let d = firstOfMonth(year, month)
  let k = 0
  for (;;) {
    if (isBusinessDay(d, nyseClosed) && ++k === n) return d
    d = addDays(d, 1)
  }
}

export function lastBusinessDay(year: number, month: number, nyseClosed: ReadonlySet<string>): string {
  let d = addDays(month === 12 ? firstOfMonth(year + 1, 1) : firstOfMonth(year, month + 1), -1)
  while (!isBusinessDay(d, nyseClosed)) d = addDays(d, -1)
  return d
}

export function lastWeekdayOfMonth(year: number, month: number, weekday: number): string {
  let d = addDays(month === 12 ? firstOfMonth(year + 1, 1) : firstOfMonth(year, month + 1), -1)
  while (weekdayOf(d) !== weekday) d = addDays(d, -1)
  return d
}

/** ADP : mercredi de la semaine du rapport sur l'emploi ; si celui-ci tombe avant jeudi, la veille ouvrée. */
export function adpDate(nfpDate: string, nyseClosed: ReadonlySet<string>): string {
  const w = weekdayOf(nfpDate)
  if (w >= 4) return addDays(nfpDate, 3 - w)
  let d = addDays(nfpDate, -1)
  while (!isBusinessDay(d, nyseClosed)) d = addDays(d, -1)
  return d
}

/** EIA : chaque mercredi (les exceptions publiées déplacent la date). */
function wednesdays(from: string, to: string): string[] {
  const out: string[] = []
  let d = addDays(from, (3 - weekdayOf(from) + 7) % 7)
  while (d <= to) { out.push(d); d = addDays(d, 7) }
  return out
}

// ─── Événements ─────────────────────────────────────────────────

export interface ScheduledInputs {
  /** Bornes (dates à New York). */
  from: string
  to: string
  /** Jours de fermeture du NYSE. */
  nyseClosed: ReadonlySet<string>
  /** Dates du rapport sur l'emploi (BLS, via FRED). */
  nfpDates: readonly string[]
  /** Dates du sondage définitif de l'Université du Michigan (via FRED). */
  umichFinalDates: readonly string[]
  /** Corrections et ajouts de l'admin (Agenda Terminal). */
  overrides: readonly ScheduledOverride[]
}

export interface ScheduledOverride { id: string; code: ScheduledCode; date: string; timeEt: string | null }

const etAt = (date: string, time: string) => zonedTimeToUtc(date, time, ET).getTime()

export function scheduledEvent(def: ScheduledDef, date: string, timeEt = def.timeEt, detail?: string, timeOfficial = true): CalendarEvent {
  return {
    id: `sched:${def.code}:${date}`, kind: 'release', title: def.title, agency: def.agency,
    detail, at: etAt(date, timeEt), date, impact: def.impact, timeOfficial,
    licensed: def.licensed || undefined, scheduledCode: def.code, figure: def.figure,
  }
}

/** Dates calculées par la règle, avant exceptions et corrections. */
export function ruleDates(code: ScheduledCode, i: ScheduledInputs): string[] {
  const out: string[] = []
  const lo = addDays(i.from, -40)
  const hi = addDays(i.to, 40)
  const { year: y0, month: m0 } = parseDateKey(lo)
  const months: [number, number][] = []
  for (let y = y0, m = m0; `${y}-${String(m).padStart(2, '0')}` <= monthKey(hi); m === 12 ? (y++, m = 1) : m++) months.push([y, m])
  for (const [y, m] of months) {
    if (code === 'ism_mfg' || code === 'spg_mfg') out.push(nthBusinessDay(y, m, 1, i.nyseClosed))
    else if (code === 'ism_svc' || code === 'spg_svc') out.push(nthBusinessDay(y, m, 3, i.nyseClosed))
    else if (code === 'chicago_pmi') out.push(lastBusinessDay(y, m, i.nyseClosed))
    else if (code === 'cb_confidence') out.push(lastWeekdayOfMonth(y, m, 2))
  }
  if (code === 'adp') out.push(...i.nfpDates.map(d => adpDate(d, i.nyseClosed)))
  if (code === 'umich_final') out.push(...i.umichFinalDates)
  if (code === 'umich_prelim') out.push(...i.umichFinalDates.map(d => addDays(d, -14)))
  if (code === 'eia_crude') out.push(...wednesdays(lo, hi))
  return [...new Set(out)].sort()
}

const dayDistance = (a: string, b: string) => Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000

/** Toutes les publications à date calculée de [from ; to] : règle → exceptions publiées → corrections de l'admin. */
export function scheduledEvents(i: ScheduledInputs): CalendarEvent[] {
  const out: CalendarEvent[] = []
  for (const def of SCHEDULED) {
    let occ = ruleDates(def.code, i).map(date => ({ date, timeEt: def.timeEt, detail: undefined as string | undefined, official: def.code !== 'umich_prelim' }))
    for (const x of OFFICIAL_EXCEPTIONS.filter(e => e.code === def.code)) {
      const o = occ.find(o => o.date === x.ruleDate)
      if (o) { o.date = x.date; o.timeEt = x.timeEt; o.official = true }
    }
    for (const ov of i.overrides.filter(o => o.code === def.code)) {
      const near = occ.filter(o => dayDistance(o.date, ov.date) <= 10).sort((a, b) => dayDistance(a.date, ov.date) - dayDistance(b.date, ov.date))[0]
      const fixed = { date: ov.date, timeEt: ov.timeEt ?? def.timeEt, detail: 'date saisie par ATP', official: true }
      if (near) Object.assign(near, fixed)
      else occ.push(fixed)
    }
    occ = occ.filter(o => o.date >= i.from && o.date <= i.to)
    const seen = new Set<string>()
    for (const o of occ.sort((a, b) => a.date.localeCompare(b.date))) {
      if (seen.has(o.date)) continue
      seen.add(o.date)
      out.push(scheduledEvent(def, o.date, o.timeEt, o.detail, o.official))
    }
  }
  return out
}
