import { describe, it, expect } from 'vitest'
import { usMarketTimes, zonedParts, zonedToInstant, nextTradingDay, HOME_TZ, MARKET_TZ } from './time'
import { hm, durTxt, clock, human, dateLabel, groupDigits } from './format'
import { dayScore, scoreTier, tasksPillar, streakAtLeast, capProgress, daysInMonth } from './score'
import { placeDay, placedForSession, defaultRitual, nextDuration, DEFAULT_DURATIONS } from './ritual'
import { timelineRows, firstFreeSlot, nextOpenBlock, GAP_MIN, PLAN_MIN } from './timeline'
import { parseQuickAdd } from './quick-add'
import { recoveryZone, forcesPrudence, heartAlert, nextThreshold, checkinPrefill, type HeartSample } from './body'
import { breathPhase } from './breath'
import { demoHeartRate, DEMO_TASKS, DAY_ROUTINE_BLOCKS } from './demo'

describe('ouverture US convertie dans le fuseau de l’admin', () => {
  it('hiver : 9:30 New York = 10:30 en Guadeloupe, clôture 17:00', () => {
    const t = usMarketTimes({ y: 2026, m: 12, d: 14 })
    expect(hm(t.open)).toBe('10:30')
    expect(hm(t.close)).toBe('17:00')
    expect(hm(t.sessionEnd)).toBe('12:30')
  })
  it('été : 9:30 New York = 9:30 en Guadeloupe', () => {
    const t = usMarketTimes({ y: 2026, m: 7, d: 15 })
    expect(hm(t.open)).toBe('09:30')
    expect(hm(t.close)).toBe('16:00')
  })
  it('suit les changements d’heure de New York (8 mars et 1er novembre 2026)', () => {
    expect(hm(usMarketTimes({ y: 2026, m: 3, d: 6 }).open)).toBe('10:30')
    expect(hm(usMarketTimes({ y: 2026, m: 3, d: 9 }).open)).toBe('09:30')
    expect(hm(usMarketTimes({ y: 2026, m: 10, d: 30 }).open)).toBe('09:30')
    expect(hm(usMarketTimes({ y: 2026, m: 11, d: 2 }).open)).toBe('10:30')
  })
  it('un autre fuseau donne une autre heure (Paris en hiver : 15:30)', () => {
    expect(hm(usMarketTimes({ y: 2026, m: 12, d: 14 }, 'Europe/Paris').open)).toBe('15:30')
  })
  it('zonedToInstant et zonedParts sont réciproques', () => {
    const i = zonedToInstant({ y: 2026, m: 12, d: 14 }, 9 * 60 + 30, MARKET_TZ)
    expect(i.toISOString()).toBe('2026-12-14T14:30:00.000Z')
    const p = zonedParts(i, HOME_TZ)
    expect([p.h, p.mi, p.weekday]).toEqual([10, 30, 1])
  })
  it('prochain jour de bourse : vendredi → lundi', () => {
    expect(nextTradingDay({ y: 2026, m: 12, d: 18 })).toEqual({ y: 2026, m: 12, d: 21 })
    expect(nextTradingDay({ y: 2026, m: 12, d: 14 })).toEqual({ y: 2026, m: 12, d: 15 })
  })
})

describe('formats', () => {
  it('heures, durées, comptes à rebours', () => {
    expect(hm(630)).toBe('10:30')
    expect(durTxt(45)).toBe('45 min')
    expect(durTxt(60)).toBe('1 h')
    expect(durTxt(90)).toBe('1 h 30')
    expect(clock(412)).toBe('06:52')
    expect(clock(3725)).toBe('1:02:05')
    expect(human(400)).toBe('7 min')
    expect(human(4 * 3600 + 7 * 60)).toBe('4 h 07')
    expect(dateLabel(1, 14, 12)).toBe('Lundi 14 décembre')
    expect(groupDigits(13450)).toBe('13 450')
  })
})

