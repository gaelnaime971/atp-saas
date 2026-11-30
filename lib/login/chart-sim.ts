/**
 * Graphique de la page /login : données FICTIVES, simulation à graine fixe.
 *
 * Reprise telle quelle de la maquette validée (maquette-connexion.html) :
 * même graine, mêmes bornes, même marche aléatoire. Aucune donnée de marché
 * réelle, aucun appel réseau.
 */

export const SIM_CANDLES = 64
export const SIM_LO = 21410
export const SIM_HI = 21550
const TICKS = 12
const SEED = 20261130

/** Niveaux fixes du « plan » dessinés sur le graphique (en % de la hauteur, depuis le haut). */
export const PLAN_LEVELS = {
  target: 28.571,
  entryTop: 57.143,
  entryHeight: 10.714,
  stop: 80,
} as const

/** Graduations de l'axe des prix (valeur, position en % depuis le haut). */
export const PRICE_TICKS: { label: string; top: number }[] = [
  { label: '21 540', top: 7.143 },
  { label: '21 510', top: 28.571 },
  { label: '21 480', top: 50 },
  { label: '21 450', top: 71.429 },
  { label: '21 420', top: 92.857 },
]

export interface Candle { o: number; h: number; l: number; c: number; v: number }

export interface ChartSim {
  candles: Candle[]
  /** Avance d'un tick (une bougie = 12 ticks). */
  advance(): void
}

export function createChartSim(): ChartSim {
  let seed = SEED >>> 0
  const rand = () => {
    seed = (seed + 0x6d2b79f5) >>> 0
    let t = seed
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const gauss = () => {
    let u = 0
    let v = 0
    while (u === 0) u = rand()
    while (v === 0) v = rand()
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
  }

  const candles: Candle[] = []
  let k = 0
  let tick = 0
  let price = 21452

  const openCandle = () => {
    const o = Math.round(price * 4) / 4
    candles.push({ o, h: o, l: o, c: o, v: 0 })
    if (candles.length > SIM_CANDLES) candles.shift()
    k += 1
    tick = 0
  }
  const step = () => {
    const target = 21476 + 34 * Math.sin((2 * Math.PI * (k + tick / TICKS)) / 90)
    price += 0.06 * (target - price) + 1.8 * gauss()
    price = Math.min(21544, Math.max(21416, price))
    const p = Math.round(price * 4) / 4
    const c = candles[candles.length - 1]
    c.c = p
    if (p > c.h) c.h = p
    if (p < c.l) c.l = p
    c.v += 30 + Math.abs(gauss()) * 70
  }

  for (let i = 0; i < SIM_CANDLES; i += 1) {
    openCandle()
    for (let j = 0; j < TICKS; j += 1) { tick = j; step() }
  }
  tick = TICKS

  return {
    candles,
    advance() {
      if (tick >= TICKS) openCandle()
      step()
      tick += 1
    },
  }
}

/** Prix → position verticale en % depuis le haut. */
export function priceToPct(p: number): number {
  return ((SIM_HI - p) / (SIM_HI - SIM_LO)) * 100
}

/**
 * « 21 444,00 » : formatage manuel (espace fine insécable, virgule) pour un
 * rendu identique côté serveur et navigateur.
 */
export function formatSimPrice(p: number): string {
  const [int, dec] = p.toFixed(2).split('.')
  return `${int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')},${dec}`
}

/** Dernier prix de l'état initial (rendu serveur, avant la première image). */
export const INITIAL_LAST_PRICE = (() => {
  const { candles } = createChartSim()
  return candles[candles.length - 1].c
})()
