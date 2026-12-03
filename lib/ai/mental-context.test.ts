import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { computeStats, compactContext, type SessionRow } from '@/lib/trader-metrics'
import {
  CHECKINS_HEADER, MENTAL_INSTRUCTIONS, ROUTINES_HEADER,
  buildCheckinStats, buildDayJournal, buildRoutineStats,
  type CheckinAiRow, type RoutineAiRow,
} from './mental-context'

const PERIOD = { from: '2026-11-15', to: '2026-12-03' }

const SESSIONS: SessionRow[] = [
  { session_date: '2026-12-03', pnl: -120.5, result: 'loss', trades_count: 2, instrument: 'NQ', setup: JSON.stringify({ plan_score: 4, mood: '😐' }), notes: null },
  { session_date: '2026-12-03', pnl: 20, result: 'win', trades_count: 1, instrument: 'NQ', setup: JSON.stringify({ plan_score: 6 }), notes: null },
  { session_date: '2026-12-01', pnl: 300, result: 'win', trades_count: 3, instrument: 'ES', setup: null, notes: null },
  { session_date: '2026-11-28', pnl: 0, result: 'breakeven', trades_count: 1, instrument: 'ES', setup: 'pas du json', notes: null },
]

const FAIT = { status: 'fait', sleep: 'mal', energy: 'fatigue', mood: 'stresse', news: 'mauvaise', pressure: 'un_peu', score: 10 }
const PASSE = { status: 'passe', sleep: null, energy: null, mood: null, news: null, pressure: null, score: null, verdict: null }
const CHECKINS: CheckinAiRow[] = [
  { checkin_date: '2026-12-03', ...FAIT, verdict: 'pause' },
  { checkin_date: '2026-12-02', ...PASSE },
  { checkin_date: '2026-12-01', ...FAIT, verdict: 'feu_vert' },
  { checkin_date: '2026-11-01', ...FAIT, verdict: 'prudence' },
]

const ROUTINES: RoutineAiRow[] = [
  { routine_date: '2026-12-03', confidence: 4, mental_note: 'fatigué', bias: 'haussier', checks: { 'Je suis reposé': false, 'Mindset stable': true } },
  { routine_date: '2026-12-02', confidence: 7, mental_note: '', bias: '', checks: null },
  { routine_date: '2026-11-01', confidence: null, mental_note: null, bias: null, checks: {} },
]

describe('journée de trading d’après le journal', () => {
  const journee = buildDayJournal(SESSIONS, PERIOD)
  it('a tradé : sessions, trades, P&L, résultat et plan_score moyen du jour', () => {
    expect(journee('2026-12-03')).toEqual({ a_trade: true, sessions: 2, trades: 3, pnl_jour: -100.5, resultat_jour: 'perte', plan_score_moyen: 5 })
    expect(journee('2026-12-01')).toMatchObject({ a_trade: true, pnl_jour: 300, resultat_jour: 'gain', plan_score_moyen: null })
    expect(journee('2026-11-28')).toMatchObject({ resultat_jour: 'neutre', plan_score_moyen: null })
  })
  it('n’a pas tradé : aucun_trade', () => {
    expect(journee('2026-12-02')).toEqual({ a_trade: false, sessions: 0, trades: 0, pnl_jour: 0, resultat_jour: 'aucun_trade', plan_score_moyen: null })
  })
  it('hors période analysée : null', () => {
    expect(journee('2026-11-01')).toBeNull()
    expect(journee('2026-12-04')).toBeNull()
  })
})

