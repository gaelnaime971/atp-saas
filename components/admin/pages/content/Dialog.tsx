'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import gsap from 'gsap'
import { prefersReducedMotion, MOTION, EASE } from '@/lib/motion'
import { Icon } from './icons'
import c from './content.module.css'

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Fenêtre de la page Contenu RS (« Nouvelle idée », lien du réel posté).
 * Échap ou « Fermer » la ferment ; le focus reste dedans, puis revient
 * sur `returnFocus()` (ou l'élément qui l'a ouverte). Page figée derrière.
 */
export default function Dialog({ title, onClose, returnFocus, children, wide }: {
  title: string
  onClose: () => void
  /** Où rendre le focus à la fermeture (la carte déplacée…). Sinon : l'élément actif à l'ouverture. */
  returnFocus?: () => HTMLElement | null
  children: ReactNode
  wide?: boolean
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const keys = useRef({ onClose, returnFocus })
  useEffect(() => { keys.current = { onClose, returnFocus } })

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const box = boxRef.current
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const first = boxRef.current?.querySelector<HTMLElement>('[data-autofocus]') ?? boxRef.current?.querySelector<HTMLElement>(FOCUSABLE)
    first?.focus()
    if (!prefersReducedMotion() && boxRef.current) {
      gsap.fromTo(boxRef.current, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: MOTION.base, ease: EASE.out })
    }
    const down = (e: KeyboardEvent) => {
      // Raccourcis de la page (⌘K…) coupés pendant la saisie.
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); e.stopPropagation(); return }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); keys.current.onClose(); return }
      if (e.key === 'Tab' && boxRef.current) {
        const f = [...boxRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
        if (!f.length) return
        const i = f.indexOf(document.activeElement as HTMLElement)
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus() }
        else if (!e.shiftKey && (i === -1 || i === f.length - 1)) { e.preventDefault(); f[0].focus() }
      }
    }
    window.addEventListener('keydown', down, true)
    return () => {
      window.removeEventListener('keydown', down, true)
      document.body.style.overflow = overflow
      // Après le rendu qui a fermé la fenêtre (la carte a pu changer de colonne).
      // Fenêtre toujours là (double montage du mode dev) : on ne touche à rien.
      setTimeout(() => {
        if (box?.isConnected) return
        const back = keys.current.returnFocus?.() ?? (opener && opener.isConnected ? opener : null)
        back?.focus()
      }, 0)
    }
  }, [])

  return createPortal(
    <div ref={rootRef} className={c.dialogLayer} onMouseDown={e => { if (e.target === rootRef.current) onClose() }}>
      <div ref={boxRef} role="dialog" aria-modal="true" aria-labelledby="rs-dialog-title" className={`${c.dialog} ${wide ? c.dialogWide : ''}`}>
        <div className={c.dialogHead}>
          <h2 id="rs-dialog-title" className={c.h2}>{title}</h2>
          <button type="button" className={c.iconBtn} aria-label="Fermer" onClick={onClose}>
            <Icon name="close" size={14} width={2.2} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}
