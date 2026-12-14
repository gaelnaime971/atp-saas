import { describe, expect, it } from 'vitest'
import { US_CALENDAR_LAST_YEAR, US_MARKET_EARLY_CLOSES, US_MARKET_HOLIDAYS, usEarlyClose, usHoliday } from './us-market-calendar'
import { isTradingDay, isWeekday, nextTradingDay, usMarketTimes, weekdayOf } from './time'
import { hm } from './format'

const day = (k: string) => {
  const [y, m, d] = k.split('-').map(Number)
  return { y, m, d }
}

describe('calendrier NYSE', () => {
  it('2026 : les 10 fériés officiels, dans l’ordre', () => {
    const y2026 = Object.keys(US_MARKET_HOLIDAYS).filter(k => k.startsWith('2026'))
    expect(y2026).toEqual([
      '2026-01-01', '2026-01-19', '2026-02-16', '2026-04-03', '2026-05-25',
      '2026-06-19', '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25',
    ])
  })

  it('2027 : les mêmes fériés, dans le même ordre', () => {
    const y2027 = Object.keys(US_MARKET_HOLIDAYS).filter(k => k.startsWith('2027'))
    expect(y2027).toEqual([
      '2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31',
      '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25', '2027-12-24',
    ])
    const names = (y: string) => Object.entries(US_MARKET_HOLIDAYS).filter(([k]) => k.startsWith(y)).map(([, n]) => n)
    expect(names('2027')).toEqual(names('2026'))
  })

  it('aucun férié ni clôture anticipée ne tombe un week-end', () => {
    for (const k of [...Object.keys(US_MARKET_HOLIDAYS), ...Object.keys(US_MARKET_EARLY_CLOSES)]) {
      expect(isWeekday(day(k)), k).toBe(true)
    }
  })

  it('couvre jusqu’à l’année annoncée', () => {
    const years = Object.keys(US_MARKET_HOLIDAYS).map(k => Number(k.slice(0, 4)))
    expect(Math.max(...years)).toBe(US_CALENDAR_LAST_YEAR)
  })

  it('nomme le férié et ferme le marché', () => {
    expect(usHoliday(day('2026-12-25'))).toBe('Noël')
    expect(usHoliday(day('2026-04-03'))).toBe('Vendredi saint')
    expect(usHoliday(day('2026-12-24'))).toBeNull()
    expect(isTradingDay(day('2026-12-25'))).toBe(false)
    expect(isTradingDay(day('2026-11-26'))).toBe(false)
    expect(isTradingDay(day('2026-12-24'))).toBe(true)
  })

  it('la prochaine ouverture saute les fériés et le week-end', () => {
    // Jeudi 24 déc. 2026 → vendredi 25 férié → lundi 28.
    expect(nextTradingDay(day('2026-12-24'))).toEqual(day('2026-12-28'))
    // Mercredi 25 nov. 2026 → jeudi 26 Thanksgiving → vendredi 27 (clôture anticipée, mais ouvert).
    expect(nextTradingDay(day('2026-11-25'))).toEqual(day('2026-11-27'))
    // Jeudi 31 déc. 2026 → vendredi 1er janv. 2027 férié → lundi 4.
    expect(nextTradingDay(day('2026-12-31'))).toEqual(day('2027-01-04'))
    // Jeudi 23 déc. 2027 → vendredi 24 férié → lundi 27.
    expect(weekdayOf(day('2027-12-24'))).toBe(5)
    expect(nextTradingDay(day('2027-12-23'))).toEqual(day('2027-12-27'))
  })

  it('clôtures anticipées à 13:00 New York, converties en heure de Guadeloupe', () => {
    expect(usEarlyClose(day('2026-11-27'))).toBe(780)
    expect(usEarlyClose(day('2026-12-24'))).toBe(780)
    expect(usEarlyClose(day('2027-11-26'))).toBe(780)
    expect(usEarlyClose(day('2026-12-23'))).toBeNull()

    const t = usMarketTimes(day('2026-12-24'))
    expect(t.earlyClose).toBe(true)
    expect(hm(t.open)).toBe('10:30')
    expect(hm(t.close)).toBe('14:00') // 13:00 New York (UTC−5) = 14:00 Guadeloupe (UTC−4)
    expect(hm(t.sessionEnd)).toBe('12:30')

    const normal = usMarketTimes(day('2026-12-23'))
    expect(normal.earlyClose).toBe(false)
    expect(hm(normal.close)).toBe('17:00')
  })

  it('la session ne dépasse jamais la clôture', () => {
    const t = usMarketTimes(day('2026-12-24'), 'America/New_York')
    expect(hm(t.close)).toBe('13:00')
    expect(t.sessionEnd).toBeLessThanOrEqual(t.close)
  })
})
