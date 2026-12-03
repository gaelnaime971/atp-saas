import { describe, expect, it } from 'vitest'
import {
  ALL_GOOD_REASON, EMPTY_ANSWERS, QUESTIONS, VERDICTS,
  answersToRow, computeCheckin, rowToAnswers, type Answers,
} from './verdict'
import { routineChecksFromAnswers, shouldAutoOpen } from './schedule'
import { localDayISO } from '@/lib/routine/day'

// Ordre des réponses : nuit, énergie, état d'esprit, nouvelle, besoin.
// Indices : 0 = 1re option affichée, 1 = 2e, 2 = 3e.

describe('verdict — les 3 scénarios de la maquette', () => {
  it('feu vert [2,1,2,1,2]', () => {
    const r = computeCheckin([2, 1, 2, 1, 2])
    expect(r).toMatchObject({ ready: true, answered: 5, total: 1, score: 90, verdict: 'feu_vert' })
    expect(r.reasons).toEqual(['Énergie moyenne : garde une session courte.'])
  })
  it('prudence [1,1,1,2,2]', () => {
    const r = computeCheckin([1, 1, 1, 2, 2])
    expect(r).toMatchObject({ total: 4, score: 60, verdict: 'prudence' })
    expect(r.reasons).toEqual([
      'Nuit moyenne : surveille les signes de fatigue.',
      'Énergie moyenne : garde une session courte.',
      'Un peu tendu : respire avant chaque entrée.',
      "Très bonne nouvelle : l'euphorie pousse à grossir ses positions.",
    ])
  })
  it('pause [0,0,0,0,1]', () => {
    const r = computeCheckin([0, 0, 0, 0, 1])
    expect(r).toMatchObject({ total: 9, score: 10, verdict: 'pause' })
    expect(r.reasons).toHaveLength(5)
    expect(r.reasons[4]).toBe('Un peu de pression : ne cherche pas à te refaire.')
  })
})

describe('verdict — cas limites', () => {
  const v = (a: Answers) => computeCheckin(a).verdict

  it('tout au vert : 100/100, raison générique', () => {
    const r = computeCheckin([2, 2, 2, 1, 2])
    expect(r).toMatchObject({ total: 0, score: 100, verdict: 'feu_vert' })
    expect(r.reasons).toEqual([ALL_GOOD_REASON])
  })
  it('2 points sans réponse à 2 points et sans nouvelle : feu vert', () => {
    expect(computeCheckin([1, 1, 2, 1, 2])).toMatchObject({ total: 2, score: 80, verdict: 'feu_vert' })
  })
  it('3 points : prudence', () => {
    expect(v([1, 1, 1, 1, 2])).toBe('prudence')
  })
  it('une seule réponse à 2 points suffit pour la prudence', () => {
    expect(computeCheckin([0, 2, 2, 1, 2])).toMatchObject({ total: 2, verdict: 'prudence' })
  })
  it('une très bonne nouvelle seule : prudence (euphorie)', () => {
    expect(computeCheckin([2, 2, 2, 2, 2])).toMatchObject({ total: 1, verdict: 'prudence' })
  })
  it('5 points sans combinaison de pause : prudence ; 6 points : pause', () => {
    expect(computeCheckin([0, 0, 1, 1, 2])).toMatchObject({ total: 5, verdict: 'prudence' })
    expect(computeCheckin([0, 0, 0, 1, 2])).toMatchObject({ total: 6, verdict: 'pause' })
  })
  it('mauvaise nouvelle + stressé : pause, même sous 6 points', () => {
    expect(computeCheckin([2, 2, 0, 0, 2])).toMatchObject({ total: 4, verdict: 'pause' })
  })
  it('besoin de gagner + nuit difficile, ou + stressé : pause', () => {
    expect(computeCheckin([0, 2, 2, 1, 0])).toMatchObject({ total: 4, verdict: 'pause' })
    expect(computeCheckin([2, 2, 0, 1, 0])).toMatchObject({ total: 4, verdict: 'pause' })
  })
  it('besoin de gagner sans nuit difficile ni stress : prudence', () => {
    expect(v([1, 2, 1, 1, 0])).toBe('prudence')
  })
  it('le score ne descend pas sous 0', () => {
    expect(computeCheckin([0, 0, 0, 0, 0])).toMatchObject({ total: 10, score: 0, verdict: 'pause' })
  })
  it('incomplet : pas prêt, pas de verdict défavorable', () => {
    const r = computeCheckin([0, 0, 0, null, null])
    expect(r).toMatchObject({ answered: 3, ready: false, verdict: 'feu_vert' })
    expect(computeCheckin(EMPTY_ANSWERS)).toMatchObject({ answered: 0, ready: false, score: 100 })
  })
  it('risque du jour : jamais de pourcentage', () => {
    expect(Object.values(VERDICTS).map(x => x.risk)).toEqual(['Normal', '÷ 2', '0'])
    for (const x of Object.values(VERDICTS)) expect(`${x.risk} ${x.riskShort} ${x.riskNote} ${x.rules.join(' ')}`).not.toMatch(/%/)
  })
})

