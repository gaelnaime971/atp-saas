'use client'

import { useState } from 'react'
import { RITUAL_OPTIONS, ritualStepStates, stepDuration, type DayRitual, type RitualDurations, type RitualKey, type RitualStepKey } from '@/lib/productivity/ritual'
import { hm, durTxt, human } from '@/lib/productivity/format'
import { CardFrame, Icon } from './parts'
import s from './productivity.module.css'

type StepKey = RitualStepKey

interface Props {
  trading: boolean
  /** Jour avec sport (jour de bourse ou férié en semaine). */
  sportDay: boolean
  /** Étapes comptées : 4, ou 1 (sport seul) un jour férié. */
  ritTotal: number
  ritual: DayRitual
  open: number
  sessionEnd: number
  dur: RitualDurations
  setDur: (d: RitualDurations) => void
  done: Record<RitualKey, boolean>
  doneAt: Partial<Record<RitualKey, string>>
  skip: Partial<Record<RitualKey, boolean>>
  nowMin: number
  nowSec: number
  pulseOn: boolean
  nextOpenText: string
  onToggle: (k: RitualKey, v: boolean) => void
  actions: Record<StepKey, () => void>
}

const ACT: Record<StepKey, { l: string; i: string }> = {
  sport: { l: 'C’est fait', i: 'check' },
  med: { l: 'Commencer', i: 'play' },
  routine: { l: 'Ouvrir', i: 'ext' },
  session: { l: 'Rejoindre', i: 'ext' },
  journal: { l: 'Noter', i: 'journal' },
}

