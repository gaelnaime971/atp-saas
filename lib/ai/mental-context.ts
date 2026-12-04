/**
 * Données et consignes « mental » du prompt de l'analyse IA
 * (app/api/ai-coach-analysis) : routines pré-marché et check-ins du jour
 * des 30 derniers jours.
 *
 * Données brutes, aucune inférence côté serveur. Pour chaque routine et
 * chaque check-in, `journee` donne ce que le trader a fait ce jour-là
 * d'après son journal (sessions de la période analysée), pour que l'IA
 * croise l'état déclaré avec le résultat du MÊME jour. `journee` vaut null
 * quand le jour est hors de la période analysée (sessions non chargées :
 * on ne peut pas dire s'il a tradé).
 *
 * Les consignes ci-dessous ne citent que des clés présentes dans ces
 * données ou dans compactContext (garde : mental-context.test.ts).
 */

export interface RoutineAiRow {
  routine_date: string
  confidence: number | null
  mental_note: string | null
  bias: string | null
  checks: Record<string, boolean> | null
}

export interface CheckinAiRow {
  checkin_date: string
  status: string
  sleep: string | null
  energy: string | null
  mood: string | null
  news: string | null
  pressure: string | null
  score: number | null
  verdict: string | null
}

export interface SessionAiRow {
  session_date: string
  pnl: number | string | null
  trades_count: number | null
  setup?: string | null
}

export interface Journee {
  a_trade: boolean
  sessions: number
  trades: number
  pnl_jour: number
  resultat_jour: 'gain' | 'perte' | 'neutre' | 'aucun_trade'
  /** Moyenne des plan_score (0-10) des sessions du jour ; null si aucun renseigné. */
  plan_score_moyen: number | null
}

export interface Period { from: string; to: string }

function planScoreOf(setup: string | null | undefined): number | null {
  if (!setup) return null
  try {
    const v = (JSON.parse(setup) as { plan_score?: unknown }).plan_score
    const n = typeof v === 'string' ? Number(v) : v
    return typeof n === 'number' && Number.isFinite(n) ? n : null
  } catch {
    return null
  }
}

/** Journée de trading d'une date d'après le journal, ou null hors période. */
export function buildDayJournal(sessions: readonly SessionAiRow[], period: Period): (date: string) => Journee | null {
  const byDay = new Map<string, { sessions: number; trades: number; pnl: number; plans: number[] }>()
  for (const s of sessions) {
    const d = byDay.get(s.session_date) ?? { sessions: 0, trades: 0, pnl: 0, plans: [] }
    d.sessions += 1
    d.trades += Number(s.trades_count) || 0
    d.pnl += Number(s.pnl) || 0
    const plan = planScoreOf(s.setup)
    if (plan !== null) d.plans.push(plan)
    byDay.set(s.session_date, d)
  }
  return (date: string) => {
    if (date < period.from || date > period.to) return null
    const d = byDay.get(date)
    if (!d) return { a_trade: false, sessions: 0, trades: 0, pnl_jour: 0, resultat_jour: 'aucun_trade', plan_score_moyen: null }
    const pnl = Math.round(d.pnl * 100) / 100
    return {
      a_trade: true,
      sessions: d.sessions,
      trades: d.trades,
      pnl_jour: pnl,
      resultat_jour: pnl > 0 ? 'gain' : pnl < 0 ? 'perte' : 'neutre',
      plan_score_moyen: d.plans.length
        ? Math.round((d.plans.reduce((a, b) => a + b, 0) / d.plans.length) * 10) / 10
        : null,
    }
  }
}

/**
 * Routines pré-marché agrégées (ex-route ai-coach-analysis, logique
 * inchangée) + `journee` sur chaque entrée de routines_jour_par_jour.
 */
