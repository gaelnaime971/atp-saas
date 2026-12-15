/**
 * Saisie du P&L d'une session : un sélecteur Gain / Perte / Break-even donne
 * le signe, le montant est toujours positif. En base, rien ne change : le P&L
 * reste un nombre signé (gain > 0, perte < 0, break-even = 0).
 */

export type PnlSide = 'gain' | 'loss' | 'be'

export interface PnlEntry {
  /** null tant que le trader n'a rien choisi (nouvelle session). */
  side: PnlSide | null
  /** Montant tel que tapé, sans signe (virgule ou point acceptés). */
  amount: string
}

export const EMPTY_PNL: PnlEntry = { side: null, amount: '' }

/** Montant positif lu dans le texte tapé : « 115,32 » ou « 115.32 » → 115.32. null si vide ou illisible. */
export function parseAmount(raw: string): number | null {
  const s = raw.replace(/[\s  $€]/g, '').replace(',', '.')
  if (!s || !/^\d*\.?\d*$/.test(s) || s === '.') return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

/**
 * Le trader tape dans le champ montant. Un signe tapé choisit le côté :
 * « -150 » → Perte 150, « +150 » → Gain 150. Le montant garde ce qui est tapé
 * (sans le signe) pour ne pas gêner la saisie en cours (« 0, » → « 0,5 »).
 */
export function typeAmount(prev: PnlEntry, raw: string): PnlEntry {
  let s = raw.trimStart()
  let side = prev.side
  if (/^[-−]/.test(s)) { side = 'loss'; s = s.replace(/^[-−]+/, '') }
  else if (s.startsWith('+')) { side = 'gain'; s = s.replace(/^\++/, '') }
  // Seuls chiffres, un séparateur décimal et espaces de milliers.
  s = s.replace(/[^\d.,\s]/g, '')
  return { side: side === 'be' ? null : side, amount: s }
}

/** Fin de saisie (sortie du champ) : un montant à 0 passe tout seul en Break-even. */
export function commitAmount(e: PnlEntry): PnlEntry {
  if (e.side === 'be') return e
  const n = parseAmount(e.amount)
  if (n === 0) return { side: 'be', amount: '' }
  return e
}

/** Choix du côté. Break-even vide le montant (champ désactivé, P&L = 0). */
export function selectSide(prev: PnlEntry, side: PnlSide): PnlEntry {
  if (side === 'be') return { side: 'be', amount: '' }
  return { side, amount: prev.side === 'be' ? '' : prev.amount }
}

/** P&L signé à enregistrer, ou null si la saisie n'est pas complète. */
export function signedPnl(e: PnlEntry): number | null {
  if (e.side === 'be') return 0
  if (e.side == null) return null
  const n = parseAmount(e.amount)
  if (n == null) return null
  if (n === 0) return 0
  return e.side === 'gain' ? n : -n
}

/** Message court sous le champ quand l'enregistrement est bloqué ; null si tout est bon. */
export function pnlProblem(e: PnlEntry): string | null {
  if (e.side == null) return 'Choisis Gain, Perte ou Break-even pour enregistrer.'
  if (e.side === 'be') return null
  if (!e.amount.trim()) return 'Indique le montant.'
  if (parseAmount(e.amount) == null) return 'Montant invalide : chiffres et une virgule seulement.'
  return null
}

/** Session existante : le sélecteur reprend le signe du P&L enregistré. */
export function fromSigned(pnl: number | null | undefined): PnlEntry {
  if (pnl == null || !Number.isFinite(Number(pnl))) return EMPTY_PNL
  const n = Number(pnl)
  if (n === 0) return { side: 'be', amount: '' }
  return { side: n > 0 ? 'gain' : 'loss', amount: String(Math.abs(n)).replace('.', ',') }
}
