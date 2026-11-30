'use client'

import { useSyncExternalStore } from 'react'
import { formatTime, MARKET_ZONES } from '@/lib/time'
import { usMarketView } from '@/lib/login/us-market'
import s from '@/app/login/login.module.css'

// Horloge partagée : une seule minuterie d'une seconde pour le badge et les horloges.
const listeners = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | null = null

function subscribe(cb: () => void) {
  listeners.add(cb)
  if (!timer) timer = setInterval(() => listeners.forEach(l => l()), 1000)
  return () => {
    listeners.delete(cb)
    if (listeners.size === 0 && timer) { clearInterval(timer); timer = null }
  }
}

/** Seconde courante (ms arrondies) ; null au rendu serveur et à l'hydratation. */
function useNow(): number | null {
  return useSyncExternalStore<number | null>(
    subscribe,
    () => Math.floor(Date.now() / 1000) * 1000,
    () => null,
  )
}

/** Badge « Marché US ouvert / fermé » (cash US, fériés compris). */
export function UsMarketBadge() {
  const now = useNow()
  const open = now !== null && usMarketView(now).open
  return (
    <span className={`${s.badge} ${now === null ? s.badgePending : ''}`}>
      <span aria-hidden="true" className={`${s.dot} ${open ? s.dotOpen : ''}`} />
      {open ? 'MARCHÉ US OUVERT' : 'MARCHÉ US FERMÉ'}
    </span>
  )
}

const CLOCKS = [
  { label: 'PARIS', zone: 'Europe/Paris' },
  { label: 'LONDRES', zone: MARKET_ZONES.london },
  { label: 'NEW YORK', zone: MARKET_ZONES.newYork },
  { label: 'TOKYO', zone: MARKET_ZONES.tokyo },
] as const

/** Horloges Paris, Londres, New York, Tokyo et compte à rebours du cash US. */
export function MarketClocks() {
  const now = useNow()
  const view = now === null ? null : usMarketView(now)
  return (
    <div className={`${s.clocks} ${s.pad}`}>
      <span className={s.clockList}>
        {CLOCKS.map(c => (
          <span key={c.zone}>{c.label} <span className={s.clockTime}>{now === null ? '--:--' : formatTime(now, c.zone)}</span></span>
        ))}
      </span>
      <span>
        {view?.label ?? 'OUVERTURE US DANS'} <span className={s.countdown}>{view?.countdown ?? '--:--:--'}</span>
      </span>
    </div>
  )
}
