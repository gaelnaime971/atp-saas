/**
 * Heure de la page Productivité : vraie heure, dans le fuseau de l'admin.
 *
 * L'ouverture US n'est jamais écrite en dur : on part de 9:30 à New York
 * et on la convertit dans le fuseau de l'admin (America/Guadeloupe, UTC-4
 * toute l'année). Résultat : 10:30 en hiver (New York en UTC-5), 9:30 en
 * été (New York en UTC-4). Même chose pour la clôture de 16:00.
 */

import { usEarlyClose, usHoliday } from './us-market-calendar'

export const HOME_TZ = 'America/Guadeloupe'
export const MARKET_TZ = 'America/New_York'
export const PARIS_TZ = 'Europe/Paris'

/** Ouverture et clôture du marché US, en minutes dans la journée de New York. */
export const US_OPEN_NY = 9 * 60 + 30
export const US_CLOSE_NY = 16 * 60
/** Durée de la session de l'admin après l'ouverture, en minutes. */
export const SESSION_MINUTES = 120

export interface ZonedParts {
  y: number
  m: number   // 1-12
  d: number
  h: number
  mi: number
  s: number
  /** 0 = dimanche … 6 = samedi */
  weekday: number
}

export interface CalendarDay {
  y: number
  m: number
  d: number
}

const fmtCache = new Map<string, Intl.DateTimeFormat>()
function formatter(tz: string): Intl.DateTimeFormat {
  let f = fmtCache.get(tz)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23',
      year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric',
    })
    fmtCache.set(tz, f)
  }
  return f
}

/** Date et heure murale d'un instant dans un fuseau. */
export function zonedParts(instant: Date, tz: string): ZonedParts {
  const parts: Record<string, number> = {}
  for (const p of formatter(tz).formatToParts(instant)) {
    if (p.type !== 'literal') parts[p.type] = Number(p.value)
  }
  const y = parts.year, m = parts.month, d = parts.day
  return {
    y, m, d,
    h: parts.hour % 24, mi: parts.minute, s: parts.second,
    weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay(),
  }
}

/** Décalage du fuseau (heure murale − UTC), en minutes, à cet instant. */
function offsetMinutes(instant: Date, tz: string): number {
  const p = zonedParts(instant, tz)
  const wall = Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s)
  return Math.round((wall - Math.floor(instant.getTime() / 1000) * 1000) / 60000)
}

/** Instant correspondant à une heure murale dans un fuseau. */
export function zonedToInstant(day: CalendarDay, minutes: number, tz: string): Date {
  const wall = Date.UTC(day.y, day.m - 1, day.d, 0, minutes)
  let t = wall - offsetMinutes(new Date(wall), tz) * 60000
  // 2e passe : corrige si le changement d'heure tombe entre les deux.
  t = wall - offsetMinutes(new Date(t), tz) * 60000
  return new Date(t)
}

export function addDays(day: CalendarDay, n: number): CalendarDay {
  const t = new Date(Date.UTC(day.y, day.m - 1, day.d + n))
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}

export function weekdayOf(day: CalendarDay): number {
  return new Date(Date.UTC(day.y, day.m - 1, day.d)).getUTCDay()
}

export function dayKey(day: CalendarDay): string {
  return `${day.y}-${String(day.m).padStart(2, '0')}-${String(day.d).padStart(2, '0')}`
}

/** Lundi à vendredi, fériés compris. */
export function isWeekday(day: CalendarDay): boolean {
  const w = weekdayOf(day)
  return w >= 1 && w <= 5
}

/** Jour de bourse US : lundi à vendredi, hors jours fériés NYSE (us-market-calendar.ts). */
export function isTradingDay(day: CalendarDay): boolean {
  return isWeekday(day) && !usHoliday(day)
}

/** Minutes dans la journée de `homeTz` d'une heure murale de New York, le même jour. */
function nyToHomeMinutes(day: CalendarDay, nyMinutes: number, homeTz: string): number {
  const p = zonedParts(zonedToInstant(day, nyMinutes, MARKET_TZ), homeTz)
  return p.h * 60 + p.mi
}

export interface MarketTimes {
  /** Ouverture US en minutes dans la journée de l'admin (ex. 630 = 10:30). */
  open: number
  /** Clôture US (16:00 New York, ou 13:00 un jour de clôture anticipée) en minutes dans la journée de l'admin. */
  close: number
  /** Vrai un jour de clôture anticipée du NYSE. */
  earlyClose: boolean
  /** Fin de la session de l'admin (ouverture + 2 h, jamais après la clôture). */
  sessionEnd: number
}

export function usMarketTimes(day: CalendarDay, homeTz: string = HOME_TZ): MarketTimes {
  const open = nyToHomeMinutes(day, US_OPEN_NY, homeTz)
  const early = usEarlyClose(day)
  const close = nyToHomeMinutes(day, early ?? US_CLOSE_NY, homeTz)
  return {
    open,
    close,
    earlyClose: early !== null,
    sessionEnd: Math.min(open + SESSION_MINUTES, close),
  }
}

/** Prochain jour de bourse strictement après `day`. */
export function nextTradingDay(day: CalendarDay): CalendarDay {
  let d = addDays(day, 1)
  while (!isTradingDay(d)) d = addDays(d, 1)
  return d
}
