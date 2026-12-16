/**
 * Cockpit de la page Productivité (grand écran, sans scroll) : règles pures.
 *
 *  - quand l'afficher (taille de la fenêtre) ;
 *  - quelle carte compte maintenant (bordure or, ambre si alerte) ;
 *  - combien de lignes de « Ma journée » tiennent dans la hauteur mesurée.
 *
 * Les hauteurs sont mesurées dans la page (ResizeObserver) : ici, aucun
 * nombre fixe de lignes, seulement le calcul.
 */

/** Fenêtre minimale du cockpit. En dessous : la page empilée. */
export const COCKPIT_MIN_WIDTH = 1600
export const COCKPIT_MIN_HEIGHT = 760
export const COCKPIT_QUERY = `(min-width: ${COCKPIT_MIN_WIDTH}px) and (min-height: ${COCKPIT_MIN_HEIGHT}px)`

export type CockpitCard = 'rit' | 'corps' | 'trade' | 'diff'

export interface HighlightInput {
  /** Alerte cardiaque en cours (signal brut, même masquée). */
  alert: boolean
  trading: boolean
  nowMin: number
  open: number
  sessionEnd: number
  /** Session notée (journal coché). */
  noted: boolean
  /** Publications faites (sur 3). */
  published: number
  /** Heure de clôture de la journée (minutes). */
  closeAt: number
}

/**
 * La carte qui compte maintenant. Alerte cardiaque : Corps, prioritaire.
 * Jour de bourse : Rituel avant l'ouverture, Corps pendant la session,
 * Trading après tant que la session n'est pas notée. Ensuite (et les jours
 * sans bourse) : Diffusion tant que les 3 publications ne sont pas faites,
 * jusqu'à l'heure de clôture.
 */
export function cockpitHighlight(i: HighlightInput): CockpitCard | null {
  if (i.alert) return 'corps'
  if (i.trading) {
    if (i.nowMin < i.open) return 'rit'
    if (i.nowMin < i.sessionEnd) return 'corps'
    if (!i.noted) return 'trade'
  }
  if (i.published < 3 && i.nowMin < i.closeAt) return 'diff'
  return null
}

/** Bouton « Clôturer » en or : heure de clôture passée, journée pas clôturée. */
export const closingDue = (nowMin: number, closeAt: number, closed: boolean) => nowMin >= closeAt && !closed

// ─── Ma journée : lignes qui tiennent ──────────────────────────────────

export type FitKind = 'block' | 'gap' | 'now'

export interface FitSizes {
  /** Hauteur disponible pour la liste (px). */
  avail: number
  /** Espace entre deux lignes (px). */
  rowGap: number
  /** Hauteur de chaque sorte de ligne (px). */
  h: Record<FitKind, number>
  /** Bouton du haut « N blocs passés » (px). */
  top: number
  /** Bouton du bas « Voir la suite de la journée » (px). */
  more: number
}

export interface FitResult<R> {
  /** Lignes à afficher, toujours terminées par un bloc entier. */
  rows: R[]
  /** Blocs passés remontés au-dessus (les derniers). */
  pastShown: number
  /** Blocs passés restés cachés (bouton du haut). */
  pastHidden: number
  /** Blocs qui ne tiennent pas (bouton du bas). */
  moreHidden: number
}

function take<R extends { kind: FitKind }>(rows: readonly R[], budget: number, sz: FitSizes) {
  let used = 0
  let cut = rows.length
  let blocks = 0
  for (let i = 0; i < rows.length; i++) {
    const add = sz.h[rows[i].kind] + (i > 0 ? sz.rowGap : 0)
    if (used + add > budget + 0.5) { cut = i; break }
    used += add
    if (rows[i].kind === 'block') blocks++
  }
  const out = rows.slice(0, cut)
  while (out.length && out[out.length - 1].kind !== 'block') out.pop()
  return { rows: out, blocks, all: cut === rows.length }
}

/**
 * Coupe « Ma journée » après le dernier bloc entier qui tient.
 * `rowsFor(k)` : lignes quand les k derniers blocs passés sont remontés
 * au-dessus des blocs à venir (k = 0 : à venir seulement).
 * D'abord ce qui vient ; s'il reste de la place, les derniers blocs passés.
 */
export function fitTimeline<R extends { kind: FitKind }>(
  rowsFor: (k: number) => readonly R[],
  pastCount: number,
  upcomingCount: number,
  sz: FitSizes,
): FitResult<R> {
  const topCost = (k: number) => (k < pastCount ? sz.top + sz.rowGap : 0)
  const base = rowsFor(0)
  let r = take(base, sz.avail - topCost(0), sz)
  if (!r.all) {
    // Tout ne tient pas : on garde la place du bouton « Voir la suite ».
    r = take(base, sz.avail - topCost(0) - sz.more - sz.rowGap, sz)
    return { rows: r.rows, pastShown: 0, pastHidden: pastCount, moreHidden: upcomingCount - r.blocks }
  }
  let best = { rows: r.rows, k: 0 }
  for (let k = 1; k <= pastCount; k++) {
    const t = take(rowsFor(k), sz.avail - topCost(k), sz)
    if (!t.all) break
    best = { rows: t.rows, k }
  }
  return { rows: best.rows, pastShown: best.k, pastHidden: pastCount - best.k, moreHidden: 0 }
}

/**
 * Tâches du cockpit : le Top 3, puis 2 tâches du reste (ouvertes d'abord).
 * `shown` : combien de lignes tiennent vraiment (mesuré dans la page).
 */
export function cockpitTaskPick<T extends { top?: boolean; done: boolean }>(today: readonly T[]) {
  const top = today.filter(t => t.top).slice(0, 3)
  const restOpen = today.filter(t => !t.top && !t.done)
  const restDone = today.filter(t => !t.top && t.done)
  const rest = [...restOpen, ...restDone].slice(0, 2)
  return { top, rest, restOpen: restOpen.length }
}
