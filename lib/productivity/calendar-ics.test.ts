import { describe, it, expect } from 'vitest'
import { parseIcs } from './calendar-ics'
import { eventsOfDay, type CalEvent } from './calendar'

const GP = 'America/Guadeloupe'

// Faux flux, au format de l'adresse secrète Google Agenda. Aucune donnée réelle.
const VTZ_PARIS = `BEGIN:VTIMEZONE
TZID:Europe/Paris
X-LIC-LOCATION:Europe/Paris
BEGIN:DAYLIGHT
TZOFFSETFROM:+0100
TZOFFSETTO:+0200
TZNAME:CEST
DTSTART:19700329T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU
END:DAYLIGHT
BEGIN:STANDARD
TZOFFSETFROM:+0200
TZOFFSETTO:+0100
TZNAME:CET
DTSTART:19701025T030000
RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU
END:STANDARD
END:VTIMEZONE`

const VTZ_GP = `BEGIN:VTIMEZONE
TZID:America/Guadeloupe
X-LIC-LOCATION:America/Guadeloupe
BEGIN:STANDARD
TZOFFSETFROM:-0400
TZOFFSETTO:-0400
TZNAME:AST
DTSTART:19700101T000000
END:STANDARD
END:VTIMEZONE`

const cal = (events: string, name = 'Agenda test') => `BEGIN:VCALENDAR
PRODID:-//Google Inc//Google Calendar 70.9054//EN
VERSION:2.0
CALSCALE:GREGORIAN
METHOD:PUBLISH
X-WR-CALNAME:${name}
X-WR-TIMEZONE:America/Guadeloupe
${VTZ_PARIS}
${VTZ_GP}
${events}
END:VCALENDAR`.replace(/\n/g, '\r\n')

const ev = (body: string) => `BEGIN:VEVENT
${body}
END:VEVENT`

// Fenêtre : du lundi 14 au jeudi 17 décembre 2026.
const W = { from: new Date('2026-12-14T00:00:00Z'), to: new Date('2026-12-18T00:00:00Z'), cal: 0 }
const read = (events: string, name?: string) => parseIcs(cal(events, name), W)
const day = (evs: CalEvent[], d: string) => eventsOfDay(evs, d, GP)
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`
const times = (evs: CalEvent[], d: string) => day(evs, d).timed.map(e => `${hhmm(e.s)}-${hhmm(e.e)} ${e.title}`)

describe('lecture d’un flux iCal', () => {
  it('nom de l’agenda d’après X-WR-CALNAME', () => {
    expect(read('').name).toBe('Agenda test')
  })

  it('rendez-vous simple, à la bonne heure', () => {
    const r = read(ev(`UID:simple@test
DTSTART;TZID=America/Guadeloupe:20261215T143000
DTEND;TZID=America/Guadeloupe:20261215T153000
SUMMARY:Rendez-vous simple`))
    expect(r.events).toHaveLength(1)
    expect(r.events[0].start).toBe('2026-12-15T18:30:00.000Z')
    expect(times(r.events, '2026-12-15')).toEqual(['14:30-15:30 Rendez-vous simple'])
    expect(times(r.events, '2026-12-16')).toEqual([])
  })

  it('heure UTC (Z)', () => {
    const r = read(ev(`UID:utc@test
DTSTART:20261215T120000Z
DTEND:20261215T130000Z
SUMMARY:En UTC`))
    expect(times(r.events, '2026-12-15')).toEqual(['08:00-09:00 En UTC'])
  })

  it('journée entière, et sur plusieurs jours', () => {
    const r = read([
      ev(`UID:jour@test
DTSTART;VALUE=DATE:20261215
DTEND;VALUE=DATE:20261216
SUMMARY:Journée entière`),
      ev(`UID:plusieurs@test
