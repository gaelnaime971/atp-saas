/**
 * Lecture d'un flux iCal (adresse secrète Google Agenda), côté serveur.
 *
 * Gère : événements récurrents (RRULE, RDATE, EXDATE), occurrences
 * déplacées ou annulées (RECURRENCE-ID, STATUS:CANCELLED), journées
 * entières, événements sur plusieurs jours, fuseaux propres à chaque
 * événement (un rendez-vous pris en heure de Paris tombe à la bonne heure),
 * invitations refusées (PARTSTAT=DECLINED du propriétaire de l'agenda).
 *
 * Ne reçoit que le TEXTE du flux : l'adresse de l'agenda n'entre jamais ici.
 */

import ICAL from 'ical.js'
import { HOME_TZ, zonedToInstant } from './time'
import type { CalEvent } from './calendar'

export interface ParsedCalendar {
  name: string | null
  events: CalEvent[]
}

interface Window {
  from: Date
  to: Date
  /** Index de l'agenda (plusieurs adresses possibles). */
  cal: number
}

type IcalTime = ICAL.Time
type IcalEvent = ICAL.Event
type IcalComponent = ICAL.Component

const DAY_MS = 86400000
/** Garde-fou : une règle infinie ne fait jamais tourner le serveur sans fin. */
const MAX_STEPS = 50000
const MAX_TITLE = 200

const ianaCache = new Map<string, boolean>()
function isIana(tz: string): boolean {
  let ok = ianaCache.get(tz)
  if (ok === undefined) {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: tz })
      ok = true
    } catch {
      ok = false
    }
    ianaCache.set(tz, ok)
  }
  return ok
}

const pad = (n: number) => String(n).padStart(2, '0')
const dateKey = (t: IcalTime) => `${t.year}-${pad(t.month)}-${pad(t.day)}`

/** Instant d'une heure iCal : UTC, fuseau IANA (via Intl), VTIMEZONE du flux, ou heure flottante. */
function toInstant(t: IcalTime, floatingTz: string): Date {
  const zone = t.zone as { tzid?: string } | null | undefined
  const tzid = zone?.tzid ?? (t as unknown as { timezone?: string }).timezone
  if (tzid === 'UTC' || tzid === 'Z') return new Date(Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second))
  const day = { y: t.year, m: t.month, d: t.day }
  const minutes = t.hour * 60 + t.minute
  const at = (tz: string) => new Date(zonedToInstant(day, minutes, tz).getTime() + t.second * 1000)
  if (tzid && tzid !== 'floating') {
    if (isIana(tzid)) return at(tzid)
    // Nom de fuseau non standard : règles VTIMEZONE fournies par le flux.
    if (zone && zone.tzid !== 'floating') return new Date(t.toUnixTime() * 1000)
  }
  return at(floatingTz)
}

function text(c: IcalComponent, prop: string): string | null {
  const v = c.getFirstPropertyValue(prop)
  return typeof v === 'string' && v.trim() ? v.trim() : null
}

