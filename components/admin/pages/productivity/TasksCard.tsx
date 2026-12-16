'use client'

import { useEffect, useRef, useState, type RefObject } from 'react'
import type { ParsedTask } from '@/lib/productivity/quick-add'
import { hm } from '@/lib/productivity/format'
import type { Task } from './types'
import { CardFrame, Check, Icon, Toast, CAT, catColor } from './parts'
import s from './productivity.module.css'

type Tab = 'jour' | 'avenir' | 'faites'

interface Props {
  /** Panneau du cockpit : titre masqué (le panneau a déjà le sien), gardé pour les lecteurs d'écran. */
  hideTitle?: boolean
  tasks: Task[]
  tab: Tab
  setTab: (t: Tab) => void
  draft: string
  setDraft: (v: string) => void
  parsed: ParsedTask | null
  onAdd: () => void
  inputRef: RefObject<HTMLInputElement | null>
  fresh: string | null
  onToggle: (t: Task) => void
  onPlan: (t: Task) => void
  toast: string | null
}

const ANG = [0, 45, 90, 135, 180, 225, 270, 315]

/** Ce que l'ajout rapide a compris (jour, heure, catégorie…). Partagé avec le cockpit. */
export function qaChips(pz: ParsedTask | null): { icon: string; t: string; c: string }[] {
  if (!pz) return []
  return [
    { icon: 'calendar', t: pz.day ? (pz.day === 1 ? 'Demain' : pz.dayLabel) : 'Aujourd’hui', c: 'var(--pv-text-2)' },
    pz.at !== null ? { icon: 'clock', t: hm(pz.at), c: 'var(--pv-text-2)' } : null,
    { icon: 'dot', t: CAT[pz.cat].label, c: catColor(pz.cat) },
    pz.prio ? { icon: 'flag', t: pz.prio > 1 ? 'Urgent' : 'Important', c: 'var(--pv-warn-light)' } : null,
    pz.top ? { icon: 'star', t: 'Top 3', c: 'var(--pv-gold-light)' } : null,
  ].filter((x): x is { icon: string; t: string; c: string } => !!x)
}

