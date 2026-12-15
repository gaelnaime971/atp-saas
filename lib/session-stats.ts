import type { TradingSession } from '@/lib/types'

/**
 * Agrégats des trading_sessions côté client.
 *
 * Toutes les fonctions consomment une liste de sessions déjà filtrée
 * par l'appelant (accounts, période, instrument, etc.) — elles ne
 * connaissent aucun filtre métier. Retours en Map keyed par la
 * dimension d'agrégation (jour, semaine, instrument, jour-de-semaine…).
 */

export interface DayStats {
  pnl: number
  count: number   // somme des trades_count sur les sessions du jour
}

/**
 * Convertit une Date en clé "YYYY-MM-DD" en heure locale.
 * NE PAS utiliser toISOString().split('T')[0] car ça décale d'un jour
 * pour les timezones à l'est (le 23h59 local passe au lendemain UTC).
 */
export function toDateKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/**
 * Groupe les sessions par jour ("YYYY-MM-DD").
 * Somme les pnl + trades_count des sessions du même jour.
 */
export function groupByDay(sessions: TradingSession[]): Map<string, DayStats> {
  const map = new Map<string, DayStats>()
  for (const s of sessions) {
    const key = s.session_date  // déjà au format 'YYYY-MM-DD' en base
    const prev = map.get(key) ?? { pnl: 0, count: 0 }
    map.set(key, {
      pnl: prev.pnl + Number(s.pnl),
      count: prev.count + (Number(s.trades_count) || 0),
    })
  }
  return map
}

// ═══════════════════════════════════════════════════════════════
// ATP Score — 7 axes normalisés 0-100 + score global
// ═══════════════════════════════════════════════════════════════

export type AtpAxisKey = 'winrate' | 'pf' | 'plan' | 'consistency' | 'rr' | 'risk' | 'prep'

export interface AtpAxis {
  key: AtpAxisKey
  label: string
  score: number | null   // 0-100 arrondi, null si data insuffisante
  /** Raison de l'attente quand score est null (ex. « au moins 3 pertes enregistrées »), sinon null. */
  pending: string | null
  explain: string        // pour tooltip riche
}

export type AtpTone = 'warn' | 'profit' | 'accent' | 'neutral'

export interface AtpScore {
  score: number | null    // moyenne arrondie des axes valides, null si <3 valides
  label: string           // "À travailler" / "Correct" / "Solide" / "Excellent" / "Insuffisant"
  tone: AtpTone
  axes: AtpAxis[]         // toujours 7, ordre stable
  validCount: number      // combien d'axes ont un score non-null
}

/**
 * Parse safely le champ setup (JSON string ou null) d'une session.
 * Renvoie un objet vide si absent ou malformé.
 */
function parseSetup(setup: string | null | undefined): Record<string, unknown> {
  if (!setup) return {}
  try {
    const v = JSON.parse(setup)
    return typeof v === 'object' && v !== null ? v as Record<string, unknown> : {}
  } catch {
    return {}
  }
}

/**
 * Note de l'axe « Gestion du risque » à partir du ratio perte max / perte moyenne
 * (formule validée en octobre) : ratio 1 → 100, 3 → 55, 5 ou plus → 0,
 * linéaire entre ces points, jamais au-dessus de 100.
 */
export function riskScoreFromRatio(ratio: number): number {
  if (Number.isNaN(ratio)) return 0
  if (ratio <= 1) return 100
  if (ratio <= 3) return 100 - (ratio - 1) * 22.5
  if (ratio < 5) return 55 - (ratio - 3) * 27.5
  return 0
}

/** Note d'axe arrondie et bornée à 0-100 ; null reste null (axe en attente). */
function axisScore(v: number | null): number | null {
  if (v == null || !Number.isFinite(v)) return null
  return Math.max(0, Math.min(100, Math.round(v)))
}

function num(v: unknown): number | null {
  if (v == null) return null
  const n = Number(v)
  return isFinite(n) ? n : null
}

/**
 * Calcule l'ATP Score à partir des sessions brutes + routines pré-marché
 * optionnelles. Aucune dépendance à une analyse IA — le score est toujours
 * disponible dès que le trader a suffisamment de sessions (minimum 3 axes
 * valides).
 *
 * Formules détaillées dans les commentaires de chaque axe. Chaque axe
 * qui n'a pas assez de data renvoie score null + `pending` (sa raison) :
 * exclu de la moyenne globale, affiché « en attente » dans le radar,
 * jamais dessiné à 0.
 *
 * Paramètre `routines` OPTIONNEL : si absent, l'axe "Préparation" (axe 7)
 * renvoie null et les 6 autres restent intacts. Rétrocompatible avec les
 * anciens call-sites qui passaient juste sessions.
 */