describe('enregistrement en base', () => {
  it('réponses → colonnes, et retour', () => {
    const row = answersToRow([1, 1, 1, 2, 2])
    expect(row).toEqual({
      status: 'fait', score: 60, verdict: 'prudence',
      sleep: 'moyen', energy: 'moyenne', mood: 'tendu', news: 'tres_bonne', pressure: 'non',
    })
    expect(rowToAnswers(row)).toEqual([1, 1, 1, 2, 2])
  })
  it('refuse un check-in incomplet', () => {
    expect(() => answersToRow([1, 1, null, 2, 2])).toThrow()
  })
  it('ligne « passé » ou absente : aucune réponse', () => {
    expect(rowToAnswers(null)).toEqual([null, null, null, null, null])
    expect(rowToAnswers({ sleep: null, energy: null, mood: null, news: null, pressure: null })).toEqual([null, null, null, null, null])
  })
  it('énergie : libellé « Fatigué », code inchangé « fatigue »', () => {
    const energy = QUESTIONS.find(q => q.field === 'energy')!
    expect(energy.options[0]).toBe('Fatigué')
    expect(energy.codes[0]).toBe('fatigue')
  })
  it('5 questions, 3 options et 3 codes chacune', () => {
    expect(QUESTIONS).toHaveLength(5)
    for (const q of QUESTIONS) { expect(q.options).toHaveLength(3); expect(new Set(q.codes).size).toBe(3) }
  })
})

describe('ouverture automatique : une seule fois par jour', () => {
  const base = { today: '2026-12-03', loadedFor: '2026-12-03', row: null, role: 'trader', onboarded: true, autoOpenedFor: null }

  it('première visite du jour, pas de check-in : ouvre', () => {
    expect(shouldAutoOpen(base)).toBe(true)
  })
  it('check-in déjà fait ou passé aujourd’hui : n’ouvre pas', () => {
    expect(shouldAutoOpen({ ...base, row: { checkin_date: '2026-12-03' } })).toBe(false)
  })
  it('check-in d’hier seulement : ouvre', () => {
    expect(shouldAutoOpen({ ...base, row: { checkin_date: '2026-12-02' } })).toBe(true)
  })
  it('déjà ouverte aujourd’hui dans cet onglet : n’ouvre plus', () => {
    expect(shouldAutoOpen({ ...base, autoOpenedFor: '2026-12-03' })).toBe(false)
  })
  it('le lendemain dans le même onglet : rouvre', () => {
    expect(shouldAutoOpen({ ...base, today: '2026-12-04', loadedFor: '2026-12-04', row: { checkin_date: '2026-12-03' }, autoOpenedFor: '2026-12-03' })).toBe(true)
  })
  it('données pas encore chargées pour ce jour : n’ouvre pas', () => {
    expect(shouldAutoOpen({ ...base, loadedFor: null })).toBe(false)
    expect(shouldAutoOpen({ ...base, loadedFor: '2026-12-02' })).toBe(false)
  })
  it('jamais côté admin, ni profil inconnu, ni pendant l’écran de bienvenue', () => {
    expect(shouldAutoOpen({ ...base, role: 'admin' })).toBe(false)
    expect(shouldAutoOpen({ ...base, role: null })).toBe(false)
    expect(shouldAutoOpen({ ...base, onboarded: false })).toBe(false)
  })
})

describe('pré-remplissage de la routine', () => {
  it('coche ce que les réponses affirment clairement', () => {
    expect(routineChecksFromAnswers([2, 2, 2, 1, 2])).toEqual({
      'Je suis reposé': true, 'Pas de stress externe': true, 'Mindset stable': true,
    })
  })
  it('ne coche rien pour des réponses mitigées ou défavorables', () => {
    expect(routineChecksFromAnswers([1, 1, 1, 2, 2])).toEqual({})
    expect(routineChecksFromAnswers([0, 0, 0, 0, 0])).toEqual({})
    expect(routineChecksFromAnswers([2, 1, 2, 1, 1])).toEqual({ 'Mindset stable': true })
  })
  it('les libellés existent dans la routine pré-marché', async () => {
    const { readFileSync } = await import('node:fs')
    const src = readFileSync(new URL('../../components/dashboard/pages/PreMarket.tsx', import.meta.url), 'utf8')
    for (const label of Object.keys(routineChecksFromAnswers([2, 2, 2, 1, 2]))) expect(src).toContain(`'${label}'`)
  })
})

