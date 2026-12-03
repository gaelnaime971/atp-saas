'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import {
  EMPTY_ANSWERS, QUESTIONS, VERDICTS, computeCheckin, rowToAnswers,
  type Answer, type Answers, type DailyCheckinRow,
} from '@/lib/checkin/verdict'
import { CheckIcon, VerdictIcon, checkinDateLabel } from './CheckinParts'
import s from './checkin.module.css'

/**
 * Fenêtre du check-in du jour (maquette-checkin.html).
 * Centrée sur ordinateur, panneau en bas de l'écran sur téléphone.
 *
 * Accessibilité : role="dialog" + aria-modal, focus gardé dans la fenêtre
 * (Tab / Maj+Tab bouclent), Échap = « Passer » sur les questions et
 * « Fermer » sur le résultat, focus rendu à l'élément d'origine à la
 * fermeture, boutons de réponse avec aria-pressed.
 */

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'

export interface CheckinDialogProps {
  day: string
  row: DailyCheckinRow | null
  initialView: 'questions' | 'resultat'
  skipError: string | null
  onSkip: () => Promise<void>
  onClose: () => void
  onSave: (answers: Answers) => Promise<string | null>
  onOpenBacktest: () => void
}

export default function CheckinDialog({ day, row, initialView, skipError, onSkip, onClose, onSave, onOpenBacktest }: CheckinDialogProps) {
  const [answers, setAnswers] = useState<(Answer | null)[]>(() => (row?.status === 'fait' ? rowToAnswers(row) : [...EMPTY_ANSWERS]))
  const [view, setView] = useState(initialView)
  const [busy, setBusy] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const panelRef = useRef<HTMLElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)

  const res = computeCheckin(answers)
  const v = VERDICTS[res.verdict]
  const dateKicker = checkinDateLabel(day).toUpperCase()
  const isDone = row?.status === 'fait'

  // ─── Focus d'origine + défilement de la page bloqué ─────────────
  useLayoutEffect(() => {
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
      if (trigger && trigger !== document.body && document.body.contains(trigger)) {
        requestAnimationFrame(() => trigger.focus())
      }
    }
  }, [])

  // ─── Focus sur le titre à l'ouverture et à chaque changement d'étape ─
  useEffect(() => {
    const id = requestAnimationFrame(() => titleRef.current?.focus())
    return () => cancelAnimationFrame(id)
  }, [view])

  const skip = useCallback(async () => {
    if (busy) return
    setBusy(true)
    await onSkip()
    setBusy(false)
  }, [busy, onSkip])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      e.preventDefault()
      if (view === 'questions') void skip()
      else onClose()
      return
    }
    if (e.key !== 'Tab' || !panelRef.current) return
    const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(el => el.offsetParent !== null)
    if (!items.length) { e.preventDefault(); return }
    const first = items[0]
    const last = items[items.length - 1]
    const active = document.activeElement
    if (e.shiftKey && (active === first || active === titleRef.current || !panelRef.current.contains(active))) {
      e.preventDefault(); last.focus()
    } else if (!e.shiftKey && active === last) {
      e.preventDefault(); first.focus()
    }
  }

  const pick = (qi: number, oi: Answer) => {
    setSaveError(null)
    setAnswers(prev => { const next = [...prev]; next[qi] = oi; return next })
  }

  const toResult = async () => {
    if (!res.ready || busy) return
    setBusy(true)
    setSaveError(null)
    const err = await onSave(answers)
    setBusy(false)
    if (err) { setSaveError(err); return }
    setView('resultat')
  }

  const filled = Math.round(res.score / 10)
  const tone = s[`tone_${res.verdict}`]

  return (
    <div className={s.layer} onKeyDown={onKeyDown}>
      <div aria-hidden="true" className={s.scrim} />
      <div className={s.wrap}>
        <section
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="atp-checkin-titre"
          className={`${s.panel} ${tone}`}
        >
          {view === 'questions' ? (
            <div className={s.stack22}>
              <div className={s.headRow}>
                <span className={s.kickerGold}>
                  <svg width="34" height="34" viewBox="0 0 240 240" aria-hidden="true" className={s.orb}>
                    <defs>
                      <radialGradient id="atpCheckinOrb" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#FBE7BF" />
                        <stop offset="45%" stopColor="var(--color-accent)" />
                        <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0" />
                      </radialGradient>
                    </defs>
                    <circle cx="120" cy="120" r="62" fill="url(#atpCheckinOrb)" />
                    <g fill="none" stroke="var(--color-accent)" strokeWidth="7">
                      <ellipse cx="120" cy="120" rx="108" ry="38" strokeOpacity="0.6" />
                      <ellipse cx="120" cy="120" rx="108" ry="38" transform="rotate(60 120 120)" strokeOpacity="0.45" />
                      <ellipse cx="120" cy="120" rx="108" ry="38" transform="rotate(120 120 120)" strokeOpacity="0.35" />
                    </g>
                  </svg>
                  CHECK-IN DU JOUR · {dateKicker}
                </span>
                <button
                  type="button"
                  onClick={() => void skip()}
                  aria-label={isDone ? 'Fermer sans modifier mon check-in' : "Passer le check-in pour aujourd'hui"}
                  className={s.skip}
                >
                  {isDone ? 'Fermer' : 'Passer'}
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </div>

              <div className={s.stack10}>
                <h2 id="atp-checkin-titre" ref={titleRef} tabIndex={-1} className={s.title}>Avant de trader, comment tu te sens&nbsp;?</h2>
                <p className={s.lead}>5 questions, 20 secondes, et ton conseil du jour. Sois honnête&nbsp;: tes réponses ne baissent jamais ton ATP Score.</p>
              </div>

              <div className={s.questions}>
                {QUESTIONS.map((q, qi) => (
                  <div key={q.field} role="group" aria-labelledby={`atp-checkin-q${qi}`} className={s.qRow}>
                    <p id={`atp-checkin-q${qi}`} className={s.qLabel}>
                      <span className={s.qNum}>0{qi + 1}</span>{q.label}
                    </p>
                    <div className={s.options}>
                      {q.options.map((label, oi) => {
                        const sel = answers[qi] === oi
                        return (
                          <button
                            key={label}
                            type="button"
                            aria-pressed={sel}
                            onClick={() => pick(qi, oi as Answer)}
                            className={`${s.option} ${sel ? s.optionOn : ''}`}
                          >
                            {sel && <CheckIcon size={13} stroke={3} />}
                            {label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {(saveError || skipError) && <p role="alert" className={s.error}>{saveError ?? skipError}</p>}

              <div className={s.footRow}>
                <span className={s.count}><span className={s.countNum}>{res.answered}</span>/5 réponses</span>
                <button
                  type="button"
                  onClick={() => void toResult()}
                  disabled={!res.ready || busy}
                  className={s.cta}
                >
                  {busy ? 'Enregistrement…' : 'Voir mon conseil'}
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                </button>
              </div>
            </div>
          ) : (
            <div className={s.stack20}>
              <div className={s.headRow}>
                <span className={s.kickerMuted}>CHECK-IN DU JOUR · {dateKicker}</span>
                <button type="button" onClick={onClose} aria-label="Fermer" className={s.closeBtn}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </div>

              <div className={s.verdictHead}>
                <span aria-hidden="true" className={s.verdictIcon}><VerdictIcon verdict={res.verdict} size={26} /></span>
                <div className={s.stack2}>
                  <span className={s.verdictKicker}>{v.kicker}</span>
                  <h2 id="atp-checkin-titre" ref={titleRef} tabIndex={-1} className={s.title}>{v.title}</h2>
                </div>
              </div>

              <p className={s.body}>{v.body}</p>

              <div className={s.tiles}>
                <div className={s.tile}>
                  <span className={s.tileLabel}>FORME DU JOUR</span>
                  <p className={s.scoreLine}><span className={s.scoreNum}>{res.score}</span> /100</p>
                  <div aria-hidden="true" className={s.segs}>
                    {Array.from({ length: 10 }, (_, i) => (
                      <span key={i} className={`${s.seg} ${i < filled ? s.segOn : ''}`} />
                    ))}
                  </div>
                </div>
                <div className={s.tile}>
                  <span className={s.tileLabel}>RISQUE DU JOUR</span>
                  <p className={s.risk}>{v.risk}</p>
                  <span className={s.riskNote}>{v.riskNote}</span>
                </div>
              </div>

              <div className={s.stack10}>
                <span className={s.tileLabel}>TON PLAN AUJOURD&apos;HUI</span>
                <ul className={s.rules}>
                  {v.rules.map(r => (
                    <li key={r} className={s.rule}><CheckIcon size={16} stroke={2.6} />{r}</li>
                  ))}
                </ul>
              </div>

              <div className={s.tile}>
                <span className={s.tileLabel}>POURQUOI CE CONSEIL</span>
                <ul className={s.reasons}>
                  {res.reasons.map(r => (
                    <li key={r} className={s.reason}><span aria-hidden="true" className={s.reasonDot} />{r}</li>
                  ))}
                </ul>
              </div>

              <div className={s.actions}>
                <button type="button" onClick={onClose} className={s.ctaGold}>{v.cta}</button>
                {res.verdict === 'pause' && (
                  <button type="button" onClick={onOpenBacktest} className={s.ctaGhost}>Ouvrir le backtest</button>
                )}
                <button type="button" onClick={() => setView('questions')} className={s.linkBtn}>Modifier mes réponses</button>
              </div>

              <p className={s.disclaimer}>Conseil indicatif, basé sur tes réponses, qui complètent aussi ta routine pré-marché du jour. La décision finale t&apos;appartient.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
