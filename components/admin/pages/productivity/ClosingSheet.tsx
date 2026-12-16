'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ScoreTierKey } from '@/lib/productivity/score'
import type { Task } from './types'
import { Icon, catColor } from './parts'
import { tierStyle } from './ScoreCard'
import { useOverlay } from './useOverlay'
import s from './productivity.module.css'

interface Props {
  step: 'form' | 'done'
  firstName: string
  dateTxt: string
  nowHm: string
  score: number
  tier: { key: ScoreTierKey; label: string }
  pillars: { label: string; val: string }[]
  openTasks: Task[]
  /** Moyenne des jours passés de la semaine (null : pas encore de jour noté). */
  average: number | null
  /** Formulaire déjà rempli (journée rouverte). */
  initial: { energy: number; victory: string }
  tomorrowLabel: string
  /** 1re étape du rituel de demain (« padel à 07:00 »), sinon null. */
  tomorrowFirst: string | null
  tomorrowText: string
  closed: null | { score: number; moved: number; aside: number; at: string }
  onCloseDay: (rep: Record<string, Choice>, energy: number, victory: string) => void
  onReopen: () => void
  onClose: () => void
}

/** Demain : la tâche revient demain, « reportée ». Plus tard : elle quitte la page et reste dans le kanban. */
type Choice = 'demain' | 'plus-tard'