export default function RitualCard(p: Props) {
  const [setOpen, setSetOpen] = useState(false)
  const sr = p.ritual.sessions[0]
  const sessionDone = p.trading && p.nowMin >= p.sessionEnd
  const sportStep = { k: 'sport' as StepKey, icon: 'padel', title: 'Sport · padel', s: p.ritual.sport.s, d: p.dur.sport }
  // Jour férié : le sport reste, méditation, routine, session et journal disparaissent.
  const steps: { k: StepKey; icon: string; title: string; s: number; d: number }[] = !sr ? (p.sportDay ? [sportStep] : []) : [
    sportStep,
    { k: 'med', icon: 'med', title: 'Méditation', s: sr.med.s, d: p.dur.med },
    { k: 'routine', icon: 'routine', title: 'Routine pré-marché', s: sr.routine.s, d: p.dur.routine },
    { k: 'session', icon: 'session', title: 'Session US · NQ / YM', s: p.open, d: p.sessionEnd - p.open },
    { k: 'journal', icon: 'journal', title: 'Journal de session', s: p.sessionEnd + 10, d: 15 },
  ]
  const isDone = (k: StepKey) => (k === 'session' ? sessionDone : !!p.done[k])
  // « Pas fait » (ambre) pour sport, méditation et routine pas faites à l'ouverture US ;
  // l'étape en cours est la première pas faite dont le moment n'est pas passé.
  const states = ritualStepStates(
    steps.map(x => ({ k: x.k, s: x.s, e: x.s + x.d, done: isDone(x.k), skipped: x.k !== 'session' && !!p.skip[x.k] })),
    p.nowMin,
    sr ? p.open : null,
  )
  const ritCount = (['sport', 'med', 'routine', 'journal'] as const).filter(k => p.done[k]).length

  const stepper = (key: keyof RitualDurations, label: string, hint: string) => {
    const list = RITUAL_OPTIONS[key]
    const i = list.indexOf(p.dur[key])
    return (
      <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid var(--pv-row)' }}>
        <div style={{ flex: '1 1 auto', minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>{label}</p>
          <p style={{ margin: 0, fontSize: 12, color: 'var(--pv-muted)' }}>{hint}</p>
        </div>
        <button type="button" className={s.stepper} disabled={i <= 0} aria-label={`Réduire la durée : ${label}`} onClick={() => p.setDur({ ...p.dur, [key]: stepDuration(key, p.dur[key], -1) })}>−</button>
        <span className={s.mono} style={{ minWidth: 62, textAlign: 'center', fontSize: 14, color: 'var(--pv-gold-light)' }}>{p.dur[key]} min</span>
        <button type="button" className={s.stepper} disabled={i >= list.length - 1} aria-label={`Augmenter la durée : ${label}`} onClick={() => p.setDur({ ...p.dur, [key]: stepDuration(key, p.dur[key], 1) })}>+</button>
      </div>
    )
  }

  return (
    <CardFrame delay={320} id="pv-rit" style={{ gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <div className={s.cardTitle}>
          <span className={s.label}>RITUEL AVANT SESSION</span>
          <h2 id="pv-rit" className={s.h2}>Ta séquence du jour</h2>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className={s.goldNum}>{ritCount}/{p.ritTotal}</span>
          <button
            type="button" className={s.iconBtn} onClick={() => setSetOpen(v => !v)} aria-expanded={setOpen} aria-label="Régler les durées du rituel"
            style={{ borderColor: setOpen ? 'rgba(var(--pv-gold-rgb), 0.55)' : undefined, background: setOpen ? 'rgba(var(--pv-gold-rgb), 0.12)' : undefined }}
          >
            <Icon name="sliders" size={17} stroke="var(--pv-text-2)" />
          </button>
        </div>
      </div>

      {setOpen && (
        <div style={{ display: 'flex', flexDirection: 'column', padding: '4px 14px', borderRadius: 16, background: 'var(--pv-inset)', border: '1px solid var(--pv-line-2)' }}>
          {stepper('sport', 'Sport', 'avant la 1re session')}
          {stepper('med', 'Méditation', 'avant chaque session')}
          {stepper('routine', 'Routine pré-marché', 'avant chaque session')}
          <p style={{ margin: 0, padding: '10px 0 8px', fontSize: 12.5, lineHeight: 1.5, color: 'var(--pv-soft)' }}>
            Les blocs se recalent tout seuls pour finir 10 min avant l’ouverture US : regarde ta journée bouger.
          </p>
        </div>
      )}

      {steps.length === 0 ? (
        <p className={s.meta}>{p.nextOpenText}</p>
      ) : (
        <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column' }}>
          {steps.map((x, i) => {
            const st = states[i]
            const done = st === 'done'
            const cur = st === 'current'
            const skipped = st === 'skipped'
            const missed = st === 'missed'
            const startsIn = x.s * 60 - p.nowSec
            const meta = done
              ? x.k === 'session' ? `Terminée à ${hm(p.sessionEnd)}` : `Fait${p.doneAt[x.k] ? ` à ${p.doneAt[x.k]}` : ''}`
              : skipped ? 'Passée aujourd’hui'
                : missed ? `Pas fait · prévu à ${hm(x.s)}`
                : `${hm(x.s)} · ${durTxt(x.d)}${cur ? (startsIn > 0 ? ` · dans ${human(startsIn)}` : ' · maintenant') : ''}`
            const nodeStyle = {
              border: `1.5px solid ${done || cur ? 'var(--pv-gold)' : missed ? 'var(--color-warn)' : 'var(--pv-line-3)'}`,
              background: done ? 'var(--pv-gold)' : cur ? 'rgba(var(--pv-gold-rgb), 0.12)' : missed ? 'rgba(var(--color-warn-rgb), 0.1)' : 'var(--pv-card)',
              color: done ? 'var(--pv-ink)' : cur ? 'var(--pv-gold-light)' : missed ? 'var(--pv-warn-light)' : 'var(--pv-muted)',
              boxShadow: cur ? `0 0 0 ${p.pulseOn ? 7 : 3}px rgba(var(--pv-gold-rgb), 0.14)` : 'none',
            }
            return (
              <li key={x.k} style={{ display: 'grid', gridTemplateColumns: '44px minmax(0, 1fr) auto', columnGap: 14 }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  {x.k === 'session' ? (
                    <span className={s.stepNode} style={nodeStyle}><Icon name={x.icon} size={18} /></span>
                  ) : (
                    <button
                      type="button" className={s.stepNode} style={{ ...nodeStyle, cursor: 'pointer' }} aria-pressed={done}
                      aria-label={`${done ? 'Marquer comme non fait : ' : 'Marquer comme fait : '}${x.title}`}
                      onClick={() => p.onToggle(x.k as RitualKey, !done)}
                    >
                      <Icon name={x.icon} size={18} />
                    </button>
                  )}
                  {i < steps.length - 1 && <span aria-hidden="true" className={s.stepLine} style={{ background: done ? 'rgba(var(--pv-gold-rgb), 0.7)' : 'var(--pv-line-2)' }} />}
                </div>
                <div style={{ minWidth: 0, padding: '9px 0 14px' }}>
                  <p style={{ margin: 0, fontSize: 15, fontWeight: 600, lineHeight: 1.3 }}>{x.title}</p>
                  <p style={{ margin: '2px 0 0', fontSize: 12.5, color: cur ? 'var(--pv-gold-light)' : missed ? 'var(--pv-warn-light)' : 'var(--pv-muted)' }}>{meta}</p>
                </div>
                <div style={{ paddingTop: 2 }}>
                  {cur && (
                    <button type="button" className={s.btnSoft} onClick={p.actions[x.k]}>
                      <Icon name={ACT[x.k].i} size={14} width={2} />{ACT[x.k].l}
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      )}
      {!sr && steps.length > 0 && <p className={s.meta}>{p.nextOpenText}</p>}
      {sr && <p className={s.note}>
        <Icon name="spark" size={14} stroke="var(--pv-gold)" style={{ flex: '0 0 auto', marginTop: 2 }} />
        Calé tout seul avant chaque session. Une 2e session dans la journée : méditation et routine se placent aussi avant elle.
      </p>}
    </CardFrame>
  )
}
