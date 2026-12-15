/**
 * Agenda Google de la page Productivité, côté navigateur : types échangés
 * avec /api/admin/calendar et placement des rendez-vous dans un jour.
 * Aucune adresse d'agenda ici : elle ne quitte jamais le serveur.
 */

import { zonedParts, dayKey } from './time'

/** Un rendez-vous (une occurrence, pour un événement récurrent). */
export interface CalEvent {
  id: string
  /** Index de l'agenda dans `calendars`. */
  cal: number
  title: string
  allDay: boolean
  /** Rendez-vous avec heure : instants ISO (UTC). */
  start: string
  end: string
  /** Journée entière : 'YYYY-MM-DD', fin exclue. */
  startDate: string | null
  endDate: string | null
  /** Lien de visio (Google Meet, Zoom, Teams), si le flux en donne un. */
  link: string | null
}

export type CalendarPayload =
  | { status: 'not-configured' }
  | { status: 'unavailable' }
  | {
      status: 'ok'
      fetchedAt: string
      /** Nom de chaque agenda (X-WR-CALNAME) ; ok = false si sa lecture a échoué. */
      calendars: { name: string | null; ok: boolean }[]
      events: CalEvent[]
    }

/** Rendez-vous avec heure, placé dans un jour : minutes depuis minuit (0-1440). */
export interface DayEvent {
  id: string
  cal: number
  title: string
  s: number
  e: number
  link: string | null
  /** Commencé la veille ou fini le lendemain. */
  clipped: boolean
}

export interface DayAllDay {
  id: string
  cal: number
  title: string
}

const wall = (instant: Date, tz: string) => {
  const p = zonedParts(instant, tz)
  return { day: dayKey(p), min: p.h * 60 + p.mi + p.s / 60 }
}

/**
 * Rendez-vous du jour `day` (fuseau `tz`) : ceux avec heure, coupés au jour
 * (un rendez-vous à cheval sur minuit apparaît sur les deux jours), et ceux
 * sur la journée entière (plusieurs jours compris).
 */
export function eventsOfDay(events: readonly CalEvent[], day: string, tz: string): { timed: DayEvent[]; allDay: DayAllDay[] } {
  const timed: DayEvent[] = []
  const allDay: DayAllDay[] = []
  for (const ev of events) {
    if (ev.allDay) {
      if (ev.startDate && ev.startDate <= day && (ev.endDate ?? ev.startDate) > day) {
        allDay.push({ id: ev.id, cal: ev.cal, title: ev.title })
      } else if (ev.startDate === day && !ev.endDate) {
        allDay.push({ id: ev.id, cal: ev.cal, title: ev.title })
      }
      continue
    }
    const a = new Date(ev.start)
    const b = new Date(ev.end)
    const A = wall(a, tz)
    const B = wall(b, tz)
    if (b.getTime() <= a.getTime()) {
      // Sans durée : un repère de 15 min sur la frise.
      if (A.day === day) timed.push({ id: ev.id, cal: ev.cal, title: ev.title, s: A.min, e: Math.min(1440, A.min + 15), link: ev.link, clipped: false })
      continue
    }
    if (A.day > day || B.day < day) continue
    const s = A.day < day ? 0 : A.min
    const e = B.day > day ? 1440 : B.min
    if (e <= s) continue // fini pile à minuit, au début de ce jour
    timed.push({ id: ev.id, cal: ev.cal, title: ev.title, s, e, link: ev.link, clipped: A.day < day || B.day > day })
  }
  timed.sort((x, y) => x.s - y.s || x.e - y.e)
  return { timed, allDay }
}
