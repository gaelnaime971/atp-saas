'use client'

import type { CSSProperties } from 'react'
import type { DayRitualStep, RitualStepKey, RitualStepKind, RitualStepState } from '@/lib/productivity/ritual'
import { hm, durTxt, human } from '@/lib/productivity/format'
import { CardFrame, Icon } from './parts'
import s from './productivity.module.css'

/** Une étape de la séquence du jour, prête à afficher (carte Rituel, cockpit). */
export interface RitualStepItem {
  k: RitualStepKey
  kind: RitualStepKind
  icon: string
  title: string
  short: string
  s: number
  d: number
  state: RitualStepState
  /** « 07:52 » ou « 07:52 · via WHOOP » : heure où l'étape a été faite. */
  doneAt?: string
}

/**
 * Étapes du jour : celles du rituel (dans l'ordre des heures), puis la
 * session et le journal. Jour férié : les étapes à heure fixe seules.
 * Partagé par la carte Rituel et le cockpit.
 */
export function ritualStepList(steps: readonly DayRitualStep[], doneAt: Readonly<Record<string, string | undefined>>): RitualStepItem[] {
  return steps.map(x => {
    const base = { k: x.k, kind: x.kind, s: x.s, d: x.e - x.s, state: x.state, doneAt: doneAt[x.k] }
    if (x.kind === 'session') return { ...base, icon: 'session', title: 'Session US · NQ / YM', short: 'Session' }
    if (x.kind === 'journal') return { ...base, icon: 'journal', title: 'Journal de session', short: 'Journal' }
    const name = x.step?.name.trim()
    return { ...base, icon: x.step?.ico ?? 'dot', title: name || 'Étape sans nom', short: name || 'Sans nom' }
  })
}

/** Texte sous l'étape : long (carte Rituel) ou court (frise du cockpit). Même règle partout. */
export function ritualStepMeta(x: RitualStepItem, nowSec: number, sessionEnd: number, short: boolean): { text: string; color: string; title?: string } {
  const startsIn = x.s * 60 - nowSec
  const at = x.doneAt
  const warn = x.state === 'missed' || x.state === 'late'
  const color = x.state === 'current' ? 'var(--pv-gold-light)' : warn ? 'var(--pv-warn-light)' : short && x.state === 'done' ? 'var(--pv-soft)' : 'var(--pv-muted)'
  if (short) {
    const text = x.state === 'done' ? (x.kind === 'session' ? `Finie ${hm(sessionEnd)}` : at ? `Fait ${at.split(' · ')[0]}` : 'Fait')
      : x.state === 'skipped' ? 'Passée'
        : x.state === 'missed' ? 'Pas fait'
          : x.state === 'late' ? 'À rattraper'
            : x.state === 'current' ? (startsIn > 0 ? `Dans ${human(startsIn)}` : 'En cours') : hm(x.s)
    return { text, color, title: x.state === 'done' && at ? `Fait à ${at}` : undefined }
  }
  const text = x.state === 'done' ? (x.kind === 'session' ? `Terminée à ${hm(sessionEnd)}` : `Fait${at ? ` à ${at}` : ''}`)
    : x.state === 'skipped' ? 'Passée aujourd’hui'
      : x.state === 'missed' ? `Pas fait · prévu à ${hm(x.s)}`
        : x.state === 'late' ? `À rattraper · prévu à ${hm(x.s)}`
          : `${hm(x.s)} · ${durTxt(x.d)}${x.state === 'current' ? (startsIn > 0 ? ` · dans ${human(startsIn)}` : ' · maintenant') : ''}`
  return { text, color }
}

/** Couleurs du rond d'une étape (le halo de l'étape en cours est dimensionné par l'appelant). */
export function ritualNodeColors(state: RitualStepState): { border: string; background: string; color: string; halo: boolean } {
  const done = state === 'done'
  const cur = state === 'current'
  const warn = state === 'missed' || state === 'late'
  return {
    border: done || cur ? 'var(--pv-gold)' : warn ? 'rgba(var(--color-warn-rgb), 0.7)' : 'var(--pv-line-3)',
    background: done ? 'var(--pv-gold)' : cur ? 'rgba(var(--pv-gold-rgb), 0.12)' : warn ? 'rgba(var(--color-warn-rgb), 0.1)' : 'var(--pv-card)',
    color: done ? 'var(--pv-ink)' : cur ? 'var(--pv-gold-light)' : warn ? 'var(--pv-warn-light)' : 'var(--pv-muted)',
    halo: cur,
  }
}