export function buildRoutineStats(
  routines: readonly RoutineAiRow[],
  sessions: readonly SessionAiRow[],
  period: Period,
) {
  const journee = buildDayJournal(sessions, period)

  // Couverture : % des jours de trading couverts par une routine (30j).
  const windowStartMs = Date.now() - 30 * 86400000
  const tradingDaysInWindow = new Set(
    sessions
      .filter(s => new Date(s.session_date + 'T00:00:00').getTime() >= windowStartMs)
      .map(s => s.session_date),
  )
  const routineDatesInWindow = new Set(routines.map(r => r.routine_date))
  let coveredCount = 0
  for (const d of tradingDaysInWindow) {
    if (routineDatesInWindow.has(d)) coveredCount++
  }

  // Confidence stats (ignore null = jamais touché le slider)
  const confVals = routines
    .map(r => r.confidence)
    .filter((c): c is number => typeof c === 'number')
  const confidence = {
    n_renseigne: confVals.length,
    moyenne: confVals.length
      ? Number((confVals.reduce((a, b) => a + b, 0) / confVals.length).toFixed(1))
      : null,
    min: confVals.length ? Math.min(...confVals) : null,
    max: confVals.length ? Math.max(...confVals) : null,
  }

  // Bias counts
  const biasCounts: Record<string, number> = {}
  for (const r of routines) {
    const b = (r.bias || '').trim() || 'non_renseigne'
    biasCounts[b] = (biasCounts[b] || 0) + 1
  }

  // Checks rate — agrège par label, calcule % de coche sur routines présentes
  const checkStats: Record<string, { coches: number, total: number }> = {}
  for (const r of routines) {
    if (!r.checks) continue
    for (const [label, val] of Object.entries(r.checks)) {
      const prev = checkStats[label] || { coches: 0, total: 0 }
      prev.total++
      if (val === true) prev.coches++
      checkStats[label] = prev
    }
  }
  const top_checks = Object.entries(checkStats)
    .map(([label, s]) => ({
      label,
      coches: s.coches,
      total: s.total,
      pct: s.total > 0 ? Math.round((s.coches / s.total) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 8)

  // 5 dernières notes mentales non-vides (triées desc par date)
  const notes_recent = routines
    .filter(r => (r.mental_note || '').trim().length > 0)
    .slice(0, 5)
    .map(r => ({ date: r.routine_date, note: (r.mental_note || '').trim() }))

  // Vue jour-par-jour (10 derniers), avec le résultat du MÊME jour.
  const routines_jour_par_jour = routines.slice(0, 10).map(r => {
    const checks = r.checks || {}
    const key_checks = ['Je suis reposé', 'Pas de stress externe', 'Mindset stable']
      .filter(k => k in checks)
      .map(k => ({ label: k, cochee: !!checks[k] }))
    return {
      date: r.routine_date,
      confidence: r.confidence,
      bias: r.bias || '',
      note: (r.mental_note || '').slice(0, 120),
      checks_mentaux: key_checks,
      journee: journee(r.routine_date),
    }
  })

  return {
    couverture: {
      routines_total: routines.length,
      trading_days: tradingDaysInWindow.size,
      couverts: coveredCount,
      pct: tradingDaysInWindow.size > 0
        ? Math.round((coveredCount / tradingDaysInWindow.size) * 100)
        : 0,
    },
    confidence,
    bias_counts: biasCounts,
    top_checks,
    notes_recent,
    routines_jour_par_jour,
  }
}

/** Check-ins du jour + `journee` sur chaque entrée de jour_par_jour. */
export function buildCheckinStats(
  checkins: readonly CheckinAiRow[],
  sessions: readonly SessionAiRow[],
  period: Period,
) {
  const journee = buildDayJournal(sessions, period)

  const verdicts: Record<string, number> = {}
  for (const c of checkins) {
    if (c.status === 'fait' && c.verdict) verdicts[c.verdict] = (verdicts[c.verdict] || 0) + 1
  }

  return {
    total: checkins.length,
    faits: checkins.filter(c => c.status === 'fait').length,
    passes: checkins.filter(c => c.status === 'passe').length,
    verdicts,
    jour_par_jour: checkins.slice(0, 30).map(c => c.status === 'fait'
      ? {
          date: c.checkin_date,
          statut: 'fait',
          nuit: c.sleep,
          energie: c.energy,
          etat_esprit: c.mood,
          nouvelle_marquante: c.news,
          besoin_que_la_session_rapporte: c.pressure,
          score_forme_checkin_sur_100: c.score,
          verdict: c.verdict,
          journee: journee(c.checkin_date),
        }
      : { date: c.checkin_date, statut: 'passe', journee: journee(c.checkin_date) }),
  }
}

// ─── Textes du prompt ──────────────────────────────────────────────

const JOURNEE_FIELDS = '"journee" (a_trade, sessions, trades, pnl_jour, resultat_jour, plan_score_moyen ; null si le jour est hors de la période analysée)'

export const ROUTINES_HEADER =
  `ROUTINES PRÉ-MARCHÉ — routine_stats (30 derniers jours — état déclaré AVANT chaque session, c'est la source la plus directe pour l'analyse mentale ; chaque entrée de routines_jour_par_jour porte sa ${JOURNEE_FIELDS}) :`

export const CHECKINS_HEADER =
  `CHECK-INS DU JOUR — checkin_stats (30 derniers jours — 5 questions posées à l'ouverture du dashboard, avant de trader ; statut "passe" = le trader a passé le check-in ; score_forme_checkin_sur_100 = score global du check-in sur 100, calculé sur les 5 réponses (100 = toutes favorables), ce n'est PAS l'énergie (l'énergie est la réponse energie) ; verdict feu_vert = risque habituel, prudence = risque divisé par 2 et 2 trades maximum, pause = aucune position ; chaque entrée de jour_par_jour porte sa ${JOURNEE_FIELDS}) :`

/** Bloc « mental » des INSTRUCTIONS (routines, check-ins, fallback). */
export const MENTAL_INSTRUCTIONS = `- BLOC MENTAL — OBLIGATOIRE. Le champ "analyse_mentale" est le différenciateur clé de ce produit (le trader a une formation neuroscience). PRIORITÉ ABSOLUE aux ROUTINES PRÉ-MARCHÉ ci-dessus (routine_stats) — c'est l'état déclaré AVANT la session (confidence, bias, checks_mentaux, note), la source la plus directe pour analyser le mental. Croise-les systématiquement avec le résultat du MÊME JOUR, donné par la "journee" de chaque entrée de routines_jour_par_jour (ignore les jours où "journee" est null) :
  * Corrèle confidence déclarée ↔ pnl_jour/resultat_jour observés (ex: "Les jours à confidence ≤5, tu fais -120$ moyenne vs +230$ au-dessus de 8 — l'auto-évaluation précède le résultat").
  * Corrèle checks_mentaux décochés ("Je suis reposé" ❌) ↔ plan_score_moyen bas ou pertes (ex: "4 jours sur 5 où tu n'as pas coché 'reposé' → plan_score_moyen chute à 4").
  * Cite des notes mentales récentes (notes_recent) QUAND ELLES EXPLIQUENT un résultat (ex: 'Note du 11/10 "fatigué" → -340$ ce jour-là').
  * Si couverture.pct <50% → le routine_stats n'est pas statistiquement significatif, mentionne-le et pousse "fais ta routine 2 semaines, on reparse".
  * Si routines absent/vide → verdict = "manque de données routine pour analyser le mental" + conseil_mental explicite.
  * CHECK-INS DU JOUR (checkin_stats) : s'il y en a, croise le verdict de chaque entrée de jour_par_jour (feu_vert, prudence, pause) avec sa "journee" (a_trade, trades, pnl_jour, resultat_jour) et signale les écarts avec dates et chiffres (ex : trades pris un jour en pause, plus de 2 trades un jour en prudence). Ignore les jours où "journee" est null. Si aucun écart, dis-le en une phrase.
  * Fallback historique : si pas assez de routines, utilise aussi mood_stats, meilleur_mood, notes_psycho_recentes, correlation_plan_score du context sessions (ce que l'IA avait avant).
Le verdict cite des chiffres réels issus de routine_stats. Le conseil_mental est une action MESURABLE fondée sur SES données (ex: "Coupe la session les jours où tu décoches 'reposé' : -75$ moyenne vs +180$ sinon" — PAS "reste calme" ni "respire", banalités interdites). tilt_signal enum strict {AUCUN, FAIBLE, MODERE, FORT} : AUCUN si régularité émotionnelle solide (confidence stable, checks mentaux ≥70% cochés dans top_checks) ET pas de chute de plan_score_moyen sur des jours de perte consécutifs ; FORT si écart >30% WR entre moods/confidence OU chute de plan_score_moyen >3 pts en série OU notes_recent mentionnent clairement "tilt/revanche/stress".`