export function atpScore(
  sessions: TradingSession[],
  routines?: readonly { routine_date: string }[],
): AtpScore {
  // ─── Axe 1 : Win Rate (linéaire direct 0-100) ───
  const wins = sessions.filter(s => s.result === 'win').length
  const wrScore = sessions.length > 0 ? (wins / sessions.length) * 100 : null

  // ─── Axe 2 : Profit Factor ───
  // pf < 1 → pf*50 ; pf ≥ 1 → 50 + (pf-1)*25 capé 100
  const grossProfit = sessions.filter(s => Number(s.pnl) > 0).reduce((a, s) => a + Number(s.pnl), 0)
  const grossLoss = Math.abs(sessions.filter(s => Number(s.pnl) < 0).reduce((a, s) => a + Number(s.pnl), 0))
  let pfScore: number | null = null
  if (grossLoss > 0) {
    const pf = grossProfit / grossLoss
    pfScore = pf < 1 ? pf * 50 : Math.min(100, 50 + (pf - 1) * 25)
  } else if (grossProfit > 0) {
    pfScore = 100  // aucune perte = perfect
  }

  // ─── Axe 3 : Respect du plan (moyenne plan_score 0-10 × 10) ───
  const plans = sessions
    .map(s => num(parseSetup(s.setup)['plan_score']))
    .filter((v): v is number => v !== null)
  const planScore = plans.length >= 3
    ? (plans.reduce((a, b) => a + b, 0) / plans.length) * 10
    : null

  // ─── Axe 4 : Régularité (consistency propfirm : bestDay / total) ───
  const byDay = groupByDay(sessions)
  const dailyPnls = Array.from(byDay.values()).map(d => d.pnl)
  const totalProfit = dailyPnls.reduce((a, b) => a + b, 0)
  let consistencyScore: number | null = null
  if (dailyPnls.length >= 3) {
    if (totalProfit <= 0) {
      consistencyScore = 0  // perdant global → régularité 0
    } else {
      const bestDay = Math.max(...dailyPnls)
      const share = bestDay / totalProfit
      // share=0.3 → 100 · share=0.5 → 50 · share=0.7 → 0
      consistencyScore = Math.max(0, 100 - (share - 0.3) * 250)
    }
  }

  // ─── Axe 5 : Ratio R:R (moyenne r_value) ───
  const rVals = sessions
    .map(s => num(parseSetup(s.setup)['r_value']))
    .filter((v): v is number => v !== null)
  let rrScore: number | null = null
  if (rVals.length >= 3) {
    const avgR = rVals.reduce((a, b) => a + b, 0) / rVals.length
    rrScore = avgR < 1 ? avgR * 50 : Math.min(100, 50 + (avgR - 1) * 25)
  }

  // ─── Axe 6 : Gestion du risque (max_loss / avg_loss) ───
  const losses = sessions.filter(s => Number(s.pnl) < 0).map(s => Math.abs(Number(s.pnl)))
  let riskScore: number | null = null
  if (losses.length >= 3) {
    const maxL = Math.max(...losses)
    const avgL = losses.reduce((a, b) => a + b, 0) / losses.length
    if (avgL > 0) {
      riskScore = riskScoreFromRatio(maxL / avgL)
    }
  }

  // ─── Axe 7 : Préparation (régularité pure de la routine pré-marché) ───
  // Règle "C intelligent" : on ne note QUE l'existence d'une routine à la
  // date d'un jour de trading, JAMAIS son contenu (checks, confidence, bias).
  // → Impossible de tricher pour gratter du score en remplissant bidon.
  // → Impossible d'être pénalisé pour avoir déclaré "stressé" / "pas reposé".
  // L'état réel déclaré ne sert qu'à l'IA Mental et aux corrélations futures.
  //
  // Fenêtre : 30 derniers jours calendaires (fixe, pas 30 jours de trading).
  // Seuil : minimum 3 jours de trading dans la fenêtre, sinon axe = null
  // (même seuil que les 5 autres axes qui ont besoin de 3 données).
  //
  // Distincte de l'axe "Régularité" (consistency) qui mesure la constance
  // des RÉSULTATS pnl, pas de la préparation.
  let prepScore: number | null = null
  if (routines) {
    const windowStartMs = Date.now() - 30 * 86400000
    const tradingDaysInWindow = new Set(
      sessions
        .filter(s => {
          const t = new Date(s.session_date + 'T00:00:00').getTime()
          return t >= windowStartMs
        })
        .map(s => s.session_date),
    )
    const routineDatesInWindow = new Set(
      routines
        .filter(r => {
          const t = new Date(r.routine_date + 'T00:00:00').getTime()
          return t >= windowStartMs
        })
        .map(r => r.routine_date),
    )
    if (tradingDaysInWindow.size >= 3) {
      let covered = 0
      for (const d of tradingDaysInWindow) {
        if (routineDatesInWindow.has(d)) covered++
      }
      prepScore = (covered / tradingDaysInWindow.size) * 100
    }
  }

  // Un axe sans assez de données n'a pas de note : il est « en attente » avec
  // sa raison, n'est jamais dessiné à 0 et ne compte pas dans le score global.
  const axis = (key: AtpAxisKey, label: string, raw: number | null, pending: string, explain: string): AtpAxis => {
    const score = axisScore(raw)
    return { key, label, score, pending: score == null ? pending : null, explain }
  }
  const axes: AtpAxis[] = [
    axis('winrate', 'Win Rate', wrScore, 'au moins 1 session enregistrée',
      'Pourcentage de sessions gagnantes. Direct : 55% WR → 55/100.'),
    axis('pf', 'Profit Factor', pfScore, 'au moins 1 session gagnante ou perdante',
      'Somme des gains ÷ somme des pertes. PF=1 → 50, PF=2 → 75, PF≥3 → 100.'),
    axis('plan', 'Respect plan', planScore, 'au moins 3 sessions avec une note de respect du plan',
      'Moyenne de tes plan_score (0-10) × 10. Minimum 3 sessions avec plan_score renseigné.'),
    axis('consistency', 'Régularité', consistencyScore, 'au moins 3 jours de trading',
      'Consistency propfirm : meilleur jour ÷ total. ≤30% du total → 100, plus élevé fait baisser la note.'),
    axis('rr', 'Ratio R:R', rrScore, 'au moins 3 sessions avec un R renseigné',
      'Moyenne de tes r_value. R=1 → 50, R=2 → 75, R≥3 → 100. Minimum 3 sessions avec r_value renseigné.'),
    axis('risk', 'Gestion risque', riskScore, 'au moins 3 pertes enregistrées',
      'Cohérence de la taille de tes pertes : plus grosse perte ÷ perte moyenne. Ratio 1 → 100, 3 → 55, 5 ou plus → 0. Minimum 3 pertes.'),
    axis('prep', 'Préparation', prepScore, 'au moins 3 jours de trading sur les 30 derniers jours',
      '% des jours de trading (30 derniers) où tu as enregistré ta routine pré-marché. Note la régularité, jamais le contenu — ton honnêteté ne baisse jamais ton score.'),
  ]

  const valid = axes.filter(a => a.score !== null)
  if (valid.length < 3) {
    return { score: null, label: 'Insuffisant', tone: 'neutral', axes, validCount: valid.length }
  }

  const globalScore = Math.round(valid.reduce((s, a) => s + (a.score as number), 0) / valid.length)
  let label: string
  let tone: AtpTone
  if (globalScore < 40)      { label = 'À travailler'; tone = 'warn'   }
  else if (globalScore < 60) { label = 'Correct';      tone = 'warn'   }
  else if (globalScore < 80) { label = 'Solide';       tone = 'profit' }
  else                       { label = 'Excellent';    tone = 'accent' }

  return { score: globalScore, label, tone, axes, validCount: valid.length }
}

// ─── Affichage de la carte : mention « Provisoire » ───────────────

/** En dessous de ce nombre d'axes notés, la mention de la carte est « Provisoire ». */
export const ATP_MIN_AXES_FINAL = 5

/**
 * Mention et ton affichés par la carte ATP Score. Moins de 5 axes notés :
 * « Provisoire » en ton neutre (ni vert ni or). Le score lui-même ne change pas.
 */
export function atpScoreDisplay(r: Pick<AtpScore, 'label' | 'tone' | 'validCount'>): { label: string; tone: AtpTone; provisional: boolean } {
  if (r.validCount < ATP_MIN_AXES_FINAL) return { label: 'Provisoire', tone: 'neutral', provisional: true }
  return { label: r.label, tone: r.tone, provisional: false }
}
