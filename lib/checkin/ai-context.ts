/**
 * Check-ins du jour (table daily_checkins, 30 derniers jours) préparés
 * pour le prompt de l'analyse IA Mental (app/api/ai-coach-analysis).
 *
 * Données brutes, aucune inférence : pour chaque jour, le check-in
 * (réponses, forme, verdict) et ce que le trader a fait ce jour-là
 * (sessions du journal), pour que l'IA croise le verdict avec la journée.
 * `journee` vaut null quand le jour est hors de la période analysée
 * (sessions non chargées : on ne peut pas dire s'il a tradé).
 */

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
}

export interface CheckinDay {
  a_trade: boolean
  sessions: number
  trades: number
  pnl_jour: number
  resultat_jour: 'gain' | 'perte' | 'neutre' | 'aucun_trade'
}

export function buildCheckinStats(
  checkins: readonly CheckinAiRow[],
  sessions: readonly SessionAiRow[],
  period: { from: string; to: string },
) {
  const byDay = new Map<string, { sessions: number; trades: number; pnl: number }>()
  for (const s of sessions) {
    const d = byDay.get(s.session_date) ?? { sessions: 0, trades: 0, pnl: 0 }
    d.sessions += 1
    d.trades += Number(s.trades_count) || 0
    d.pnl += Number(s.pnl) || 0
    byDay.set(s.session_date, d)
  }

  const journee = (date: string): CheckinDay | null => {
    if (date < period.from || date > period.to) return null
    const d = byDay.get(date)
    if (!d) return { a_trade: false, sessions: 0, trades: 0, pnl_jour: 0, resultat_jour: 'aucun_trade' }
    const pnl = Math.round(d.pnl * 100) / 100
    return {
      a_trade: true,
      sessions: d.sessions,
      trades: d.trades,
      pnl_jour: pnl,
      resultat_jour: pnl > 0 ? 'gain' : pnl < 0 ? 'perte' : 'neutre',
    }
  }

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
          forme_sur_100: c.score,
          verdict: c.verdict,
          journee: journee(c.checkin_date),
        }
      : { date: c.checkin_date, statut: 'passe', journee: journee(c.checkin_date) }),
  }
}
