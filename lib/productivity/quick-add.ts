/**
 * Ajout rapide : on écrit naturellement, la phrase devient une tâche.
 *
 *   « Appeler un prospect demain 14h #business ! »
 *   → titre « Appeler un prospect », demain, 14:00, Business, Important
 *
 * Reconnaît : demain, un jour de la semaine (le prochain, jamais
 * aujourd'hui), 14h / 14h30 / 9:15, #catégorie, ! (important) et
 * !! (urgent), « top » ou * (Top 3). « aujourd'hui » et « ce soir »
 * sont retirés du titre.
 */

export type TaskCategory = 'trading' | 'corps' | 'business' | 'contenu' | 'perso'

export interface ParsedTask {
  title: string
  /** 0 = aujourd'hui, 1 = demain, 2..7 = dans n jours */
  day: number
  /** Nom du jour quand il a été écrit (« Vendredi »), sinon '' */
  dayLabel: string
  /** Heure en minutes dans la journée, ou null */
  at: number | null
  cat: TaskCategory
  /** 0 normal, 1 important, 2 urgent */
  prio: 0 | 1 | 2
  top: boolean
}

const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']

function categoryFromTag(tag: string): TaskCategory {
  const w = tag.toLowerCase()
  if (/trad|nq|ym|backtest/.test(w)) return 'trading'
  if (/sport|padel|m[ée]dit|mental|corps|sant/.test(w)) return 'corps'
  if (/cont|insta|reel|twit|post|discord|vid/.test(w) || w === 'x') return 'contenu'
  if (/perso|famil|maison/.test(w)) return 'perso'
  return 'business'
}

function categoryFromTitle(title: string): TaskCategory {
  if (/appel|prospect|client|coaching|factur|mail|whop/i.test(title)) return 'business'
  if (/reel|post|thread|vid|r[ée]cap/i.test(title)) return 'contenu'
  if (/backtest|trade|setup|session/i.test(title)) return 'trading'
  if (/padel|sport|m[ée]dit|courir|salle/i.test(title)) return 'corps'
  return 'perso'
}

/**
 * @param text    la saisie brute
 * @param weekday jour de la semaine d'aujourd'hui (0 = dimanche), dans le fuseau de l'admin
 */
export function parseQuickAdd(text: string, weekday: number): ParsedTask {
  let s = ` ${text} `
  const out: ParsedTask = { title: '', day: 0, dayLabel: '', at: null, cat: 'perso', prio: 0, top: false }
  let cat: TaskCategory | null = null

  const tm = s.match(/\s(\d{1,2})\s?(?:h|:)\s?(\d{2})?(?=\s)/i)
  if (tm) {
    const h = Number(tm[1])
    const m = tm[2] ? Number(tm[2]) : 0
    if (h < 24 && m < 60) {
      out.at = h * 60 + m
      s = s.replace(tm[0], ' ')
    }
  }
  if (/\sdemain\s/i.test(s)) {
    out.day = 1
    s = s.replace(/\sdemain\s/i, ' ')
  }
  s = s.replace(/\s(aujourd[’']hui|ce soir)\s/i, ' ')
  const dm = s.match(/\s(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\s/i)
  if (dm) {
    let dd = (DAYS.indexOf(dm[1].toLowerCase()) - weekday + 7) % 7
    if (dd === 0) dd = 7
    out.day = dd
    out.dayLabel = dm[1].charAt(0).toUpperCase() + dm[1].slice(1).toLowerCase()
    s = s.replace(dm[0], ' ')
  }
  const tg = s.match(/\s#([^\s#]+)/)
  if (tg) {
    cat = categoryFromTag(tg[1])
    s = s.replace(tg[0], ' ')
  }
  const pm = s.match(/\s(!{1,2})(?=\s)/)
  if (pm) {
    out.prio = pm[1].length as 1 | 2
    s = s.replace(pm[0], ' ')
  }
  if (/\s(top|\*)\s/i.test(s)) {
    out.top = true
    s = s.replace(/\s(top|\*)\s/i, ' ')
  }
  const title = s.replace(/\s+/g, ' ').trim()
  out.title = title ? title.charAt(0).toUpperCase() + title.slice(1) : ''
  out.cat = cat ?? categoryFromTitle(title)
  return out
}
