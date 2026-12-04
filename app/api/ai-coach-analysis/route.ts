import { NextResponse, after } from 'next/server'
import { GROQ_TEXT_MODEL } from '@/lib/ai/groq-models'
import { createClient } from '@/lib/supabase/server'
import { computeStats, compactContext, type SessionRow, type BacktestRow, type MetricsOptions } from '@/lib/trader-metrics'
import {
  CHECKINS_HEADER, MENTAL_INSTRUCTIONS, ROUTINES_HEADER,
  buildCheckinStats, buildRoutineStats, type CheckinAiRow, type RoutineAiRow,
} from '@/lib/ai/mental-context'
import { requireMember, checkAndCount, recordUsage, buildQuotaResponse, buildProviderErrorResponse } from '@/lib/ai/quota'

interface RequestBody {
  from?: string
  to?: string
  periodLabel?: string
  instrument?: string | null
  accountId?: string | null
  direction?: string | null
}

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GROQ_API_KEY
    if (!apiKey) return buildProviderErrorResponse({ route: '/api/ai-coach-analysis', detail: 'GROQ_API_KEY missing' })

    const auth = await requireMember()
    if (auth instanceof Response) return auth
    const { user, isAdmin } = auth
    const supabase = await createClient()

    // Defaults to last 60 days for backwards compatibility
    let body: RequestBody = {}
    try { body = (await request.json()) as RequestBody } catch { /* empty body OK */ }

    const todayISO = new Date().toISOString().slice(0, 10)
    const sixtyDaysAgo = new Date()
    sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60)
    const defaultFrom = sixtyDaysAgo.toISOString().slice(0, 10)

    const opts: MetricsOptions = {
      from: body.from || defaultFrom,
      to: body.to || todayISO,
      periodLabel: body.periodLabel,
      instrument: body.instrument || null,
      accountId: body.accountId || null,
      direction: body.direction || null,
    }

    // Routines pré-marché : fenêtre 30 derniers jours. Fournit à l'IA
    // Mental l'état déclaré AVANT chaque session (confidence, bias,
    // checks, notes). Fenêtre indépendante de opts.from (le prompt ne
    // peut pas raisonnablement regarder 60 jours de routines sans
    // exploser le contexte).
    const routinesFromDate = new Date()
    routinesFromDate.setDate(routinesFromDate.getDate() - 30)
    const routinesFrom = routinesFromDate.toISOString().slice(0, 10)

    const [sessionsRes, backtestsRes, routinesRes, checkinsRes] = await Promise.all([
      supabase.from('trading_sessions')
        .select('session_date,pnl,result,trades_count,instrument,setup,notes')
        .eq('trader_id', user.id)
        .gte('session_date', opts.from)
        .lte('session_date', opts.to)
        .order('session_date', { ascending: false }),
      supabase.from('backtests')
        .select('date,instrument,direction,setup_types,signals,has_confluence,r_result,result,notes')
        .eq('trader_id', user.id)
        .gte('date', opts.from)
        .lte('date', opts.to),
      supabase.from('pre_market_routines')
        .select('routine_date,confidence,mental_note,bias,checks')
        .eq('user_id', user.id)
        .gte('routine_date', routinesFrom)
        .order('routine_date', { ascending: false }),
      // Check-ins du jour : même fenêtre de 30 jours que les routines.
      supabase.from('daily_checkins')
        .select('checkin_date,status,sleep,energy,mood,news,pressure,score,verdict')
        .eq('user_id', user.id)
        .gte('checkin_date', routinesFrom)
        .order('checkin_date', { ascending: false }),
    ])

    const sessions = (sessionsRes.data || []) as SessionRow[]
    const backtests = (backtestsRes.data || []) as BacktestRow[]
    const routines = (routinesRes.data || []) as RoutineAiRow[]
    const checkins = (checkinsRes.data || []) as CheckinAiRow[]

    if (sessions.length === 0 && backtests.length === 0) {
      return NextResponse.json({ error: 'Pas assez de données sur cette période. Enregistre au moins 1 session ou 1 backtest dans la plage choisie.' }, { status: 400 })
    }

    const stats = computeStats(sessions, backtests, opts)
    const context = compactContext(stats, { currency: 'usd' }) // montants en dollars : clés *_usd
    // Routines et check-ins : chaque jour porte sa « journee » (sessions du
    // journal sur la période analysée), cf. lib/ai/mental-context.ts.
    const period = { from: opts.from, to: opts.to }
    const routine_stats = buildRoutineStats(routines, sessions, period)
    const checkin_stats = buildCheckinStats(checkins, sessions, period)

    const prompt = `Tu es un coach trading senior expert (10+ ans d'expérience prop firm). Tu analyses les données réelles de ton élève sur la période "${stats.period_label}" pour lui donner un diagnostic complet, nuancé et ACTIONNABLE. Ton ton est exigeant mais bienveillant, direct, sans banalités.

DONNÉES DU TRADER (${stats.period_from} → ${stats.period_to}, ${stats.sessions_count} sessions):
${JSON.stringify(context, null, 2)}

${ROUTINES_HEADER}
${JSON.stringify(routine_stats, null, 2)}

${CHECKINS_HEADER}
${JSON.stringify(checkin_stats, null, 2)}

INSTRUCTIONS:
- DEVISE: tous les montants du trader sont en DOLLARS AMÉRICAINS (USD). Cite les chiffres avec le symbole "$" UNIQUEMENT, JAMAIS "€" ni "EUR". Exemples: "PnL de +2 400 $", "drawdown de -850 $", "objectif 500 $/jour". Aucune mention d'euros nulle part.
- Base TOUTES tes observations sur les chiffres ci-dessus. Cite des chiffres précis (ex: "Tu fais 65% WR sur YM mais seulement 38% sur NQ").
- Identifie les VRAIS patterns (ex: revenge trading, plan score qui chute le vendredi, pertes plus grosses que gains, drawdown rapide après une série de gains, etc.)
- Sois nuancé: un faible win rate avec un fort R:R peut être OK.
- Si une donnée manque (instrument unique, peu de sessions, etc.), dis-le.
- Pour les "instruments_analysis", ne renvoie que les instruments présents dans top_instruments.
- Notes /10: sois honnête, pas de complaisance, mais reste cohérent avec les données.
${MENTAL_INSTRUCTIONS}

Réponds UNIQUEMENT en JSON valide avec EXACTEMENT cette structure:
{
  "verdict_general": "2-3 phrases nuancées qui résument l'état général basé sur les chiffres",
  "trend_global": "PROGRESSION ou STAGNATION ou DEGRADATION",
  "trend_explanation": "1 phrase qui justifie la tendance avec les chiffres de tendance_recent_vs_older (recent vs older)",
  "forces": [
    { "titre": "Titre court 4-6 mots", "detail": "2-3 phrases concrètes basées sur les chiffres", "impact": "ÉLEVÉ" }
  ],
  "faiblesses": [
    { "titre": "Titre court 4-6 mots", "detail": "2-3 phrases concrètes basées sur les chiffres", "impact": "ÉLEVÉ", "fix": "Action précise pour corriger ce point" }
  ],
  "patterns_detectes": [
    { "titre": "Pattern court", "detail": "Explication factuelle", "frequence": "X% des sessions ou X sessions sur Y" }
  ],
  "alertes": [
    { "niveau": "CRITIQUE", "message": "Message court et direct" }
  ],
  "actions_semaine": [
    { "action": "Action précise et mesurable", "priorite": "HAUTE", "metric_cible": "Comment mesurer le succès (chiffre concret)" }
  ],
  "instruments_analysis": [
    { "instrument": "YM", "verdict": "Verdict basé sur les chiffres pour cet instrument", "conseil": "Conseil spécifique à cet instrument" }
  ],
  "plan_jour_type": {
    "matin": "Routine pré-marché concrète (3-4 actions)",
    "session": "Comment aborder la session (règles claires)",
    "post_session": "Debriefing concret (questions à se poser)"
  },
  "objectifs_realistes": {
    "court_terme": "Objectif chiffré sur 7 jours",
    "moyen_terme": "Objectif chiffré sur 30 jours",
    "long_terme": "Objectif chiffré sur 90 jours"
  },
  "stop_doing": ["3 à 5 actions concrètes à arrêter"],
  "keep_doing": ["3 à 5 actions concrètes à garder"],
  "discipline_note_sur_10": 7,
  "psychologie_note_sur_10": 6,
  "methode_note_sur_10": 8,
  "gestion_risque_note_sur_10": 7,
  "consistance_note_sur_10": 5,
  "force_mentale_note_sur_10": 6,
  "analyse_mentale": {
    "verdict": "1-2 phrases citant des chiffres réels de mood_stats/correlation_plan_score/notes_psycho_recentes. Ex: 'En 😊 tu fais 65% WR contre 32% en 😐 — ton état émotionnel est ton premier levier.'",
    "tilt_signal": "AUCUN ou FAIBLE ou MODERE ou FORT",
    "tilt_explication": "1 phrase sur le déclencheur observé dans les données. Ex: 'ton respect du plan chute de 8 à 4 après 2 pertes consécutives.' Si tilt_signal=AUCUN, décris pourquoi la régularité est bonne.",
    "regularite_emotionnelle_note_sur_10": 7,
    "conseil_mental": "1 action MESURABLE basée sur SES données. Ex: 'Coupe la session à la 2e perte : ton respect du plan chute de 8 à 4 après.' PAS de banalités type 'reste calme' / 'respire' / 'garde ton sang-froid'."
  },
  "message_motivant": "1 phrase puissante de coach, pas une banalité"
}

Donne 3 à 5 forces, 3 à 5 faiblesses, 2 à 4 patterns, 0 à 3 alertes, 3 à 5 actions_semaine.
IMPORTANT: réponds UNIQUEMENT le JSON, rien d'autre.`

    // ─── Quota IA : check + increment atomique AVANT fetch Groq ───
    // Comportement selon AI_QUOTA_MODE (défaut 'off' = bypass total).
    const quota = await checkAndCount(user.id, 'coach-analysis', isAdmin)
    if (!quota.allowed) return buildQuotaResponse(quota)

    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: GROQ_TEXT_MODEL,
        max_tokens: 4000,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: prompt }],
      }),
    })

    const data = await r.json()
    if (!r.ok || data.error) {
      return buildProviderErrorResponse({
        route: '/api/ai-coach-analysis', model: GROQ_TEXT_MODEL, status: r.status, detail: data.error,
      })
    }

    // ─── Record usage réel APRÈS retour Groq, via after() ───
    const usage = data.usage as { prompt_tokens?: number; completion_tokens?: number } | undefined
    if (usage) {
      after(async () => {
        await recordUsage(user.id, 'coach-analysis', {
          tokensIn: usage.prompt_tokens ?? 0,
          tokensOut: usage.completion_tokens ?? 0,
          model: GROQ_TEXT_MODEL,
        })
      })
    }

    const text = data.choices?.[0]?.message?.content || ''
    return NextResponse.json({ analysis: text, stats })
  } catch (err) {
    return buildProviderErrorResponse({ route: '/api/ai-coach-analysis', model: GROQ_TEXT_MODEL, detail: err })
  }
}
