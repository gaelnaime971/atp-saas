'use client'

import { useEffect, useReducer, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import gsap from 'gsap'
import { prefersReducedMotion, MOTION, EASE } from '@/lib/motion'
import { prompterReducer, PROMPTER_START, isStarted, secondsLeft, type Speed } from '@/lib/content/prompter'
import { Icon } from './icons'
import c from './content.module.css'

/**
 * Mode tournage, en plein écran au-dessus de la page (maquette : vue studio).
 * Décompte 3-2-1, puis chaque phrase reste affichée le temps de la dire et
 * la suivante arrive seule. En plus de la maquette :
 *  - clavier (seulement dans ce mode) : Espace lancer/pause, → ou Page
 *    suivante, ← ou Page précédente, Échap fermer — une télécommande de
 *    présentation marche donc aussi ;
 *  - l'écran reste allumé (Wake Lock, si le navigateur le permet) ;
 *  - le focus reste dans le mode, et revient sur « Mode tournage » ensuite.
 * « Réduire les animations » : aucune animation, le texte avance quand même.
 */

interface Props {
  lines: string[]
  durations: number[]
  /** Bouton « Mode tournage » : le focus y revient à la fermeture. */
  returnFocus: RefObject<HTMLButtonElement | null>
  onClose: () => void
  /** « C’est dans la boîte » : ferme et passe la carte dans « Tourné ». */
  onDone: () => void
}

const SPEEDS: [Speed, string, string][] = [['lent', 'Lent', 'lente'], ['normal', 'Normal', 'normale'], ['rapide', 'Rapide', 'rapide']]
const FOCUSABLE = 'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'

type WakeLockLike = { release: () => Promise<void> }

export default function Prompter({ lines, durations, returnFocus, onClose, onDone }: Props) {
  const [s, dispatch] = useReducer(prompterReducer, PROMPTER_START)
  const [speed, setSpeed] = useState<Speed>('normal')
  const [mirror, setMirror] = useState(false)
  const [size, setSize] = useState(44)
  const rootRef = useRef<HTMLDivElement>(null)
  const playRef = useRef<HTMLButtonElement>(null)
  const textRef = useRef<HTMLDivElement>(null)
  const cdRef = useRef<HTMLSpanElement>(null)
  const last = lines.length - 1
  const line = Math.min(s.line, last)

  // Horloge : 100 ms, avec le temps réellement écoulé.
  const running = s.countdown > 0 || s.playing
  const clock = useRef({ durations, speed })
  useEffect(() => { clock.current = { durations, speed } })
  useEffect(() => {
    if (!running) return
    let t0 = performance.now()
    const iv = setInterval(() => {
      const t = performance.now()
      dispatch({ type: 'tick', dt: t - t0, durations: clock.current.durations, speed: clock.current.speed })
      t0 = t
    }, 100)
    return () => clearInterval(iv)
  }, [running])

  // Ouverture : focus sur « Lancer », page figée derrière, écran allumé. Fermeture : focus rendu.
  useEffect(() => {
    playRef.current?.focus()
    const back = returnFocus.current
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    let lock: WakeLockLike | null = null
    let alive = true
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLockLike> } }
    const askLock = () => {
      if (!nav.wakeLock || document.visibilityState !== 'visible') return
      nav.wakeLock.request('screen').then(l => { if (alive) lock = l; else void l.release() }).catch(() => { /* refusé : tant pis */ })
    }
    askLock()
    // Le verrou tombe quand l'onglet est masqué : on le redemande au retour.
    document.addEventListener('visibilitychange', askLock)
    if (!prefersReducedMotion() && rootRef.current) gsap.fromTo(rootRef.current, { opacity: 0, y: 4 }, { opacity: 1, y: 0, duration: MOTION.slow, ease: EASE.out })
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', askLock)
      void lock?.release().catch(() => {})
      document.body.style.overflow = overflow
      back?.focus()
    }
  }, [returnFocus])

  // Phrase en cours : centrée à l'écran.
  useEffect(() => {
    const el = textRef.current?.querySelector<HTMLElement>(`[data-line="${line}"]`)
    el?.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }, [line])

  // Chiffre du décompte : petite apparition.
  useEffect(() => {
    if (!s.countdown || !cdRef.current || prefersReducedMotion()) return
    const t = gsap.fromTo(cdRef.current, { opacity: 0, scale: 1.35 }, { opacity: 1, scale: 1, duration: 0.6, ease: EASE.out })
    return () => { t.kill() }
  }, [s.countdown])

  // Clavier, seulement dans ce mode. Le focus reste dans la fenêtre.
  const keys = useRef({ onClose, last })
  useEffect(() => { keys.current = { onClose, last } })
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      // Raccourcis de la page (⌘K…) coupés : rien ne doit s'ouvrir derrière le mode tournage.
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); e.stopPropagation(); return }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); if (!e.repeat) dispatch({ type: 'toggle' }); return }
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); dispatch({ type: 'next', last: keys.current.last }); return }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); dispatch({ type: 'prev' }); return }
      if (e.key === 'Escape') { e.preventDefault(); keys.current.onClose(); return }
      if (e.key === 'Tab' && rootRef.current) {
        const f = [...rootRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
        if (!f.length) return
        const i = f.indexOf(document.activeElement as HTMLElement)
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus() }
        else if (!e.shiftKey && (i === -1 || i === f.length - 1)) { e.preventDefault(); f[0].focus() }
      }
    }
    // Espace sur un bouton : pas de clic en plus de lancer/pause.
    const up = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'Spacebar') e.preventDefault() }
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up, true)
    return () => {
      window.removeEventListener('keydown', down, true)
      window.removeEventListener('keyup', up, true)
    }
  }, [])

  const started = isStarted(s)
  const playLabel = s.countdown > 0 ? 'Annuler' : s.playing ? 'Pause' : s.done ? 'Recommencer' : started ? 'Reprendre' : 'Lancer'
  const playIcon = s.playing ? 'pause' : s.countdown > 0 ? 'stop' : 'play'
  const spWord = SPEEDS.find(x => x[0] === speed)![2]
  const factor = speed === 'lent' ? 0.8 : speed === 'rapide' ? 1.2 : 1
  const hint = s.countdown > 0 ? 'Le texte démarre à la fin du décompte.'
    : s.playing ? `Lecture ${spWord} · phrase suivante dans ${Math.max(0, Math.ceil((durations[line] * 1000 - s.elapsed) / 1000 / factor))} s`
      : s.done ? 'Fini. Garde la prise, ou recommence.'
        : started ? 'En pause.'
          : 'Décompte de 3 s, puis chaque phrase reste affichée le temps de la dire. Tu peux aussi avancer à la main.'
  const atLast = line >= last
  const next = () => (atLast ? onDone() : dispatch({ type: 'next', last }))

  return createPortal(
    <div ref={rootRef} role="dialog" aria-modal="true" aria-labelledby="st-pr-title" className={c.prompter}>
      <div className={c.prTop}>
        <span id="st-pr-title" className={c.prTitle}>
          Mode tournage · {line + 1} / {lines.length} · <span className={c.prLeft}>reste ≈ {secondsLeft({ ...s, line }, durations, speed)} s</span>
        </span>
        <div className={c.prTools}>
          <div role="group" aria-label="Vitesse de lecture" className={c.speeds}>
            {SPEEDS.map(([k, l]) => (
              <button key={k} type="button" className={c.seg} aria-pressed={speed === k} onClick={() => setSpeed(k)}>{l}</button>
            ))}
          </div>
          <button type="button" className={c.prBtn} aria-pressed={mirror} onClick={() => setMirror(m => !m)}>
            <Icon name="mirror" size={16} width={1.8} />Miroir
          </button>
          <button type="button" className={`${c.prBtn} ${c.prSq}`} aria-label="Texte plus petit" style={{ fontSize: 15 }} onClick={() => setSize(x => Math.max(28, x - 6))}>A−</button>
          <button type="button" className={`${c.prBtn} ${c.prSq}`} aria-label="Texte plus grand" style={{ fontSize: 18 }} onClick={() => setSize(x => Math.min(72, x + 6))}>A+</button>
          <button type="button" className={c.prBtn} style={{ padding: '0 16px', fontSize: 14.5 }} onClick={onClose}>Fermer</button>
        </div>
      </div>

      <div className={c.prStage}>
        <div ref={textRef} className={c.prText} style={{ transform: mirror ? 'scaleX(-1)' : undefined }}>
          {lines.map((txt, i) => {
            const cur = i === line
            const pct = cur ? Math.min(100, Math.round((s.elapsed / (durations[i] * 1000)) * 1000) / 10) : 0
            return (
              <div key={i} data-line={i} className={c.prLine} aria-current={cur ? 'step' : undefined}>
                <p className={c.prP} style={{ fontSize: cur ? size : Math.round(size * 0.62), fontWeight: cur ? 700 : 500, color: cur ? 'var(--rs-text)' : i < line ? '#7a7a83' : 'var(--rs-muted)' }}>{txt}</p>
                {cur && <span aria-hidden="true" className={c.prProg}><span className={c.prProgFill} style={{ width: `${pct}%` }} /></span>}
              </div>
            )
          })}
        </div>
        {s.countdown > 0 && (
          <div className={c.cdLayer}>
            <span ref={cdRef} className={c.cdNum} aria-live="assertive">{s.countdown}</span>
            <span className={c.cdHint}>Mets-toi en place et regarde l’objectif</span>
          </div>
        )}
      </div>

      <div className={c.prBottom}>
        <div className={c.prMainRow}>
          <button type="button" className={c.prMain} onClick={() => dispatch({ type: 'prev' })}>Précédent</button>
          <button ref={playRef} type="button" className={`${c.prMain} ${c.prPlay} ${s.done ? '' : c.prPrimary}`} onClick={() => dispatch({ type: 'toggle' })}>
            <Icon name={playIcon} size={15} />{playLabel}
          </button>
          <button type="button" className={`${c.prMain} ${s.done ? c.prPrimary : ''}`} style={{ padding: '0 24px' }} onClick={next}>
            {atLast ? 'C’est dans la boîte' : 'Phrase suivante'}
          </button>
        </div>
        <p className={c.prHint}>{hint}</p>
        <p className={c.keys}>
          <kbd>Espace</kbd> lancer ou pause · <kbd>→</kbd> ou <kbd>Page suivante</kbd> phrase suivante · <kbd>←</kbd> ou <kbd>Page précédente</kbd> phrase précédente · <kbd>Échap</kbd> fermer
        </p>
      </div>
    </div>,
    document.body,
  )
}
