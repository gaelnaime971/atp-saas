'use client'

import { useState } from 'react'
import { RITUAL_OPTIONS, stepDuration, type DayRitual, type RitualDurations, type RitualKey, type RitualStepKey, type RitualStepState } from '@/lib/productivity/ritual'
import { hm, durTxt, human } from '@/lib/productivity/format'
import { CardFrame, Icon } from './parts'
import s from './productivity.module.css'

type StepKey = RitualStepKey

interface Props {
  /** États des étapes (dayRitualSteps), partagés avec la frise et la carte Maintenant. */
  states: Partial<Record<RitualStepKey, RitualStepState>>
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
  nowMin: number
  nowSec: number
  pulseOn: boolean
  nextOpenText: string
  onToggle: (k: RitualKey, v: boolean) => void
  actions: Record<StepKey, () => void>
}

export interface RitualStepItem { k: StepKey; icon: string; title: string; short: string; s: number; d: number }

/**
 * Étapes du rituel du jour (sport, méditation, routine, session, journal).
 * Jour férié : le sport seul. Partagé par la carte Rituel et le cockpit.
 */
export function ritualStepList(ritual: DayRitual, dur: RitualDurations, sportDay: boolean, open: number, sessionEnd: number): RitualStepItem[] {
  const sr = ritual.sessions[0]
  const sportStep: RitualStepItem = { k: 'sport', icon: 'padel', title: 'Sport · padel', short: 'Sport', s: ritual.sport.s, d: dur.sport }
  if (!sr) return sportDay ? [sportStep] : []
  return [
    sportStep,
    { k: 'med', icon: 'med', title: 'Méditation', short: 'Méditation', s: sr.med.s, d: dur.med },
    { k: 'routine', icon: 'routine', title: 'Routine pré-marché', short: 'Routine', s: sr.routine.s, d: dur.routine },
    { k: 'session', icon: 'session', title: 'Session US · NQ / YM', short: 'Session', s: open, d: sessionEnd - open },
    { k: 'journal', icon: 'journal', title: 'Journal de session', short: 'Journal', s: sessionEnd + 10, d: 15 },
  ]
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
  // Jour férié : le sport reste, méditation, routine, session et journal disparaissent.
  const steps = ritualStepList(p.ritual, p.dur, p.sportDay, p.open, p.sessionEnd)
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
            const st = p.states[x.k] ?? 'pending'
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
