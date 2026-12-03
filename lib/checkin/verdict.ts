/**
 * Check-in du jour : questions, points, verdicts et raisons.
 *
 * Repris tel quel de la maquette validée (maquette-checkin.html, classe
 * Component) : mêmes libellés, mêmes points, mêmes seuils, mêmes raisons.
 * Fonction pure, sans IA (tests : lib/checkin/checkin.test.ts).
 *
 * Une réponse est l'indice de l'option choisie (0, 1 ou 2, dans l'ordre
 * d'affichage), ou null tant que la question n'a pas de réponse. En base
 * (table daily_checkins), chaque réponse est enregistrée par son code.
 */

export type Answer = 0 | 1 | 2
export type Answers = readonly (Answer | null)[]
export type VerdictKey = 'feu_vert' | 'prudence' | 'pause'

export interface Question {
  /** Colonne de daily_checkins. */
  field: 'sleep' | 'energy' | 'mood' | 'news' | 'pressure'
  label: string
  options: readonly [string, string, string]
  /** Code enregistré en base pour chaque option. */
  codes: readonly [string, string, string]
  points: readonly [number, number, number]
}

export const QUESTIONS: readonly Question[] = [
  { field: 'sleep', label: 'Comment as-tu dormi ?', options: ['Mal', 'Moyen', 'Bien'], codes: ['mal', 'moyen', 'bien'], points: [2, 1, 0] },
  { field: 'energy', label: "Ton énergie aujourd'hui ?", options: ['Fatigué', 'Moyenne', 'En forme'], codes: ['fatigue', 'moyenne', 'en_forme'], points: [2, 1, 0] },
  { field: 'mood', label: "Ton état d'esprit ?", options: ['Stressé ou énervé', 'Un peu tendu', 'Calme'], codes: ['stresse', 'tendu', 'calme'], points: [2, 1, 0] },
  { field: 'news', label: 'Une nouvelle marquante depuis hier ?', options: ['Mauvaise', 'Rien de spécial', 'Très bonne'], codes: ['mauvaise', 'rien', 'tres_bonne'], points: [2, 0, 1] },
  { field: 'pressure', label: 'Besoin que la session rapporte ?', options: ['Oui, vraiment', 'Un peu', 'Non'], codes: ['oui', 'un_peu', 'non'], points: [2, 1, 0] },
]

const REASONS: readonly (readonly (string | null)[])[] = [
  ['Nuit difficile : ta concentration et ta patience baissent.', 'Nuit moyenne : surveille les signes de fatigue.', null],
  ['Fatigue : tes réflexes et ta lucidité ne sont pas au top.', 'Énergie moyenne : garde une session courte.', null],
  ['Stress ou colère : le risque de trade impulsif grimpe.', 'Un peu tendu : respire avant chaque entrée.', null],
  ['Mauvaise nouvelle : les émotions fortes passent dans les trades.', null, "Très bonne nouvelle : l'euphorie pousse à grossir ses positions."],
  ['Besoin de gagner : la pression fait sortir du plan.', 'Un peu de pression : ne cherche pas à te refaire.', null],
]

export const ALL_GOOD_REASON = "Tous les voyants sont au vert : profite d'être dans de bonnes conditions."

export interface VerdictCopy {
  kicker: string
  label: string
  title: string
  body: string
  /** Risque du jour : « Normal », « ÷ 2 » ou « 0 », jamais de pourcentage. */
  risk: 'Normal' | '÷ 2' | '0'
  riskShort: string
  riskNote: string
  rules: readonly string[]
  cta: string
}