DTSTART;VALUE=DATE:20261214
DTEND;VALUE=DATE:20261217
SUMMARY:Trois jours`),
    ].join('\n'))
    expect(r.events.every(e => e.allDay)).toBe(true)
    expect(day(r.events, '2026-12-15').allDay.map(e => e.title).sort()).toEqual(['Journée entière', 'Trois jours'])
    expect(day(r.events, '2026-12-16').allDay.map(e => e.title)).toEqual(['Trois jours'])
    expect(day(r.events, '2026-12-17').allDay).toEqual([]) // fin exclue
    expect(day(r.events, '2026-12-15').timed).toEqual([])
  })

  it('récurrence hebdo avec une exception (EXDATE)', () => {
    const r = read(ev(`UID:hebdo@test
DTSTART;TZID=America/Guadeloupe:20261201T090000
DTEND;TZID=America/Guadeloupe:20261201T093000
RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE
EXDATE;TZID=America/Guadeloupe:20261215T090000
SUMMARY:Point hebdo`))
    expect(times(r.events, '2026-12-14')).toEqual(['09:00-09:30 Point hebdo'])
    expect(times(r.events, '2026-12-15')).toEqual([])
    expect(times(r.events, '2026-12-16')).toEqual(['09:00-09:30 Point hebdo'])
  })

  it('occurrence déplacée (RECURRENCE-ID)', () => {
    const r = read([
      ev(`UID:deplace@test
DTSTART;TZID=America/Guadeloupe:20261201T110000
DTEND;TZID=America/Guadeloupe:20261201T120000
RRULE:FREQ=WEEKLY;BYDAY=TU
SUMMARY:Atelier`),
      ev(`UID:deplace@test
RECURRENCE-ID;TZID=America/Guadeloupe:20261215T110000
DTSTART;TZID=America/Guadeloupe:20261215T163000
DTEND;TZID=America/Guadeloupe:20261215T173000
SUMMARY:Atelier (déplacé)`),
    ].join('\n'))
    expect(times(r.events, '2026-12-15')).toEqual(['16:30-17:30 Atelier (déplacé)'])
  })

  it('occurrence déplacée depuis une date hors de la fenêtre', () => {
    const r = read([
      ev(`UID:loin@test
DTSTART;TZID=America/Guadeloupe:20261201T110000
DTEND;TZID=America/Guadeloupe:20261201T120000
RRULE:FREQ=WEEKLY;BYDAY=TU
SUMMARY:Bilan`),
      ev(`UID:loin@test
RECURRENCE-ID;TZID=America/Guadeloupe:20261222T110000
DTSTART;TZID=America/Guadeloupe:20261216T100000
DTEND;TZID=America/Guadeloupe:20261216T110000
SUMMARY:Bilan avancé`),
    ].join('\n'))
    expect(times(r.events, '2026-12-16')).toEqual(['10:00-11:00 Bilan avancé'])
  })

  it('occurrence annulée (STATUS:CANCELLED)', () => {
    const r = read([
      ev(`UID:annule@test
DTSTART;TZID=America/Guadeloupe:20261201T150000
DTEND;TZID=America/Guadeloupe:20261201T160000
RRULE:FREQ=DAILY
SUMMARY:Quotidien`),
      ev(`UID:annule@test
RECURRENCE-ID;TZID=America/Guadeloupe:20261215T150000
DTSTART;TZID=America/Guadeloupe:20261215T150000
DTEND;TZID=America/Guadeloupe:20261215T160000
STATUS:CANCELLED
SUMMARY:Quotidien`),
    ].join('\n'))
    expect(times(r.events, '2026-12-14')).toEqual(['15:00-16:00 Quotidien'])
    expect(times(r.events, '2026-12-15')).toEqual([])
    expect(times(r.events, '2026-12-16')).toEqual(['15:00-16:00 Quotidien'])
  })

  it('rendez-vous en heure de Paris : 18:00 à Paris = 13:00 en Guadeloupe en hiver', () => {
    const r = read(ev(`UID:paris@test