describe('routines et check-ins : la journée du même jour est jointe', () => {
  it('routines_jour_par_jour porte sa journee', () => {
    const r = buildRoutineStats(ROUTINES, SESSIONS, PERIOD)
    expect(r.routines_jour_par_jour.map(x => [x.date, x.journee?.resultat_jour ?? null])).toEqual([
      ['2026-12-03', 'perte'], ['2026-12-02', 'aucun_trade'], ['2026-11-01', null],
    ])
    expect(r.routines_jour_par_jour[0]).toMatchObject({ confidence: 4, checks_mentaux: [{ label: 'Je suis reposé', cochee: false }, { label: 'Mindset stable', cochee: true }] })
    expect(r.couverture.routines_total).toBe(3)
  })
  it('check-ins : verdict et journee', () => {
    const c = buildCheckinStats(CHECKINS, SESSIONS, PERIOD)
    expect(c).toMatchObject({ total: 4, faits: 3, passes: 1, verdicts: { pause: 1, feu_vert: 1, prudence: 1 } })
    expect(c.jour_par_jour[0]).toMatchObject({ verdict: 'pause', journee: { a_trade: true, trades: 3, pnl_jour: -100.5 } })
    expect(c.jour_par_jour[1]).toMatchObject({ statut: 'passe', journee: { a_trade: false } })
    expect(c.jour_par_jour[3]).toMatchObject({ verdict: 'prudence', journee: null })
  })
})

// ─── Garde : chaque clé citée par les consignes existe dans les données ───

/** Toutes les clés (et chemins a.b) et les valeurs texte d'un objet. */
function collect(value: unknown, keys: Set<string>, values: Set<string>, prefix = '') {
  if (Array.isArray(value)) { for (const v of value) collect(v, keys, values, prefix); return }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      keys.add(k)
      if (prefix) keys.add(`${prefix}.${k}`)
      collect(v, keys, values, k)
    }
    return
  }
  if (typeof value === 'string') values.add(value)
}

describe('consignes routine et check-in : aucune clé absente', () => {
  const route = readFileSync(new URL('../../app/api/ai-coach-analysis/route.ts', import.meta.url), 'utf8')
  const keys = new Set<string>()
  const values = new Set<string>()
  collect(buildRoutineStats(ROUTINES, SESSIONS, PERIOD), keys, values)
  collect(buildCheckinStats(CHECKINS, SESSIONS, PERIOD), keys, values)
  collect(compactContext(computeStats(SESSIONS, [], { from: PERIOD.from, to: PERIOD.to })), keys, values)

  // Noms des blocs, annoncés dans leur titre et injectés juste en dessous.
  const BLOCKS = ['routine_stats', 'checkin_stats']
  // Champs de la réponse JSON demandée à l'IA (pas des données envoyées).
  const OUTPUT_FIELDS = ['analyse_mentale', 'conseil_mental', 'tilt_signal']
  // Mots de prose entre guillemets (exemples de banalités interdites).
  const PROSE = ['respire']

  const text = [ROUTINES_HEADER, CHECKINS_HEADER, MENTAL_INSTRUCTIONS].join('\n')
  const cited = new Set([
    ...text.match(/\b[a-z][a-z0-9]*(?:_[a-z0-9]+)+(?:\.[a-z][a-z0-9_]*)?\b/g) ?? [],
    ...(text.match(/\b[a-z]+\.[a-z_]+\b/g) ?? []),
    ...[...text.matchAll(/"([a-z_]+)"/g)].map(m => m[1]),
  ])

  it('cite bien les clés de la journée, plus aucune clé fantôme', () => {
    for (const k of ['journee', 'pnl_jour', 'resultat_jour', 'plan_score_moyen', 'routines_jour_par_jour', 'jour_par_jour', 'couverture.pct']) {
      expect(cited).toContain(k)
    }
    expect(text).not.toMatch(/trades_last|session_date|routine_date/)
  })

  it('chaque clé citée existe dans les données (ou est un nom de bloc, un champ de réponse ou une valeur)', () => {
    const missing = [...cited].filter(k =>
      !keys.has(k) && !values.has(k) && !BLOCKS.includes(k) && !OUTPUT_FIELDS.includes(k) && !PROSE.includes(k))
    expect(missing).toEqual([])
  })

  it('les noms de blocs et champs de réponse existent vraiment', () => {
    expect(ROUTINES_HEADER).toContain('routine_stats')
    expect(CHECKINS_HEADER).toContain('checkin_stats')
    expect(route).toMatch(/\$\{ROUTINES_HEADER\}\n\$\{JSON\.stringify\(routine_stats/)
    expect(route).toMatch(/\$\{CHECKINS_HEADER\}\n\$\{JSON\.stringify\(checkin_stats/)
    expect(route).toContain('${MENTAL_INSTRUCTIONS}')
    for (const f of OUTPUT_FIELDS) expect(route).toContain(`"${f}"`)
  })
})
