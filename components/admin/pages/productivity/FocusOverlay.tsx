'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { breathPhase, breathPhaseSeconds, type BreathKind } from '@/lib/productivity/breath'
import { clock } from '@/lib/productivity/format'
import { focusTitle, type FocusKind } from '@/lib/productivity/focus'
import { Icon } from './parts'
import { useOverlay } from './useOverlay'
import s from './productivity.module.css'

interface Props {
  /** Méditation du rituel, respiration anti-stress de 60 s ou méditation libre. */
  kind: FocusKind
  /** Étape du rituel : son nom dans le titre. */
  stepName?: string
  totalSec: number
  breath: BreathKind
  setBreath: (b: BreathKind) => void
  hrOn: boolean
  hr: number
  hrStart: number
  hrSeries: number[]
  /** Prochain bloc à venir ; null = ligne masquée. */
  nextText: string | null
  onClose: () => void
  onFinish: () => void
}

const BREATHS: { key: BreathKind; label: string }[] = [
  { key: 'carre', label: 'Respiration carrée · 4-4-4-4' },
  { key: 'coherence', label: 'Cohérence cardiaque · 5-5' },
]

export default function FocusOverlay(p: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [elapsed, setElapsed] = useState(0)
  const [running, setRunning] = useState(true)
  useOverlay(ref, p.onClose)

  useEffect(() => {
    if (!running) return
    const iv = setInterval(() => setElapsed(e => Math.min(p.totalSec, e + 1)), 1000)
    return () => clearInterval(iv)
  }, [running, p.totalSec])

  const rem = Math.max(0, p.totalSec - elapsed)
  const ended = rem === 0
  const ph = breathPhase(p.breath, elapsed)
  const orbS = elapsed === 0 ? 0.6 : ph.big ? 1 : 0.6
  const orbT = `${breathPhaseSeconds(p.breath) * 0.9 + 0.1}s`
  const Cf = 2 * Math.PI * 186
  const pts = p.hrSeries.map((v, i) => `${((i * 120) / (p.hrSeries.length - 1)).toFixed(1)},${(30 - ((Math.max(45, Math.min(105, v)) - 45) / 60) * 30).toFixed(1)}`).join(' ')
  const delta = p.hr - p.hrStart

  return createPortal(
    <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="pv-focus-t" className={`${s.overlay} ${s.focus}`}
      // Flou en style direct : la compilation CSS ne garde que la version -webkit-, ignorée par Chrome.
      style={{ backdropFilter: 'blur(8px) saturate(0.8)', WebkitBackdropFilter: 'blur(8px) saturate(0.8)' }}>
      <div style={{ width: '100%', maxWidth: 1100, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <span id="pv-focus-t" className={s.kickerGold} style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
          <Icon name="med" stroke="var(--pv-gold)" />
          {focusTitle(p.kind, p.stepName)}
        </span>
        <button type="button" className={s.chip} style={{ height: 44, padding: '0 16px', color: 'var(--pv-soft)' }} onClick={p.onClose}>
          Quitter<Icon name="close" size={14} width={2} />
        </button>
      </div>

      <div style={{ margin: 'auto 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22 }}>
        <div className={s.orb}>
          <svg aria-hidden="true" width="100%" height="100%" viewBox="0 0 400 400" style={{ position: 'absolute', inset: 0 }}>
            <circle cx="200" cy="200" r="186" fill="none" stroke="#1a1a1f" strokeWidth="2" />
            <circle className={s.focusArc} cx="200" cy="200" r="186" fill="none" stroke="var(--pv-gold)" strokeWidth="3" strokeLinecap="round"
              strokeDasharray={`${(Cf * Math.min(1, elapsed / p.totalSec)).toFixed(1)} ${Cf.toFixed(1)}`} transform="rotate(-90 200 200)" />
            <circle cx="200" cy="200" r="150" fill="none" stroke="#17171b" strokeWidth="1" />
            <circle cx="200" cy="200" r="112" fill="none" stroke="#141418" strokeWidth="1" />
          </svg>
          <span aria-hidden="true" className={s.orbRing} style={{ transform: `scale(${orbS === 1 ? 1.06 : 0.82})`, transition: `transform ${orbT} cubic-bezier(0.45, 0, 0.55, 1)` }} />
          <span aria-hidden="true" className={s.orbCore} style={{ transform: `scale(${orbS})`, transition: `transform ${orbT} cubic-bezier(0.45, 0, 0.55, 1)` }} />
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, textAlign: 'center' }}>
            <span aria-live="polite" className={s.orbPhase}>{ended ? 'Terminé' : running ? ph.label : 'En pause'}</span>
            <span className={s.mono} style={{ fontSize: 16, color: 'rgba(9, 9, 11, 0.72)' }}>{ended || !running ? '' : ph.count}</span>
          </div>
        </div>
        <p className={s.focusClock}>{clock(rem)}</p>
        {p.hrOn && (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '8px 14px', padding: '8px 16px', borderRadius: 999, background: 'var(--pv-card)', border: '1px solid var(--pv-line-2)' }}>
            <span className={s.mono} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 15 }}>
              <Icon name="heart" size={15} stroke="var(--pv-gold-light)" />{p.hr} bpm
            </span>
            <svg aria-hidden="true" width="96" height="24" viewBox="0 0 120 30" preserveAspectRatio="none">
              <polyline points={pts} fill="none" stroke="var(--pv-gold)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            <span style={{ fontSize: 13, color: 'var(--pv-soft)' }}>{delta < 0 ? '−' : '+'}{Math.abs(delta)} bpm depuis le début</span>
          </div>
        )}
        <div role="group" aria-label="Type de respiration" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
          {BREATHS.map(b => {
            const on = p.breath === b.key
            return (
              <button key={b.key} type="button" className={s.chip} aria-pressed={on} onClick={() => p.setBreath(b.key)}
                style={{ padding: '0 16px', borderColor: on ? 'rgba(var(--pv-gold-rgb), 0.55)' : 'var(--pv-line-3)', background: on ? 'rgba(var(--pv-gold-rgb), 0.14)' : 'transparent', color: on ? 'var(--pv-text)' : 'var(--pv-soft)' }}>
                {b.label}
              </button>
            )
          })}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
          {!ended && (
            <button type="button" className={s.btnGhost} style={{ height: 48, padding: '0 20px', fontSize: 14.5 }} onClick={() => setRunning(r => !r)}>
              <Icon name={running ? 'pause' : 'play'} size={15} width={2} />{running ? 'Pause' : 'Reprendre'}
            </button>
          )}
          <button type="button" data-autofocus className={s.btnGold} style={{ height: 48, padding: '0 22px', fontSize: 14.5 }} onClick={p.onFinish}>
            <Icon name="check" size={15} stroke="var(--pv-ink)" width={2.4} />Terminer la séance
          </button>
        </div>
      </div>
      {p.nextText && <p style={{ margin: 0, textAlign: 'center', fontSize: 13.5, color: 'var(--pv-muted)' }}>{p.nextText}</p>}
    </div>,
    document.body,
  )
}
