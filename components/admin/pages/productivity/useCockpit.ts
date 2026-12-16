'use client'

import { useLayoutEffect, useState, useSyncExternalStore, type CSSProperties, type RefObject } from 'react'
import { COCKPIT_QUERY } from '@/lib/productivity/cockpit'

function subscribe(cb: () => void) {
  const m = window.matchMedia(COCKPIT_QUERY)
  m.addEventListener('change', cb)
  return () => m.removeEventListener('change', cb)
}

/**
 * Vrai quand la fenêtre accueille le cockpit (1600 × 760 et plus).
 * Suit le redimensionnement en direct. La page n'est montée que dans le
 * navigateur (après lecture des données) : pas de bascule au chargement.
 */
export function useCockpitMode(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(COCKPIT_QUERY).matches, () => false)
}

interface Box { top: number; pad: [number, number, number, number] }
const sameBox = (a: Box, b: Box) => Math.abs(a.top - b.top) < 0.5 && a.pad.every((v, i) => Math.abs(v - b.pad[i]) < 0.5)

/**
 * Le cockpit occupe toute la hauteur sous la barre du haut (100dvh moins la
 * barre) : il annule la marge intérieure du <main> qui le contient et mesure
 * où il commence. Mesuré avant l'affichage, puis à chaque changement de taille.
 */
export function useFillViewport(ref: RefObject<HTMLElement | null>): CSSProperties {
  const [box, setBox] = useState<Box | null>(null)

  useLayoutEffect(() => {
    const el = ref.current
    const main = el?.parentElement
    if (!el || !main) return
    const measure = () => {
      const cs = getComputedStyle(main)
      const pad = [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].map(v => parseFloat(v) || 0) as Box['pad']
      const top = Math.ceil(main.getBoundingClientRect().top + window.scrollY)
      const next = { top, pad }
      setBox(b => (b && sameBox(b, next) ? b : next))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(main)
    // La barre du haut (et tout ce qui précède le <main>) peut changer de hauteur.
    for (const sib of Array.from(main.parentElement?.children ?? [])) if (sib !== main) ro.observe(sib)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [ref])

  if (!box) return { height: '100dvh', visibility: 'hidden' }
  const [t, r, b, l] = box.pad
  return { height: `calc(100dvh - ${box.top}px)`, margin: `${-t}px ${-r}px ${-b}px ${-l}px` }
}