describe('jour du check-in = jour de la routine', () => {
  it('date locale du navigateur, pas UTC', () => {
    expect(localDayISO(new Date(2026, 11, 3, 23, 59))).toBe('2026-12-03')
    expect(localDayISO(new Date(2026, 0, 1, 0, 0))).toBe('2026-01-01')
  })
})

describe('migration daily_checkins', () => {
  it('une ligne par trader et par jour, RLS comme pre_market_routines, sans suppression', async () => {
    const { readFileSync } = await import('node:fs')
    const sql = readFileSync(new URL('../../supabase/migrations/20261203000001_daily_checkins.sql', import.meta.url), 'utf8')
    const code = sql.replace(/--[^\n]*/g, '')
    expect(code).toMatch(/create table if not exists public\.daily_checkins/)
    expect(code).toMatch(/unique \(user_id, checkin_date\)/)
    expect(code).toMatch(/status in \('fait', 'passe'\)/)
    expect(code).toMatch(/verdict in \('feu_vert', 'prudence', 'pause'\)/)
    expect(code).toMatch(/enable row level security/)
    const policies = [...code.matchAll(/create policy "[^"]+"\s+on public\.daily_checkins\s+for (\w+)\s+(using|with check) \(auth\.uid\(\) = user_id\);/g)]
    expect(policies.map(p => p[1])).toEqual(['select', 'insert', 'update'])
    expect(code).not.toMatch(/for delete|drop table|delete from|truncate/i)
  })
  it('les codes de réponse de la base sont ceux de QUESTIONS', async () => {
    const { readFileSync } = await import('node:fs')
    const sql = readFileSync(new URL('../../supabase/migrations/20261203000001_daily_checkins.sql', import.meta.url), 'utf8')
    for (const q of QUESTIONS) {
      expect(sql).toContain(`${q.field.padEnd(13)} text check (${q.field} in (${q.codes.map(c => `'${c}'`).join(', ')}))`)
    }
  })
})

describe('IA Mental : check-ins croisés avec la journée', () => {
  it('ajoute ce que le trader a fait ce jour-là, null hors période', async () => {
    const { buildCheckinStats } = await import('./ai-context')
    const fait = { status: 'fait', sleep: 'mal', energy: 'fatigue', mood: 'stresse', news: 'mauvaise', pressure: 'un_peu', score: 10, verdict: 'pause' }
    const vide = { status: 'passe', sleep: null, energy: null, mood: null, news: null, pressure: null, score: null, verdict: null }
    const stats = buildCheckinStats(
      [
        { checkin_date: '2026-12-03', ...fait },
        { checkin_date: '2026-12-02', ...vide },
        { checkin_date: '2026-11-01', ...fait, verdict: 'prudence' },
      ],
      [
        { session_date: '2026-12-03', pnl: -120.5, trades_count: 2 },
        { session_date: '2026-12-03', pnl: '20', trades_count: 1 },
      ],
      { from: '2026-11-15', to: '2026-12-03' },
    )
    expect(stats).toMatchObject({ total: 3, faits: 2, passes: 1, verdicts: { pause: 1, prudence: 1 } })
    expect(stats.jour_par_jour[0]).toMatchObject({ verdict: 'pause', journee: { a_trade: true, sessions: 2, trades: 3, pnl_jour: -100.5, resultat_jour: 'perte' } })
    expect(stats.jour_par_jour[1]).toEqual({ date: '2026-12-02', statut: 'passe', journee: { a_trade: false, sessions: 0, trades: 0, pnl_jour: 0, resultat_jour: 'aucun_trade' } })
    expect(stats.jour_par_jour[2]).toMatchObject({ verdict: 'prudence', journee: null })
  })
  it('le prompt contient la consigne de croisement', async () => {
    const { readFileSync } = await import('node:fs')
    const src = readFileSync(new URL('../../app/api/ai-coach-analysis/route.ts', import.meta.url), 'utf8')
    expect(src).toMatch(/CHECK-INS DU JOUR : s'il y en a, croise le verdict/)
    expect(src).toContain('buildCheckinStats(checkins, sessions')
  })
})
