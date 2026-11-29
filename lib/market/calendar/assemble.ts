/**
 * Assemblage des événements du calendrier côté serveur (pages Calendrier,
 * Sessions, Vue d'ensemble, Récap, Actus) :
 * - publications et adjudications stockées (FRED, BEA, TreasuryDirect),
 *   intitulé, impact et chiffre repris du catalogue courant (releases.ts) ;
 * - publications à date calculée (scheduled.ts) : privées (heure
 *   seulement) et stocks EIA, avec les corrections de l'admin ;
 * - FOMC (table officielle), fériés (table du code + confirmations de
 *   l'admin), agenda saisi par l'admin.
 * À appeler après requireMarketsViewer().
 */
import { addDays } from '@/lib/time'
import { agendaEvents, dedupe, fomcEvents, holidayEvents, type CalendarEvent } from '@/lib/market/calendar/events'
import { RELEASE_BY_ID } from '@/lib/market/calendar/releases'
import { scheduledEvents, type ScheduledOverride } from '@/lib/market/calendar/scheduled'
import { readAgenda, readCalendar, readHolidayConfirmations } from '@/lib/market/read'
import { MARKET_SPECIAL_DAYS, applyConfirmations, type MarketSpecialDay } from '@/lib/terminal/market-holidays'

export interface AssembledCalendar {
  events: CalendarEvent[]
  /** Jours spéciaux avec les confirmations CME de l'admin. */
  specialDays: MarketSpecialDay[]
  /** Au moins une source illisible (tables absentes, réseau). */
  degraded: boolean
}

const NFP_RELEASE = 50
const UMICH_RELEASE = 91

/** Publication stockée → catalogue courant (intitulé, impact, chiffres) ; null = dates seulement. */
export function refreshStored(e: CalendarEvent): CalendarEvent | null {
  const m = /^release:(\d+):/.exec(e.id)
  const def = m ? RELEASE_BY_ID.get(Number(m[1])) : undefined
  if (!def) return e
  if (def.datesOnly) return null
  return { ...e, title: def.title, agency: def.agency, impact: def.impact, figure: def.figure }
}

/** Événements dont la date à New York est dans [from − 1 j ; to + 1 j] (marge de fuseau). */
export async function assembleCalendar(from: string, to: string): Promise<AssembledCalendar> {
  const lo = addDays(from, -1)
  const hi = addDays(to, 1)
  // +3 jours : ADP (mercredi) se déduit du rapport sur l'emploi (vendredi).
  const [stored, agenda, confirmations] = await Promise.all([readCalendar(lo, addDays(hi, 3)), readAgenda(lo, addDays(hi, 10)), readHolidayConfirmations()])
  const specialDays = applyConfirmations(MARKET_SPECIAL_DAYS, confirmations.ok ? confirmations.data : [])
  const inRange = (e: CalendarEvent) => e.date >= lo && e.date <= hi
  const storedEvents = stored.ok ? stored.data : []
  const datesOf = (id: number) => storedEvents.filter(e => e.id.startsWith(`release:${id}:`)).map(e => e.date)
  const agendaItems = agenda.ok ? agenda.data : []
  const overrides: ScheduledOverride[] = agendaItems
    .filter(i => i.kind === 'release' && i.releaseCode)
    .map(i => ({ id: i.id, code: i.releaseCode!, date: i.date, timeEt: i.timeEt }))
  const events = dedupe([
    ...storedEvents.map(refreshStored).filter((e): e is CalendarEvent => e !== null).filter(inRange),
    ...scheduledEvents({
      from: lo, to: hi,
      nyseClosed: new Set(specialDays.filter(d => d.nyse === 'closed').map(d => d.date)),
      nfpDates: datesOf(NFP_RELEASE), umichFinalDates: datesOf(UMICH_RELEASE), overrides,
    }),
    ...fomcEvents().filter(inRange),
    ...holidayEvents(specialDays).filter(inRange),
    ...agendaEvents(agendaItems).filter(inRange),
  ])
  return { events, specialDays, degraded: !stored.ok || !agenda.ok || !confirmations.ok }
}