export default function TasksCard({ inputRef, ...p }: Props) {
  const [burst, setBurst] = useState<{ id: string; go: boolean } | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const today = p.tasks.filter(t => !t.day)
  const later = p.tasks.filter(t => t.day)
  const doneToday = today.filter(t => t.done)
  const canAdd = !!(p.parsed && p.parsed.title)

  const toggle = (t: Task) => {
    p.onToggle(t)
    if (!t.done) {
      timers.current.forEach(clearTimeout)
      setBurst({ id: t.id, go: false })
      timers.current = [
        setTimeout(() => setBurst({ id: t.id, go: true }), 40),
        setTimeout(() => setBurst(null), 800),
      ]
    } else setBurst(null)
  }

  const item = (t: Task) => {
    const isB = burst?.id === t.id
    const isF = p.fresh === t.id
    const hasAt = t.at != null
    const when = t.day ? `${t.day === 1 ? 'Demain' : t.dayLabel || `Dans ${t.day} jours`}${hasAt ? ` · ${hm(t.at!)}` : ''}` : hasAt ? hm(t.at!) : 'Sans horaire'
    return (
      <div key={t.id} className={s.taskRow} style={{ opacity: isF ? 0 : t.done ? 0.72 : 1, transform: isF ? 'translateY(-10px)' : 'none' }}>
        <button
          type="button" className={s.check} style={{ position: 'relative', flex: '0 0 auto', marginLeft: -11 }}
          onClick={() => toggle(t)} aria-pressed={t.done} aria-label={`${t.done ? 'Rouvrir : ' : 'Terminer : '}${t.title}`}
        >
          {isB && ANG.map((a, j) => {
            const r = (a * Math.PI) / 180
            const dd = burst!.go ? 22 : 0
            return (
              <span key={a} aria-hidden="true" className={s.burstDot}
                style={{ background: j % 2 ? 'var(--pv-gold-light)' : catColor(t.cat), opacity: burst!.go ? 0 : 1, transform: `translate(${(Math.cos(r) * dd).toFixed(1)}px, ${(Math.sin(r) * dd).toFixed(1)}px) scale(${burst!.go ? 0.4 : 1})` }} />
            )
          })}
          <span style={{ display: 'inline-flex', transform: `scale(${isB && !burst!.go ? 1.22 : 1})`, transition: 'transform 0.3s cubic-bezier(0.3, 1.6, 0.5, 1)' }}>
            <Check on={t.done} square top={t.top} />
          </span>
        </button>
        <div style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3, padding: '7px 0' }}>
          <p className={s.taskTitle} style={{ color: t.done ? 'var(--pv-muted)' : 'var(--pv-text)', textDecoration: t.done ? 'line-through' : 'none' }}>{t.title}</p>
          <p style={{ margin: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '2px 10px', fontSize: 12, color: 'var(--pv-muted)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span aria-hidden="true" className={s.dot} style={{ width: 7, height: 7, background: catColor(t.cat) }} />{CAT[t.cat].label}
            </span>
            <span className={s.mono} style={{ fontSize: 11.5 }}>{when}</span>
            {t.carried && <span style={{ color: 'var(--pv-text-2)' }}>reportée</span>}
            {t.prio > 0 && <span style={{ color: 'var(--pv-warn-light)' }}>{t.prio > 1 ? 'Urgent' : 'Important'}</span>}
            {t.rec && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icon name="repeat" size={12} />{t.rec}</span>}
          </p>
        </div>
        {!t.done && !t.day && !hasAt && (
          <button type="button" className={s.clockBtn} onClick={() => p.onPlan(t)} aria-label={`Planifier dans un créneau libre : ${t.title}`}>
            <Icon name="clock" size={15} />
          </button>
        )}
      </div>
    )
  }

  const head = (label: string, icon: string, color: string, mt: number) => (
    <span key={label} className={s.label} style={{ display: 'flex', marginTop: mt, paddingBottom: 6, color }}>
      <Icon name={icon} size={13} />{label}
    </span>
  )

  let list: React.ReactNode[] = []
  if (p.tab === 'jour') {
    const top = today.filter(t => t.top)
    const rest = today.filter(t => !t.top)
    list = [
      ...(top.length ? [head('TOP 3 · COMPTE DOUBLE', 'star', 'var(--pv-gold-light)', 0), ...top.map(item)] : []),
      ...(rest.length ? [head(top.length ? 'LE RESTE' : 'AUJOURD’HUI', 'dot', 'var(--pv-muted)', top.length ? 16 : 0), ...rest.map(item)] : []),
    ]
  } else if (p.tab === 'avenir') list = later.map(item)
  else list = doneToday.map(item)

  const tabs: { key: Tab; label: string; n: number }[] = [
    { key: 'jour', label: 'Aujourd’hui', n: today.length },
    { key: 'avenir', label: 'À venir', n: later.length },
    { key: 'faites', label: 'Faites', n: doneToday.length },
  ]
  const chips = qaChips(p.parsed)

  return (
    <CardFrame delay={400} id="pv-tasks" style={{ gap: 14 }}>
      <div className={s.cardHead}>
        <div className={p.hideTitle ? s.srOnly : s.cardTitle}>
          <span className={s.label}>TÂCHES</span>
          <h2 id="pv-tasks" className={s.h2}>À faire aujourd’hui</h2>
        </div>
        <div role="group" aria-label="Filtrer les tâches" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {tabs.map(t => {
            const on = p.tab === t.key
            return (
              <button key={t.key} type="button" className={s.chip} aria-pressed={on} onClick={() => p.setTab(t.key)}
                style={{ gap: 6, borderColor: on ? 'rgba(var(--pv-gold-rgb), 0.5)' : 'var(--pv-line-2)', background: on ? 'rgba(var(--pv-gold-rgb), 0.14)' : 'transparent', color: on ? 'var(--pv-text)' : 'var(--pv-soft)' }}>
                {t.label}<span className={s.mono} style={{ fontSize: 11.5, color: 'var(--pv-muted)' }}>{t.n}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <label htmlFor="pv-qa" className={s.label}>AJOUT RAPIDE</label>
        <div className={`${s.qa} ${p.draft ? s.qaOn : ''}`}>
          <Icon name="plus" size={18} stroke="var(--pv-gold)" width={2} style={{ flex: '0 0 auto' }} />
          <input
            id="pv-qa" ref={inputRef} type="text" className={s.qaInput} value={p.draft} autoComplete="off"
            onChange={e => p.setDraft(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); p.onAdd() } else if (e.key === 'Escape') (e.target as HTMLInputElement).blur() }}
            placeholder="Appeler un prospect demain 14h #business !"
            aria-describedby="pv-qa-help"
          />
          <button
            type="button" onClick={p.onAdd} disabled={!canAdd} aria-label="Ajouter la tâche"
            style={{ flex: '0 0 auto', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, borderRadius: 10, border: 0, background: canAdd ? 'var(--pv-gold)' : '#1c1c20', color: canAdd ? 'var(--pv-ink)' : 'var(--pv-muted)', cursor: canAdd ? 'pointer' : 'not-allowed', transition: 'background-color 0.2s ease, color 0.2s ease' }}
          >
            <Icon name="arrow" size={16} width={2.2} />
          </button>
        </div>
        {chips.length > 0 ? (
          <div id="pv-qa-help" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
            {chips.map(c => (
              <span key={c.icon + c.t} className={s.qaChip} style={{ color: c.c }}><Icon name={c.icon} size={12} width={2} />{c.t}</span>
            ))}
            <span style={{ fontSize: 12, color: 'var(--pv-muted)' }}>Entrée pour ajouter</span>
          </div>
        ) : (
          <p id="pv-qa-help" style={{ margin: 0, fontSize: 12, lineHeight: 1.5, color: 'var(--pv-muted)' }}>
            Écris naturellement : « demain », « vendredi », « 14h », « #contenu », « ! » pour l’urgence, « top » pour le Top 3.
          </p>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {list}
        {((p.tab === 'jour' && today.length === 0) || (p.tab === 'avenir' && later.length === 0) || (p.tab === 'faites' && doneToday.length === 0)) && (
          <p style={{ margin: 0, padding: '18px 0 8px', fontSize: 13.5, lineHeight: 1.55, color: 'var(--pv-muted)' }}>
            {p.tab === 'jour'
              ? 'Aucune tâche pour aujourd’hui.'
              : p.tab === 'avenir'
                ? 'Rien de prévu pour l’instant. Écris « demain » ou « vendredi » dans une tâche pour la planifier.'
                : 'Aucune tâche faite pour l’instant.'}
          </p>
        )}
      </div>
      {p.toast && <Toast text={p.toast} />}
    </CardFrame>
  )
}