describe('score du jour', () => {
  const base = { ritualsDone: 0, tasks: [], diffusion: ['todo', 'todo', 'todo'] as const, slotsDone: 0, channelsZeroed: 0 }

  it('le Top 3 compte double', () => {
    expect(tasksPillar([{ top: true, done: true }, { done: false }])).toBeCloseTo(2 / 3)
    expect(tasksPillar([{ top: true, done: false }, { done: true }])).toBeCloseTo(1 / 3)
    expect(tasksPillar([])).toBe(0)
  })
  it('un post programmé compte pour moitié', () => {
    const s = dayScore({ ...base, diffusion: ['prog', 'todo', 'todo'] })
    expect(s.pillars[2]).toBeCloseTo(0.5 / 3)
    const p = dayScore({ ...base, diffusion: ['pub', 'pub', 'prog'] })
    expect(p.pillars[2]).toBeCloseTo(2.5 / 3)
  })
  it('moyenne des 4 piliers sur 100', () => {
    const all = dayScore({ ritualsDone: 4, tasks: [{ done: true }], diffusion: ['pub', 'pub', 'pub'], slotsDone: 2, channelsZeroed: 0 })
    expect(all.score).toBe(100)
    expect(dayScore(base).score).toBe(0)
    // Rituels 1/4, tâches 1/8 (rien en top), diffusion ½/3, messages 0 → 13
    const morning = dayScore({
      ritualsDone: 1,
      tasks: DEMO_TASKS.map(t => ({ top: t.top, done: t.id === 't7' })),
      diffusion: ['prog', 'todo', 'later'], slotsDone: 0, channelsZeroed: 0,
    })
    expect(morning.score).toBe(13)
  })
  it('créneau messages en cours compté au prorata des canaux à zéro', () => {
    expect(dayScore({ ...base, slotsDone: 1, channelsZeroed: 2 }).pillars[3]).toBeCloseTo((1 + 2 / 5) / 2)
    expect(dayScore({ ...base, slotsDone: 2, channelsZeroed: 5 }).pillars[3]).toBe(1)
  })
  it('paliers', () => {
    expect(scoreTier(80).label).toBe('Journée alpha')
    expect(scoreTier(79).label).toBe('Solide')
    expect(scoreTier(40).label).toBe('Bien lancée')
    expect(scoreTier(39).label).toBe('En route')
  })
  it('série à 70 et plus, objectif du mois', () => {
    expect(streakAtLeast([91, 79, 88, 60, 90])).toBe(3)
    expect(streakAtLeast([null, 90])).toBe(0)
    expect(capProgress(13450, 20000, 10, 31)).toEqual({ pct: 67, daysLeft: 21, perDay: 312 })
    expect(capProgress(100, 100, 31, 31).perDay).toBe(0)
    expect(daysInMonth(2026, 2)).toBe(28)
  })
})

describe('placement automatique du rituel (rituel par défaut)', () => {
  const span = (steps: ReturnType<typeof placedForSession>, id: string) => {
    const p = steps.find(x => x.step.id === id)!
    return [hm(p.s), hm(p.e)]
  }
  it('tout finit 10 min avant l’ouverture', () => {
    const r = placedForSession(defaultRitual(DEFAULT_DURATIONS).steps, 630, 10)
    expect(span(r, 'routine')).toEqual(['09:55', '10:20'])
    expect(span(r, 'med')).toEqual(['09:45', '09:55'])
  })
  it('se recale quand une durée change ou que l’ouverture passe à 9:30', () => {
    const r = placedForSession(defaultRitual({ ...DEFAULT_DURATIONS, routine: 40, med: 20 }).steps, 570, 10)
    expect(span(r, 'routine')).toEqual(['08:40', '09:20'])
    expect(span(r, 'med')).toEqual(['08:20', '08:40'])
  })
  it('padel à son heure fixe, 07:00', () => {
    expect(span(placedForSession(defaultRitual(DEFAULT_DURATIONS).steps, 630, 10), 'sport')).toEqual(['07:00', '07:50'])
  })
  it('une 2e session a aussi méditation et routine avant elle, le padel reste unique', () => {
    const r = placeDay(defaultRitual(DEFAULT_DURATIONS).steps, [900, 630], 10)
    expect(r.sessions.map(s => hm(s.steps.find(x => x.step.id === 'routine')!.e))).toEqual(['10:20', '14:50'])
    expect(r.fixed.map(x => x.step.id)).toEqual(['sport'])
  })
  it('réglage des durées par paliers, bloqué aux bornes', () => {
    expect(nextDuration(10, 1)).toBe(15)
    expect(nextDuration(5, -1)).toBe(5)
    expect(nextDuration(120, 1)).toBe(120)
  })
})