const VISIO = /https:\/\/(?:meet\.google\.com|[a-z0-9-]+\.zoom\.us|zoom\.us|teams\.microsoft\.com|teams\.live\.com)\/[^\s<>"')\]]+/i

/** Lien de visio : propriété de conférence Google, sinon un lien Meet / Zoom / Teams dans le lieu ou la description. */
function visioLink(c: IcalComponent): string | null {
  const conf = text(c, 'x-google-conference')
  if (conf && /^https:\/\//i.test(conf)) return conf
  for (const prop of ['location', 'description', 'url']) {
    const m = (text(c, prop) ?? '').match(VISIO)
    if (m) return m[0]
  }
  return null
}

/** Invitation refusée par le propriétaire de l'agenda (s'il est identifiable). */
function declinedBy(c: IcalComponent, owners: ReadonlySet<string>): boolean {
  if (!owners.size) return false
  for (const a of c.getAllProperties('attendee')) {
    const who = String(a.getFirstValue() ?? '').replace(/^mailto:/i, '').trim().toLowerCase()
    if (owners.has(who) && String(a.getParameter('partstat') ?? '').toUpperCase() === 'DECLINED') return true
  }
  return false
}

const cancelled = (c: IcalComponent) => (text(c, 'status') ?? '').toUpperCase() === 'CANCELLED'

/**
 * Événements du flux qui touchent la fenêtre [from, to[ (une ligne par
 * occurrence). Un flux illisible lève une erreur.
 */
export function parseIcs(ics: string, w: Window): ParsedCalendar {
  const root = new ICAL.Component(ICAL.parse(ics))
  const name = text(root, 'x-wr-calname')
  const floatingTz = (() => {
    const tz = text(root, 'x-wr-timezone')
    return tz && isIana(tz) ? tz : HOME_TZ
  })()
  // Agenda principal Google : son nom est l'adresse du propriétaire.
  const owners = new Set<string>()
  if (name && /^[^\s@]+@[^\s@]+$/.test(name)) owners.add(name.toLowerCase())

  const masters = new Map<string, IcalEvent>()
  const singles: IcalEvent[] = []
  const exceptions: IcalComponent[] = []
  for (const v of root.getAllSubcomponents('vevent')) {
    if (v.hasProperty('recurrence-id')) exceptions.push(v)
    else {
      const ev = new ICAL.Event(v)
      if (ev.uid && !masters.has(ev.uid)) masters.set(ev.uid, ev)
      else singles.push(ev)
    }
  }
  for (const x of exceptions) {
    const uid = text(x, 'uid')
    const master = uid ? masters.get(uid) : undefined
    if (master && master.isRecurring()) master.relateException(x)
    // Occurrence isolée sans son événement principal : on la garde telle quelle.
    else singles.push(new ICAL.Event(x))
  }

  const out: CalEvent[] = []
  const fromMs = w.from.getTime()
  const toMs = w.to.getTime()

  const emit = (item: IcalEvent, start: IcalTime, end: IcalTime | null, key: string) => {
    const c = item.component
    if (cancelled(c) || declinedBy(c, owners)) return
    const title = (item.summary || '').trim().slice(0, MAX_TITLE) || 'Sans titre'
    const base = { id: `${w.cal}:${key}`, cal: w.cal, title, link: visioLink(c) }
    if (start.isDate) {
      const s = dateKey(start)
      let e = end && end.isDate ? dateKey(end) : null
      if (!e || e <= s) {
        const n = start.clone()
        n.day += 1
        e = dateKey(n)
      }
      // Fenêtre large (fuseau inconnu ici) : le navigateur garde le bon jour.
      const sMs = Date.UTC(start.year, start.month - 1, start.day)
      const eMs = Date.UTC(Number(e.slice(0, 4)), Number(e.slice(5, 7)) - 1, Number(e.slice(8, 10)))
      if (sMs > toMs + DAY_MS || eMs < fromMs - DAY_MS) return
      out.push({ ...base, allDay: true, start: new Date(sMs).toISOString(), end: new Date(eMs).toISOString(), startDate: s, endDate: e })
      return
    }
    const a = toInstant(start, floatingTz)
    const b = end && !end.isDate ? toInstant(end, floatingTz) : a
    if (a.getTime() >= toMs || Math.max(b.getTime(), a.getTime()) < fromMs) return
    out.push({ ...base, allDay: false, start: a.toISOString(), end: b.toISOString(), startDate: null, endDate: null })
  }

  for (const ev of singles) emit(ev, ev.startDate, ev.endDate, `${ev.uid}|${ev.startDate.toString()}`)

  for (const ev of masters.values()) {
    if (!ev.isRecurring()) {
      emit(ev, ev.startDate, ev.endDate, `${ev.uid}|${ev.startDate.toString()}`)
      continue
    }
    // Une occurrence déplacée peut venir d'une date d'origine hors de la fenêtre :
    // on parcourt les dates d'origine avec un mois de marge de chaque côté.
    const stopMs = toMs + 31 * DAY_MS
    const it = ev.iterator()
    for (let i = 0; i < MAX_STEPS; i++) {
      const occ = it.next()
      if (!occ) break
      if (Date.UTC(occ.year, occ.month - 1, occ.day) > stopMs) break
      if (Date.UTC(occ.year, occ.month - 1, occ.day) < fromMs - 31 * DAY_MS) continue
      const d = ev.getOccurrenceDetails(occ)
      emit(d.item, d.startDate, d.endDate, `${ev.uid}|${occ.toString()}`)
    }
  }

  out.sort((x, y) => (x.start < y.start ? -1 : x.start > y.start ? 1 : 0))
  return { name, events: out }
}
