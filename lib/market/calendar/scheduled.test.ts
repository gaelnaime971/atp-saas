import { describe, expect, it } from 'vitest'
import { MARKET_SPECIAL_DAYS } from '@/lib/terminal/market-holidays'
import { zonedTimeToUtc } from '@/lib/time'
import { atpWindows } from './events'
import { SCHEDULED, adpDate, lastBusinessDay, nthBusinessDay, ruleDates, scheduledEvents, type ScheduledInputs } from './scheduled'

const closed = new Set(MARKET_SPECIAL_DAYS.filter(d => d.nyse === 'closed').map(d => d.date))
const base: ScheduledInputs = {
  from: '2026-11-30', to: '2026-12-31', nyseClosed: closed,
  nfpDates: ['2026-12-04', '2027-01-08'], umichFinalDates: ['2026-11-20', '2026-12-18'], overrides: [],
}
const paris = (at: number | null) => new Date(at!).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const byCode = (code: string, i = base) => scheduledEvents(i).filter(e => e.scheduledCode === code)

describe('règles de date (vérifiées le 29/11/2026 contre les publications des organismes)', () => {
  it('ISM : 1er jour ouvré (manufacturier) et 3e (services) — mar. 1/12 et jeu. 3/12', () => {
    expect(nthBusinessDay(2026, 12, 1, closed)).toBe('2026-12-01')
    expect(nthBusinessDay(2026, 12, 3, closed)).toBe('2026-12-03')
    expect(byCode('ism_mfg').map(e => e.date)).toEqual(['2026-12-01'])
    expect(byCode('ism_svc').map(e => e.date)).toEqual(['2026-12-03'])
  })
  it('jours ouvrés : les fermetures du NYSE ne comptent pas', () => {
    expect(nthBusinessDay(2027, 1, 1, closed)).toBe('2027-01-04') // 1er janvier férié, puis week-end
    expect(nthBusinessDay(2027, 1, 3, closed)).toBe('2027-01-06')
    expect(nthBusinessDay(2026, 7, 3, closed)).toBe('2026-07-06') // 3 juillet férié (Independence Day observé)
  })
  it('S&P Global : définitifs du 1er et du 3e jour ouvré (2026 : 1/10 et 5/10, 2/11 et 4/11, 1/12 et 3/12)', () => {
    expect([nthBusinessDay(2026, 10, 1, closed), nthBusinessDay(2026, 10, 3, closed)]).toEqual(['2026-10-01', '2026-10-05'])
    expect([nthBusinessDay(2026, 11, 1, closed), nthBusinessDay(2026, 11, 3, closed)]).toEqual(['2026-11-02', '2026-11-04'])
    expect(byCode('spg_mfg').map(e => e.date)).toEqual(['2026-12-01'])
    expect(byCode('spg_svc').map(e => e.date)).toEqual(['2026-12-03'])
  })
  it('ADP : mercredi de la semaine du rapport sur l’emploi (2/12 et 6/1/2027 publiés par ADP)', () => {
    expect(adpDate('2026-12-04', closed)).toBe('2026-12-02')
    expect(adpDate('2027-01-08', closed)).toBe('2027-01-06')
    expect(adpDate('2026-07-02', closed)).toBe('2026-07-01') // rapport un jeudi
  })
  it('Chicago : dernier jour ouvré du mois', () => {
    expect(lastBusinessDay(2026, 11, closed)).toBe('2026-11-30')
    expect(lastBusinessDay(2026, 12, closed)).toBe('2026-12-31')
  })
  it('Conference Board : dernier mardi, exception publiée en décembre 2026 (22/12)', () => {
    expect(ruleDates('cb_confidence', base)).toContain('2026-12-29')
    expect(byCode('cb_confidence').map(e => e.date)).toEqual(['2026-12-22'])
  })
  it('Michigan : définitif (FRED) et provisoire 2 semaines avant (4/12 publié par l’université)', () => {
    expect(byCode('umich_prelim').map(e => e.date)).toEqual(['2026-12-04'])
    expect(byCode('umich_final').map(e => e.date)).toEqual(['2026-12-18'])
  })
  it('EIA : mercredi 10:30, jeudi 12:00 après un lundi férié (tableau publié par l’EIA)', () => {
    expect(byCode('eia_crude').map(e => e.date)).toEqual(['2026-12-02', '2026-12-09', '2026-12-16', '2026-12-23', '2026-12-30'])
    const jan = byCode('eia_crude', { ...base, from: '2027-01-18', to: '2027-01-24' })
    expect(jan.map(e => e.date)).toEqual(['2027-01-21'])
    expect(jan[0].at).toBe(zonedTimeToUtc('2027-01-21', '12:00', 'America/New_York').getTime())
  })
})