export const VERDICTS: Record<VerdictKey, VerdictCopy> = {
  feu_vert: {
    kicker: 'FEU VERT', label: 'feu vert', title: 'Trade ton plan.',
    body: 'Tu es dans de bonnes conditions. Reste sur ton plan, rien que ton plan.',
    risk: 'Normal', riskShort: 'normal', riskNote: 'ton risque habituel, pas plus',
    rules: ['Risque habituel', 'Uniquement tes setups validés', 'Stop dès ta perte max du jour'],
    cta: "C'est parti",
  },
  prudence: {
    kicker: 'PRUDENCE', label: 'prudence', title: "Réduis ton risque aujourd'hui.",
    body: "Tu peux trader, mais avec moins d'exposition : moins de taille, moins de trades.",
    risk: '÷ 2', riskShort: '÷ 2', riskNote: 'la moitié de ton risque habituel',
    rules: ['Risque divisé par 2', '2 trades maximum', 'Stop après la 1re perte'],
    cta: "C'est noté, je réduis",
  },
  pause: {
    kicker: 'PAUSE', label: 'pause', title: "Pas de position aujourd'hui.",
    body: "Aujourd'hui, la meilleure décision de trading, c'est de ne pas trader.",
    risk: '0', riskShort: '0', riskNote: 'aucune position aujourd’hui',
    rules: ['Observe la séance sans trader', 'Fais ta revue ou un backtest', 'Reviens demain, la tête claire'],
    cta: "J'ai compris",
  },
}

export interface CheckinResult {
  /** Nombre de questions répondues (0 à 5). */
  answered: number
  /** Les 5 questions ont une réponse. */
  ready: boolean
  /** Somme des points (0 = parfait). */
  total: number
  /** Forme du jour sur 100. */
  score: number
  verdict: VerdictKey
  reasons: string[]
}

const isSet = (a: Answer | null | undefined): a is Answer => a !== null && a !== undefined

/** Calcul de la maquette, à l'identique. Le verdict n'a de sens que si `ready`. */
export function computeCheckin(answers: Answers): CheckinResult {
  let total = 0
  let has2 = false
  let answered = 0
  QUESTIONS.forEach((q, i) => {
    const a = answers[i]
    if (!isSet(a)) return
    answered += 1
    const p = q.points[a]
    total += p
    if (p === 2) has2 = true
  })
  const ready = answered === QUESTIONS.length

  let verdict: VerdictKey = 'feu_vert'
  if (ready) {
    const [sleep, , mood, news, pressure] = answers
    const pause = total >= 6
      || (news === 0 && mood === 0)
      || (pressure === 0 && (sleep === 0 || mood === 0))
    if (pause) verdict = 'pause'
    else if (total >= 3 || has2 || news !== 1) verdict = 'prudence'
  }

  const reasons: string[] = []
  QUESTIONS.forEach((_, i) => {
    const a = answers[i]
    if (!isSet(a)) return
    const r = REASONS[i][a]
    if (r) reasons.push(r)
  })
  if (!reasons.length) reasons.push(ALL_GOOD_REASON)

  return { answered, ready, total, score: Math.max(0, 100 - total * 10), verdict, reasons }
}

// ─── Base de données ───────────────────────────────────────────────

export type CheckinStatus = 'fait' | 'passe'

export interface DailyCheckinRow {
  checkin_date: string
  status: CheckinStatus
  sleep: string | null
  energy: string | null
  mood: string | null
  news: string | null
  pressure: string | null
  score: number | null
  verdict: VerdictKey | null
}

export const CHECKIN_COLUMNS = 'checkin_date, status, sleep, energy, mood, news, pressure, score, verdict'

/** Réponses (indices) → colonnes de daily_checkins pour un check-in « fait ». */
export function answersToRow(answers: Answers) {
  const res = computeCheckin(answers)
  if (!res.ready) throw new Error('Check-in incomplet')
  const row: Record<string, string | number> = { status: 'fait', score: res.score, verdict: res.verdict }
  QUESTIONS.forEach((q, i) => { row[q.field] = q.codes[answers[i] as Answer] })
  return row as { status: 'fait', score: number, verdict: VerdictKey } & Record<Question['field'], string>
}

/** Colonnes de daily_checkins → réponses (indices). Code inconnu → null. */
export function rowToAnswers(row: Pick<DailyCheckinRow, Question['field']> | null): (Answer | null)[] {
  return QUESTIONS.map(q => {
    const idx = row ? q.codes.indexOf(row[q.field] ?? '') : -1
    return idx >= 0 ? (idx as Answer) : null
  })
}

export const EMPTY_ANSWERS: readonly (Answer | null)[] = [null, null, null, null, null]
