'use client'

import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import gsap from 'gsap'
import { prefersReducedMotion, MOTION, EASE } from '@/lib/motion'
import { Icon } from './parts'
import s from './productivity.module.css'
import c from './cockpit.module.css'

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'

interface Props {
  kicker: string
  title: string
  onClose: () => void
  /** Mode focus ou clôture ouvert par-dessus : Échap et Tab sont pour eux. */
  blockedRef: { current: boolean }
  /** Mode focus ou clôture ouvert par-dessus : le panneau est masqué aux lecteurs d'écran. */
  hidden?: boolean
  children: ReactNode
}

/**
 * Panneau à droite du cockpit (le détail en 1 clic). Fond assombri,
 * focus gardé dedans, Échap / clic sur le fond / « Fermer » pour sortir.
 * Seul le contenu du panneau défile.
 */
export default function CockpitPanel({ kicker, title, onClose, blockedRef, hidden, children }: Props) {
  const asideRef = useRef<HTMLElement>(null)
  const bgRef = useRef<HTMLButtonElement>(null)
  const closeRef = useRef(onClose)
  useLayoutEffect(() => { closeRef.current = onClose })

  // Entrée courte (GSAP), coupée si l'OS demande moins d'animations.
  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const tl = gsap.timeline()
    tl.fromTo(bgRef.current, { opacity: 0 }, { opacity: 1, duration: MOTION.base, ease: EASE.out }, 0)
      .fromTo(asideRef.current, { xPercent: 6, opacity: 0 }, { xPercent: 0, opacity: 1, duration: MOTION.slow, ease: EASE.out }, 0)
    return () => { tl.kill() }
  }, [])

  // À l'ouverture, le focus entre dans le panneau ; à la fermeture, il revient au bouton d'origine.
  useEffect(() => {
    const origin = document.activeElement as HTMLElement | null
    asideRef.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (blockedRef.current) return
      if (e.key === 'Escape') {
        e.preventDefault()
        closeRef.current()
        return
      }
      if (e.key !== 'Tab' || !asideRef.current) return
      const items = Array.from(asideRef.current.querySelectorAll<HTMLElement>(FOCUSABLE))
      if (!items.length) return
      const a = items[0]
      const z = items[items.length - 1]
      if (!asideRef.current.contains(document.activeElement)) { e.preventDefault(); a.focus() }
      else if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      if (origin?.isConnected) origin.focus()
    }
  }, [blockedRef])

  return (
    <div className={`${s.cockpit} ${c.panelWrap}`} aria-hidden={hidden || undefined}>
      <button ref={bgRef} type="button" tabIndex={-1} aria-label="Fermer le panneau" className={c.panelBg} onClick={onClose} />
      <aside ref={asideRef} role="dialog" aria-modal="true" aria-labelledby="pv-ck-panel-t" className={c.panel}>
        <div className={c.panelHead}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
            <span className={c.panelKick}>{kicker}</span>
            <h2 id="pv-ck-panel-t" className={c.panelTitle}>{title}</h2>
          </div>
          <button type="button" data-autofocus className={c.panelClose} onClick={onClose}>
            <Icon name="close" size={14} width={2} />Fermer
          </button>
        </div>
        <div className={c.panelBody}>{children}</div>
      </aside>
    </div>
  )
}