export default function ClosingSheet(p: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [rep, setRep] = useState<Record<string, Choice>>({})
  const [energy, setEnergy] = useState(p.initial.energy)
  const [victory, setVictory] = useState(p.initial.victory)
  const [go, setGo] = useState(p.step === 'done')
  useOverlay(ref, p.onClose)

  useEffect(() => {
    if (p.step !== 'done') return
    ref.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    const t = setTimeout(() => setGo(true), 60)
    return () => clearTimeout(t)
  }, [p.step])

  const ts = tierStyle(p.tier.key)
  const diff = p.average != null ? p.score - p.average : null
  const opt = (on: boolean) => ({
    borderColor: on ? 'rgba(var(--pv-gold-rgb), 0.55)' : 'var(--pv-line-3)', borderWidth: 1, borderStyle: 'solid' as const,
    background: on ? 'rgba(var(--pv-gold-rgb), 0.14)' : 'transparent', color: on ? 'var(--pv-text)' : 'var(--pv-soft)',
  })

  return createPortal(
    <div ref={ref} className={`${s.overlay} ${s.sheetWrap}`} style={{ backdropFilter: 'blur(8px) saturate(0.8)', WebkitBackdropFilter: 'blur(8px) saturate(0.8)' }}>
      <section role="dialog" aria-modal="true" aria-labelledby="pv-clo-t" className={s.sheet}>
        {p.step === 'form' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <span className={s.kickerGold} style={{ letterSpacing: '0.14em' }}>CLÔTURE · {p.dateTxt.toUpperCase()} · {p.nowHm}</span>
              <button type="button" className={s.iconBtn} style={{ borderRadius: '50%' }} onClick={p.onClose} aria-label="Fermer la clôture">
                <Icon name="close" size={14} stroke="var(--pv-soft)" width={2} />
              </button>
            </div>
            <h2 id="pv-clo-t" className={s.sheetTitle}>{p.score >= 80 ? `Belle journée, ${p.firstName}.` : `Fais le point, ${p.firstName}.`}</h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
              <div className={s.inset} style={{ flex: '0 0 auto', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 6, padding: '16px 22px', borderRadius: 16, borderColor: 'var(--pv-line-2)' }}>
                <span className={s.clockCity} style={{ fontSize: 10 }}>SCORE DU JOUR</span>
                <span style={{ fontSize: 50, fontWeight: 600, lineHeight: 1, letterSpacing: '-0.04em', color: ts.num }}>
                  {p.score}<span className={s.mono} style={{ marginLeft: 4, fontSize: 14, letterSpacing: 0, color: 'var(--pv-muted)' }}>/100</span>
                </span>
                <span style={{ fontSize: 13, color: ts.c }}>{p.tier.label}{diff != null ? ` · ${diff >= 0 ? '+' : '−'}${Math.abs(diff)} vs ta moyenne` : ''}</span>
              </div>
              <div style={{ flex: '1 1 260px', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
                {p.pillars.map(x => (
                  <div key={x.label} className={s.inset} style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: '11px 14px', borderRadius: 14 }}>
                    <span style={{ fontSize: 12.5, color: 'var(--pv-soft)' }}>{x.label}</span>
                    <span className={s.mono} style={{ fontSize: 17 }}>{x.val}</span>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className={s.label}>ENCORE OUVERT · {p.openTasks.length}</span>
              {p.openTasks.map(t => {
                const choice = rep[t.id] ?? 'demain'
                return (
                  <div key={t.id} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 12px', padding: '8px 0', borderTop: '1px solid var(--pv-line)' }}>
                    <span aria-hidden="true" className={s.dot} style={{ width: 7, height: 7, background: catColor(t.cat) }} />
                    <span style={{ flex: '1 1 220px', minWidth: 0, fontSize: 14 }}>{t.title}</span>
                    <div role="group" aria-label={`Que faire de : ${t.title}`} style={{ display: 'flex', gap: 6 }}>
                      {(['demain', 'plus-tard'] as const).map(k => (
                        <button key={k} type="button" className={s.option} aria-pressed={choice === k} style={opt(choice === k)} onClick={() => setRep(r => ({ ...r, [t.id]: k }))}>
                          {k === 'demain' ? 'Demain' : 'Plus tard'}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
              {p.openTasks.length === 0 && <p style={{ margin: 0, padding: '8px 0', fontSize: 13.5, color: 'var(--pv-soft)' }}>Rien d’ouvert : toutes tes tâches du jour sont faites.</p>}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
              <div style={{ flex: '1 1 240px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span id="pv-en" className={s.label}>TON ÉNERGIE AUJOURD’HUI</span>
                <div role="group" aria-labelledby="pv-en" style={{ display: 'flex', gap: 6 }}>
                  {[1, 2, 3, 4, 5].map(n => {
                    const lit = energy >= n
                    return (
                      <button key={n} type="button" className={s.energy} aria-pressed={energy === n} aria-label={`Énergie ${n} sur 5`} onClick={() => setEnergy(n)}
                        style={{ border: `1px solid ${lit ? 'rgba(var(--pv-gold-rgb), 0.6)' : 'var(--pv-line-3)'}`, background: lit ? 'rgba(var(--pv-gold-rgb), 0.16)' : 'var(--pv-chip)', color: lit ? 'var(--pv-gold-light)' : 'var(--pv-muted)' }}>
                        <Icon name="bolt" size={17} />
                      </button>
                    )
                  })}
                </div>
              </div>
              <div style={{ flex: '2 1 280px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <label htmlFor="pv-win" className={s.label}>TA VICTOIRE DU JOUR</label>
                <input id="pv-win" type="text" className={s.textInput} value={victory} maxLength={500} onChange={e => setVictory(e.target.value)} placeholder="Ex. : j’ai coupé au stop sans hésiter" />
              </div>
            </div>
            <p className={s.inset} style={{ margin: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 10px', padding: '12px 14px', borderRadius: 12, fontSize: 13, color: 'var(--pv-soft)' }}>
              <Icon name="calendar" size={15} stroke="var(--pv-gold)" />
              <span style={{ color: 'var(--pv-text)', fontWeight: 500 }}>{p.tomorrowLabel}</span>{p.tomorrowText}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button type="button" className={s.btnGold} style={{ height: 50, padding: '0 22px', fontSize: 15 }} onClick={() => p.onCloseDay(rep, energy, victory)}>
                <Icon name="moon" stroke="var(--pv-ink)" width={2} />Clôturer la journée
              </button>
              <button type="button" className={s.btnGhost} style={{ height: 50, padding: '0 18px', fontSize: 14.5, fontWeight: 400 }} onClick={p.onClose}>Pas maintenant</button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, padding: '22px 0 8px', textAlign: 'center' }}>
            <div style={{ position: 'relative', width: 92, height: 92 }}>
              {Array.from({ length: 12 }, (_, i) => {
                const r = (i * 30 * Math.PI) / 180
                const dd = go ? 70 + (i % 3) * 14 : 0
                return (
                  <span key={i} aria-hidden="true" className={s.burst}
                    style={{ background: i % 3 === 0 ? 'var(--pv-gold-light)' : i % 3 === 1 ? 'var(--pv-gold)' : 'var(--color-cat-corps)', opacity: go ? 0 : 1, transform: `translate(${(Math.cos(r) * dd).toFixed(1)}px, ${(Math.sin(r) * dd).toFixed(1)}px) scale(${go ? 0.5 : 1})` }} />
                )
              })}
              <span aria-hidden="true" className={s.pop} style={{ transform: `scale(${go ? 1 : 0.4})` }}>
                <Icon name="check" size={40} stroke="var(--pv-ink)" width={2.6} />
              </span>
            </div>
            <h2 id="pv-clo-t" className={s.sheetTitle}>Journée clôturée.</h2>
            <p style={{ margin: 0, maxWidth: 440, fontSize: 15, lineHeight: 1.6, color: 'var(--pv-soft)' }}>
              Clôturée à {p.closed?.at ?? p.nowHm}. {p.closed?.moved ? `${p.closed.moved} ${p.closed.moved > 1 ? 'tâches reviendront' : 'tâche reviendra'} demain. ` : ''}{p.closed?.aside ? `${p.closed.aside} ${p.closed.aside > 1 ? 'tâches mises' : 'tâche mise'} de côté dans le kanban. ` : ''}Repos : {p.tomorrowLabel.toLowerCase()}{p.tomorrowFirst ? `, ${p.tomorrowFirst}` : ''}.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
              <button type="button" data-autofocus className={s.btnGold} style={{ height: 48, padding: '0 22px', fontSize: 15 }} onClick={p.onClose}>Fermer</button>
              {p.closed && (
                <button type="button" className={s.btnGhost} style={{ height: 48, padding: '0 18px', fontSize: 14.5, fontWeight: 400 }} onClick={p.onReopen}>Rouvrir la journée</button>
              )}
            </div>
          </div>
        )}
      </section>
    </div>,
    document.body,
  )
}