DTSTART;TZID=Europe/Paris:20261215T180000
DTEND;TZID=Europe/Paris:20261215T190000
SUMMARY:Appel Paris`))
    expect(times(r.events, '2026-12-15')).toEqual(['13:00-14:00 Appel Paris'])
  })

  it('rendez-vous en heure de Paris en été : 18:00 à Paris = 12:00 en Guadeloupe', () => {
    const r = parseIcs(cal(ev(`UID:paris-ete@test
DTSTART;TZID=Europe/Paris:20260715T180000
DTEND;TZID=Europe/Paris:20260715T190000
SUMMARY:Appel d’été`)), { from: new Date('2026-07-14T00:00:00Z'), to: new Date('2026-07-17T00:00:00Z'), cal: 0 })
    expect(times(r.events, '2026-07-15')).toEqual(['12:00-13:00 Appel d’été'])
  })

  it('récurrence en heure de Paris qui traverse le changement d’heure', () => {
    // Hebdo le dimanche 10:00 à Paris : 05:00 GP en mars avant le changement, 04:00 après.
    const r = parseIcs(cal(ev(`UID:paris-dst@test
DTSTART;TZID=Europe/Paris:20260301T100000
DTEND;TZID=Europe/Paris:20260301T103000
RRULE:FREQ=WEEKLY
SUMMARY:Hebdo Paris`)), { from: new Date('2026-03-21T00:00:00Z'), to: new Date('2026-04-02T00:00:00Z'), cal: 0 })
    expect(times(r.events, '2026-03-22')).toEqual(['05:00-05:30 Hebdo Paris'])
    expect(times(r.events, '2026-03-29')).toEqual(['04:00-04:30 Hebdo Paris'])
  })

  it('rendez-vous à cheval sur minuit : sur les deux jours', () => {
    const r = read(ev(`UID:minuit@test
DTSTART;TZID=America/Guadeloupe:20261215T230000
DTEND;TZID=America/Guadeloupe:20261216T013000
SUMMARY:Nuit`))
    expect(times(r.events, '2026-12-15')).toEqual(['23:00-24:00 Nuit'])
    expect(times(r.events, '2026-12-16')).toEqual(['00:00-01:30 Nuit'])
    expect(day(r.events, '2026-12-16').timed[0].clipped).toBe(true)
  })

  it('invitation refusée par le propriétaire : absente ; acceptée : présente', () => {
    const owner = 'proprietaire@example.com'
    const r = read([
      ev(`UID:refus@test
DTSTART;TZID=America/Guadeloupe:20261215T100000
DTEND;TZID=America/Guadeloupe:20261215T110000
ATTENDEE;CN=${owner};PARTSTAT=DECLINED:mailto:${owner}
ATTENDEE;CN=autre@example.com;PARTSTAT=ACCEPTED:mailto:autre@example.com
SUMMARY:Refusé`),
      ev(`UID:accepte@test
DTSTART;TZID=America/Guadeloupe:20261215T120000
DTEND;TZID=America/Guadeloupe:20261215T130000
ATTENDEE;CN=${owner};PARTSTAT=ACCEPTED:mailto:${owner}
SUMMARY:Accepté`),
    ].join('\n'), owner)
    expect(times(r.events, '2026-12-15')).toEqual(['12:00-13:00 Accepté'])
  })

  it('lien de visio Google Meet', () => {
    const r = read(ev(`UID:visio@test
DTSTART;TZID=America/Guadeloupe:20261215T100000
DTEND;TZID=America/Guadeloupe:20261215T110000
DESCRIPTION:Rejoindre : https://meet.google.com/abc-defg-hij
SUMMARY:Visio`))
    expect(r.events[0].link).toBe('https://meet.google.com/abc-defg-hij')
  })

  it('hors de la fenêtre : rien', () => {
    const r = read(ev(`UID:vieux@test
DTSTART;TZID=America/Guadeloupe:20261101T100000
DTEND;TZID=America/Guadeloupe:20261101T110000
SUMMARY:Ancien`))
    expect(r.events).toEqual([])
  })

  it('flux illisible : erreur (la route répond « indisponible »)', () => {
    expect(() => parseIcs('pas un agenda', W)).toThrow()
  })
})