describe('semaine du 30/11/2026, heures de Paris', () => {
  const week = scheduledEvents({ ...base, from: '2026-11-30', to: '2026-12-06' })
  const get = (code: string) => week.find(e => e.scheduledCode === code)!
  it('ISM manufacturier mar. 16:00, ADP mer. 14:15, ISM services jeu. 16:00, PMI 15:45, EIA mer. 16:30, Chicago lun. 15:45', () => {
    expect(paris(get('ism_mfg').at)).toBe('mar. 01/12 16:00')
    expect(paris(get('adp').at)).toBe('mer. 02/12 14:15')
    expect(paris(get('ism_svc').at)).toBe('jeu. 03/12 16:00')
    expect(paris(get('spg_mfg').at)).toBe('mar. 01/12 15:45')
    expect(paris(get('spg_svc').at)).toBe('jeu. 03/12 15:45')
    expect(paris(get('eia_crude').at)).toBe('mer. 02/12 16:30')
    expect(paris(get('chicago_pmi').at)).toBe('lun. 30/11 15:45')
  })
  it('fenêtres ATP de ±15 min autour des ISM seulement (impact fort)', () => {
    const w = atpWindows(week)
    expect(w.map(x => `${paris(x.start)}–${paris(x.end).slice(-5)}`)).toEqual(['mar. 01/12 15:45–16:15', 'jeu. 03/12 15:45–16:15'])
  })
  it('publications privées : sans chiffre, marquées sous licence ; EIA avec chiffre public', () => {
    for (const e of week.filter(e => e.scheduledCode !== 'eia_crude')) {
      expect(e.licensed, e.id).toBe(true)
      expect(e.figure, e.id).toBeUndefined()
    }
    expect(get('eia_crude').licensed).toBeUndefined()
    expect(get('eia_crude').figure?.series).toBe('EIA:crude_commercial')
  })
  it('impacts demandés', () => {
    const impact = Object.fromEntries(SCHEDULED.map(d => [d.code, d.impact]))
    expect(impact).toEqual({
      ism_mfg: 'high', ism_svc: 'high', adp: 'medium', umich_prelim: 'medium', umich_final: 'medium', cb_confidence: 'medium',
      spg_mfg: 'low', spg_svc: 'low', chicago_pmi: 'low', eia_crude: 'low',
    })
  })
})

describe('corrections de l’admin (Agenda Terminal)', () => {
  it('remplace l’occurrence calculée la plus proche', () => {
    const ev = byCode('ism_mfg', { ...base, overrides: [{ id: 'x', code: 'ism_mfg', date: '2026-12-02', timeEt: null }] })
    expect(ev.map(e => e.date)).toEqual(['2026-12-02'])
    expect(ev[0].detail).toBe('date saisie par ATP')
    expect(paris(ev[0].at)).toBe('mer. 02/12 16:00')
  })
  it('heure corrigée', () => {
    const ev = byCode('adp', { ...base, overrides: [{ id: 'x', code: 'adp', date: '2026-12-02', timeEt: '08:30' }] })
    expect(paris(ev[0].at)).toBe('mer. 02/12 14:30')
  })
  it('sans occurrence proche : ajoute (ex. PMI flash)', () => {
    const ev = byCode('spg_mfg', { ...base, overrides: [{ id: 'x', code: 'spg_mfg', date: '2026-12-16', timeEt: '09:45' }] })
    expect(ev.map(e => e.date)).toEqual(['2026-12-01', '2026-12-16'])
  })
})