describe('frise de la journée', () => {
  const b = (s: number, e: number, id = `${s}`) => ({ id, s, e })

  it(`temps libre à partir de ${GAP_MIN} min, « Planifier ici » à partir de ${PLAN_MIN} min`, () => {
    const rows = timelineRows([b(600, 660), b(670, 700), b(725, 760), b(800, 830)], 500)
    const kinds = rows.map(r => r.type)
    expect(kinds).toEqual(['now', 'block', 'spacer', 'block', 'gap', 'block', 'gap', 'block'])
    const gaps = rows.filter(r => r.type === 'gap')
    expect(gaps.map(g => g.type === 'gap' && [g.minutes, g.canPlan])).toEqual([[25, false], [40, true]])
  })
  it('pas de « Planifier ici » sur un temps libre déjà commencé', () => {
    const rows = timelineRows([b(600, 660), b(720, 760)], 670, true)
    const gap = rows.find(r => r.type === 'gap')
    expect(gap?.type === 'gap' && gap.canPlan).toBe(false)
    // le repère Maintenant prend la place du temps libre en cours
    expect(timelineRows([b(600, 660), b(720, 760)], 670).map(r => r.type)).toEqual(['block', 'now', 'block'])
  })
  it('pas de repère Maintenant pendant un bloc en cours', () => {
    const rows = timelineRows([b(600, 660), b(700, 720)], 630)
    expect(rows.filter(r => r.type === 'now')).toHaveLength(0)
  })
  it('blocs qui se chevauchent : le temps libre part de la fin la plus tardive', () => {
    const rows = timelineRows([b(600, 700), b(620, 640), b(740, 760)], 500)
    const gap = rows.find(r => r.type === 'gap')
    expect(gap?.type === 'gap' && gap.minutes).toBe(40)
  })
  it('premier créneau libre de 30 min', () => {
    expect(firstFreeSlot([b(600, 660), b(680, 720), b(760, 800)], 590)).toBe(720)
    expect(firstFreeSlot([b(600, 1190)], 590, 30, 1200)).toBe(null)
    expect(firstFreeSlot([], 593)).toBe(595)
  })
  it('prochain bloc ouvert', () => {
    const list = [b(600, 660, 'a'), b(700, 720, 'b'), b(730, 740, 'c')]
    expect(nextOpenBlock(list, 610, x => x.id === 'a')?.id).toBe('b')
    expect(nextOpenBlock(list, 610, () => false, x => x.id === 'a')?.id).toBe('b')
  })
  it('les blocs de démo sont triables et cohérents', () => {
    for (const e of DAY_ROUTINE_BLOCKS) expect(e.e).toBeGreaterThan(e.s)
  })
})

describe('ajout rapide', () => {
  const MON = 1
  it('demain + heure + catégorie + importance', () => {
    expect(parseQuickAdd('Appeler un prospect demain 14h #business !', MON)).toEqual({
      title: 'Appeler un prospect', day: 1, dayLabel: '', at: 840, cat: 'business', prio: 1, top: false,
    })
  })
  it('formats d’heure 14h, 14h30, 9:15', () => {
    expect(parseQuickAdd('call 14h', MON).at).toBe(840)
    expect(parseQuickAdd('call 14h30', MON).at).toBe(870)
    expect(parseQuickAdd('call 9:15', MON).at).toBe(555)
    expect(parseQuickAdd('call 25h', MON).at).toBe(null)
  })
  it('jour de la semaine : le prochain, jamais aujourd’hui', () => {
    expect(parseQuickAdd('Backtest vendredi', MON)).toMatchObject({ day: 4, dayLabel: 'Vendredi', title: 'Backtest' })
    expect(parseQuickAdd('Backtest lundi', MON).day).toBe(7)
    expect(parseQuickAdd('Backtest dimanche', MON).day).toBe(6)
  })
  it('!! urgent, top et * pour le Top 3', () => {
    expect(parseQuickAdd('Factures !!', MON).prio).toBe(2)
    expect(parseQuickAdd('Factures top', MON).top).toBe(true)
    expect(parseQuickAdd('Factures *', MON)).toMatchObject({ top: true, title: 'Factures' })
  })
  it('#catégorie reconnue, sinon devinée depuis le titre', () => {
    expect(parseQuickAdd('Truc #contenu', MON).cat).toBe('contenu')
    expect(parseQuickAdd('Truc #padel', MON).cat).toBe('corps')
    expect(parseQuickAdd('Truc #nq', MON).cat).toBe('trading')
    expect(parseQuickAdd('Truc #x', MON).cat).toBe('contenu')
    expect(parseQuickAdd('Écrire le thread', MON).cat).toBe('contenu')
    expect(parseQuickAdd('Courir 5 km', MON).cat).toBe('corps')
    expect(parseQuickAdd('Ranger le bureau', MON).cat).toBe('perso')
  })
  it('« aujourd’hui » et « ce soir » retirés, majuscule au titre', () => {
    expect(parseQuickAdd('envoyer le mail ce soir', MON)).toMatchObject({ title: 'Envoyer le mail', day: 0, cat: 'business' })
    expect(parseQuickAdd('top !', MON).title).toBe('')
  })
})

