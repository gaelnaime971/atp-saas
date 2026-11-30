/**
 * État du marché US pour la page /login : réutilise le calcul de sessions du
 * Terminal (cash US NYSE 9:30–16:00 ET, fériés et clôtures anticipées
 * compris, lib/terminal/sessions.ts). Calcul pur, sans réseau.
 */

import { sessionState } from '@/lib/terminal/sessions'

export interface UsMarketView {
  open: boolean
  label: 'CLÔTURE US DANS' | 'OUVERTURE US DANS'
  /** « 01:24:47 », ou « 2 j 17 h 25 » au-delà de 24 h ; « --:--:-- » si inconnu. */
  countdown: string
}

const two = (n: number) => String(n).padStart(2, '0')

export function formatCountdown(ms: number): string {
  const remain = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(remain / 3600)
  const m = Math.floor((remain % 3600) / 60)
  const s = remain % 60
  return h >= 24 ? `${Math.floor(h / 24)} j ${two(h % 24)} h ${two(m)}` : `${two(h)}:${two(m)}:${two(s)}`
}

export function usMarketView(now: number): UsMarketView {
  const st = sessionState('cashUs', now)
  const open = st.status === 'open'
  return {
    open,
    label: open ? 'CLÔTURE US DANS' : 'OUVERTURE US DANS',
    countdown: st.nextChange === null ? '--:--:--' : formatCountdown(st.nextChange - now),
  }
}
