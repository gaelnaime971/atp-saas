/** Formats de la page Productivité (heures en minutes dans la journée). */

const pad = (n: number) => String(n).padStart(2, '0')

/** 630 → "10:30" */
export function hm(minutes: number): string {
  const m = Math.floor(minutes)
  return `${pad(Math.floor(m / 60) % 24)}:${pad(((m % 60) + 60) % 60)}`
}

/** 45 → "45 min" · 60 → "1 h" · 90 → "1 h 30" */
export function durTxt(minutes: number): string {
  const m = Math.round(minutes)
  if (m < 60) return `${m} min`
  return `${Math.floor(m / 60)} h${m % 60 ? ` ${pad(m % 60)}` : ''}`
}

/** Compte à rebours : 412 → "06:52" · 3725 → "1:02:05" */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return `${h ? `${h}:${pad(m)}` : pad(m)}:${pad(s % 60)}`
}

/** Durée lisible arrondie à la minute supérieure : "7 min", "4 h 07". */
export function human(seconds: number): string {
  const m = Math.max(1, Math.ceil(seconds / 60))
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${pad(m % 60)}`
}

export const DAYS_FR = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
export const MONTHS_FR = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
]
export const DAY_LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

export const capitalize = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)

/** "Lundi 14 décembre" */
export function dateLabel(weekday: number, d: number, m: number): string {
  return `${capitalize(DAYS_FR[weekday])} ${d} ${MONTHS_FR[m - 1]}`
}

/** 13450 → "13 450" (espace fine insécable remplacée par une espace simple, rendu stable) */
export function groupDigits(n: number): string {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}