export interface RitualAction {
  label: string
  icon: string
  run: () => void
}

interface Props {
  steps: RitualStepItem[]
  /** Étapes comptées dans le score (faites / pas passées). */
  count: number
  total: number
  sessionEnd: number
  nowSec: number
  pulseOn: boolean
  /** Marge avant l'ouverture, pour la note du bas. */
  buffer: number
  trading: boolean
  emptyText: string
  onToggle: (k: RitualStepKey, v: boolean) => void
  /** Action de l'étape en cours (bouton à droite). */
  action: (x: RitualStepItem) => RitualAction
  onEdit: () => void
}

export default function RitualCard(p: Props) {
  return (
    <CardFrame delay={320} id="pv-rit" style={{ gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <div className={s.cardTitle}>
          <span className={s.label}>RITUEL AVANT SESSION</span>
          <h2 id="pv-rit" className={s.h2}>Ta séquence du jour</h2>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className={s.goldNum}>{p.count}/{p.total}</span>
          <button type="button" className={s.chip} style={{ borderRadius: 12, gap: 6 }} onClick={p.onEdit} aria-haspopup="dialog">
            <Icon name="journal" size={15} />Modifier
          </button>
        </div>
      </div>

      {p.steps.length === 0 ? (
        <p className={s.meta}>{p.emptyText}</p>
      ) : (
        <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column' }}>
          {p.steps.map((x, i) => {
            const done = x.state === 'done'
            const meta = ritualStepMeta(x, p.nowSec, p.sessionEnd, false)
            const nc = ritualNodeColors(x.state)
            const nodeStyle: CSSProperties = {
              border: `1.5px solid ${nc.border}`, background: nc.background, color: nc.color,
              boxShadow: nc.halo ? `0 0 0 ${p.pulseOn ? 7 : 3}px rgba(var(--pv-gold-rgb), 0.14)` : 'none',
            }
            const act = x.state === 'current' ? p.action(x) : null
            return (
              <li key={x.k} style={{ display: 'grid', gridTemplateColumns: '44px minmax(0, 1fr) auto', columnGap: 14 }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  {x.kind === 'session' ? (
                    <span className={s.stepNode} style={nodeStyle}><Icon name={x.icon} size={18} /></span>
                  ) : (
                    <button
                      type="button" className={s.stepNode} style={{ ...nodeStyle, cursor: 'pointer' }} aria-pressed={done}
                      aria-label={`${done ? 'Marquer comme non fait : ' : 'Marquer comme fait : '}${x.title}`}
                      onClick={() => p.onToggle(x.k, !done)}
                    >
                      <Icon name={x.icon} size={18} />
                    </button>
                  )}
                  {i < p.steps.length - 1 && <span aria-hidden="true" className={s.stepLine} style={{ background: done ? 'rgba(var(--pv-gold-rgb), 0.7)' : 'var(--pv-line-2)' }} />}
                </div>
                <div style={{ minWidth: 0, padding: '9px 0 14px' }}>
                  <p style={{ margin: 0, fontSize: 15, fontWeight: 600, lineHeight: 1.3, overflowWrap: 'anywhere' }}>{x.title}</p>
                  <p style={{ margin: '2px 0 0', fontSize: 12.5, color: meta.color }}>{meta.text}</p>
                </div>
                <div style={{ paddingTop: 2 }}>
                  {act && (
                    <button type="button" className={s.btnSoft} onClick={act.run}>
                      <Icon name={act.icon} size={14} width={2} />{act.label}
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      )}
      {!p.trading && p.steps.length > 0 && <p className={s.meta}>{p.emptyText}</p>}
      {p.trading && <p className={s.note}>
        <Icon name="spark" size={14} stroke="var(--pv-gold)" style={{ flex: '0 0 auto', marginTop: 2 }} />
        Tes étapes « avant la session » se calent toutes seules pour finir {p.buffer ? `${p.buffer} min avant l’ouverture` : 'à l’ouverture'}. Une 2e session dans la journée : elles se replacent aussi avant elle.
      </p>}
    </CardFrame>
  )
}