describe('corps : zones WHOOP', () => {
  it('67 et plus vert, 34 à 66 jaune, 33 et moins rouge', () => {
    expect(recoveryZone(67)).toBe('vert')
    expect(recoveryZone(66)).toBe('jaune')
    expect(recoveryZone(34)).toBe('jaune')
    expect(recoveryZone(33)).toBe('rouge')
    expect(recoveryZone(1)).toBe('rouge')
  })
  it('la zone rouge met le check-in en prudence', () => {
    expect(forcesPrudence(33)).toBe(true)
    expect(forcesPrudence(34)).toBe(false)
    expect(checkinPrefill('rouge')).toEqual({ sleep: 'mal', energy: 'fatigue' })
  })
})

describe('alerte cardiaque', () => {
  const series = (now: number, bpm: (t: number) => number): HeartSample[] => {
    const out: HeartSample[] = []
    for (let t = now - 300; t <= now; t += 10) out.push({ t, bpm: bpm(t) })
    return out
  }
  const base = { rest: 52, delta: 25, inSession: true, connected: true }

  it('au-dessus de repos + seuil pendant 3 min, en session → alerte', () => {
    const now = 40000
    expect(heartAlert({ ...base, now, samples: series(now, () => 80) })).toMatchObject({ raw: true, on: true, threshold: 77 })
  })
  it('une seule mesure sous le seuil dans les 3 min → pas d’alerte', () => {
    const now = 40000
    const s = series(now, t => (t === now - 120 ? 76 : 80))
    expect(heartAlert({ ...base, now, samples: s }).raw).toBe(false)
  })
  it('au-dessus depuis moins de 3 min → pas d’alerte', () => {
    const now = 40000
    const s = series(now, t => (t >= now - 100 ? 90 : 60))
    expect(heartAlert({ ...base, now, samples: s }).raw).toBe(false)
    expect(heartAlert({ ...base, now, samples: s.filter(x => x.t > now - 100) }).raw).toBe(false)
  })
  it('hors session ou bracelet déconnecté → jamais', () => {
    const now = 40000
    expect(heartAlert({ ...base, now, inSession: false, samples: series(now, () => 99) }).raw).toBe(false)
    expect(heartAlert({ ...base, now, connected: false, samples: series(now, () => 99) }).raw).toBe(false)
  })
  it('masquable 10 min', () => {
    const now = 40000
    const samples = series(now, () => 99)
    expect(heartAlert({ ...base, now, samples, dismissedAt: now - 599 })).toMatchObject({ raw: true, on: false })
    expect(heartAlert({ ...base, now, samples, dismissedAt: now - 600 }).on).toBe(true)
  })
  it('seuils 15 → 20 → 25 → 30 → 15', () => {
    expect(nextThreshold(25)).toBe(30)
    expect(nextThreshold(30)).toBe(15)
  })
  it('la démo déclenche l’alerte pendant son pic de stress, pas avant', () => {
    const o = { rest: 52, open: 630, sessionEnd: 750 }
    const at = (min: number) => {
      const now = min * 60
      const samples = series(now, t => demoHeartRate(t, o))
      return heartAlert({ ...base, now, samples }).raw
    }
    expect(at(640)).toBe(false)
    expect(at(630 + 40)).toBe(true)
    expect(at(630 + 70)).toBe(false)
  })
})

describe('respiration', () => {
  it('carrée 4-4-4-4', () => {
    expect(breathPhase('carre', 0)).toEqual({ label: 'Inspire', count: 4, big: true })
    expect(breathPhase('carre', 5)).toMatchObject({ label: 'Bloque', count: 3, big: true })
    expect(breathPhase('carre', 9)).toMatchObject({ label: 'Expire', big: false })
    expect(breathPhase('carre', 13)).toMatchObject({ label: 'Bloque', big: false })
  })
  it('cohérence cardiaque 5-5', () => {
    expect(breathPhase('coherence', 4)).toMatchObject({ label: 'Inspire', count: 1 })
    expect(breathPhase('coherence', 5)).toMatchObject({ label: 'Expire', count: 5, big: false })
  })
})
