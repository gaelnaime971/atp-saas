'use client'

import { useState } from 'react'
import { timelineRows, mapPercent, blockFlag, blockOpen } from '@/lib/productivity/timeline'
import { hm, durTxt, human } from '@/lib/productivity/format'
import { DEMO_CANDLES } from '@/lib/productivity/demo'
import type { RitualStepKey, RitualStepState } from '@/lib/productivity/ritual'
import type { DayBlock } from './types'
import { CardFrame, Check, Icon, Toast, CAT, catColor, catTint } from './parts'
import s from './productivity.module.css'

interface Props {
  blocks: DayBlock[]
  nowMin: number
  nowSec: number
  dateTxt: string
  compact: boolean
  trading: boolean
  /** close = clôture réelle du jour (13:00 New York convertie un jour de clôture anticipée). */
  market: { open: number; close: number; early: boolean; holiday: string | null }
  isDone: (b: DayBlock) => boolean
  /** États du rituel (dayRitualSteps) : même règle « Pas fait » que la carte Rituel. */
  ritualStates: Partial<Record<RitualStepKey, RitualStepState>>
  pulseOn: boolean
  toast: string | null
  onToggle: (b: DayBlock) => void
  onAction: (b: DayBlock) => void
  onPlanHere: (start: number) => void
  /** État de l'agenda Google et rendez-vous sur la journée entière. */
  calendar: { status: 'loading' | 'ok' | 'not-configured' | 'unavailable'; syncedAt: string | null; names: string[] }
  allDay: { id: string; title: string; note: string | null }[]
  /** Ouvre avec les blocs passés affichés (panneau « Journée » du cockpit). */
  defaultShowPast?: boolean
  /** Panneau du cockpit : titre masqué (le panneau a déjà le sien), gardé pour les lecteurs d'écran. */
  hideTitle?: boolean
}

/** Bloc qu'on coche : étape du rituel ou tâche. */
export const blockCheckable = (b: DayBlock) => !!(b.ritual || b.taskId)

/**
 * Aspect d'un bloc de la frise (en cours, passé, remplissage, étiquette).
 * Partagé par la carte Journée et le cockpit.
 */
export function blockLook(b: DayBlock, now: number, done: boolean, flag: 'missed' | 'late' | null) {
  const isPast = b.e <= now
  const cur = b.s <= now && now < b.e
  const fill = cur ? Math.round(((now - b.s) / (b.e - b.s)) * 100) : isPast ? 100 : 0
  const warn = !cur && !!flag
  const tag = cur ? 'EN COURS' : flag === 'missed' ? 'PAS FAIT' : flag === 'late' ? 'À RATTRAPER' : b.top ? 'TOP 3' : b.meet ? 'GOOGLE' : b.whoop && done ? 'WHOOP' : ''
  const tagC = cur || b.top ? 'var(--pv-gold-light)' : warn ? 'var(--pv-warn-light)' : b.whoop ? 'var(--color-cat-corps)' : 'var(--color-cat-business)'
  const tagBg = cur || b.top ? 'rgba(var(--pv-gold-rgb), 0.12)' : warn ? 'rgba(var(--color-warn-rgb), 0.12)' : b.whoop ? 'rgba(var(--color-cat-corps-rgb), 0.12)' : 'rgba(var(--color-cat-business-rgb), 0.1)'
  return { isPast, cur, fill, tag, tagC, tagBg, warn }
}

/** Action d'un bloc à venir : visio, live, créneau messages. null sinon. */
export function blockAction(b: DayBlock, now: number): { label: string; icon: string } | null {
  if (b.e <= now || !((b.meet && b.link) || b.session || b.slot !== undefined)) return null
  return b.meet ? { label: 'Rejoindre', icon: 'video' } : b.session ? { label: 'Live', icon: 'ext' } : { label: 'Messages', icon: 'inbox' }
}

const CANDLES = (() => {
  const out: { x: number; wt: number; wh: number; bx: number; bt: number; bh: number; up: boolean }[] = []
  let pv = 0
  DEMO_CANDLES.forEach((d, i) => {
    const top = 36 - Math.max(pv, pv + d) * 1.6
    const bh = Math.max(3, Math.abs(d) * 1.6)
    out.push({ x: 7 + i * 11, wt: top - 3, wh: bh + 6, bx: 4.5 + i * 11, bt: top, bh, up: d > 0 })
    pv += d
  })
  return out
})()

const line = (past: boolean) => `2px ${past ? 'solid' : 'dashed'} ${past ? 'rgba(var(--pv-gold-rgb), 0.55)' : '#2f2f36'}`

export default function DayCard(p: Props) {
  const [showPast, setShowPast] = useState(!!p.defaultShowPast)
  const [showAll, setShowAll] = useState(false)
  const now = p.nowMin
  const checkable = blockCheckable
  const open = (b: DayBlock) => blockOpen(b, now, b.ritual ? p.ritualStates[b.ritual] : undefined)
  const past = p.blocks.filter(b => !open(b))
  const pastChk = past.filter(checkable)
  const visAll = showPast ? p.blocks : p.blocks.filter(open)
  const vis = p.compact && !showAll ? visAll.slice(0, 5) : visAll
  const moreN = visAll.length - vis.length
  const rows = timelineRows(vis, now, showPast)

  const blockRow = (b: DayBlock) => {
    const done = p.isDone(b)
    const flag = blockFlag(b, now, done, b.ritual ? p.ritualStates[b.ritual] : undefined)
    const { isPast, cur, fill, tag, tagC, tagBg, warn } = blockLook(b, now, done, flag)
    const act = blockAction(b, now)
    const hasAct = !p.compact && !!act
    const icon = b.icon || CAT[b.cat].icon
    return (
      <div key={b.id} className={s.blockRow} style={{ opacity: isPast && !warn ? 0.55 : 1 }}>
        <span className={s.mono} style={{ paddingTop: 10, fontSize: 12, color: cur ? 'var(--pv-gold-light)' : 'var(--pv-muted)' }}>{hm(b.s)}</span>
        <span
          aria-hidden="true" className={s.capsule}
          style={{
            minHeight: Math.round(Math.min(112, Math.max(48, (b.e - b.s) * 0.9))),
            background: catTint(b.cat, isPast ? 0.06 : 0.1),
            border: `1px solid ${cur ? 'rgba(226, 200, 154, 0.8)' : catTint(b.cat, isPast ? 0.16 : 0.32)}`,
            boxShadow: cur ? '0 0 0 4px rgba(var(--pv-gold-rgb), 0.1), 0 10px 30px -10px rgba(var(--pv-gold-rgb), 0.5)' : 'none',
            color: catColor(b.cat),
          }}
        >
          <span className={s.capsuleFill} style={{ height: `${fill}%`, background: catTint(b.cat, cur ? 0.34 : 0.14) }} />
          <Icon name={icon} size={17} style={{ position: 'relative' }} />
        </span>
        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3, padding: '7px 0 10px' }}>
          <p className={s.blockTitle}>
            {b.title}
            {tag && <span className={s.blockTag} style={{ background: tagBg, color: tagC }}>{tag}</span>}
          </p>
          <p className={s.meta}>{hm(b.s)} – {hm(b.e)} · {durTxt(b.e - b.s)}{b.note ? ` · ${b.note}` : ''}</p>
          {b.session && (
            <div aria-hidden="true" style={{ position: 'relative', width: 180, height: 40, marginTop: 6 }}>
              {CANDLES.map((k, i) => (
                <span key={i}>
                  <span style={{ position: 'absolute', left: k.x, top: k.wt, width: 1, height: k.wh, background: k.up ? 'var(--pv-gold)' : '#52525b' }} />
                  <span style={{ position: 'absolute', left: k.bx, top: k.bt, width: 6, height: k.bh, borderRadius: 1, background: k.up ? 'var(--pv-gold)' : '#52525b' }} />
                </span>
              ))}
            </div>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, paddingTop: 2 }}>
          {hasAct && (
            <button type="button" className={s.chip} style={{ borderRadius: 12, gap: 6 }} onClick={() => p.onAction(b)}>
              <Icon name={act!.icon} size={14} />
              {act!.label}
            </button>
          )}
          {checkable(b) && (
            <button type="button" className={s.check} style={{ margin: '-2px -8px 0 0' }} onClick={() => p.onToggle(b)} aria-pressed={done}
              aria-label={`${done ? 'Marquer comme non fait : ' : 'Marquer comme fait : '}${b.title}`}>
              <Check on={done} warn={warn} />
            </button>
          )}
        </div>
      </div>
    )
  }

  const hours = [8, 10, 12, 14, 16, 18]
  return (
    <CardFrame delay={240} flex="1.15 1 520px" id="pv-day">
      <div className={s.cardHead}>
        <div className={p.hideTitle ? s.srOnly : s.cardTitle}>
          <span className={s.label}>MA JOURNÉE</span>
          <h2 id="pv-day" className={s.h2}>{p.dateTxt}</h2>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <span className={s.pill} role="status" title={p.calendar.names.length ? p.calendar.names.join(' · ') : undefined}>
            <Icon name="calendar" size={14} stroke={p.calendar.status === 'ok' ? 'var(--color-cat-business)' : 'var(--pv-muted)'} />
            {p.calendar.status === 'not-configured' ? 'Agenda non connecté'
              : p.calendar.status === 'unavailable' ? `Agenda indisponible pour l’instant${p.calendar.syncedAt ? ` · lu à ${p.calendar.syncedAt}` : ''}`
                : p.calendar.status === 'loading' ? 'Google Agenda…'
                  : `Google Agenda · synchro ${p.calendar.syncedAt ?? ''}`.trim()}
          </span>
          <button type="button" className={s.chip} style={{ padding: '0 14px' }} onClick={() => setShowPast(v => !v)} aria-pressed={showPast}>
            {showPast ? 'Masquer le passé' : 'Toute la journée'}
          </button>
        </div>
      </div>

      {p.allDay.length > 0 && (
        <ul aria-label="Toute la journée" style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {p.allDay.map(a => (
            <li key={a.id} className={s.pill} style={{ height: 'auto', minHeight: 30, padding: '4px 12px', maxWidth: '100%' }}>
              <span className={s.mono} style={{ flex: '0 0 auto', fontSize: 10, letterSpacing: '0.12em', color: 'var(--color-cat-business)' }}>JOURNÉE</span>
              <span style={{ minWidth: 0, overflowWrap: 'anywhere', color: 'var(--pv-text-2)' }}>{a.title}{a.note ? <span style={{ color: 'var(--pv-muted)' }}> · {a.note}</span> : null}</span>
            </li>
          ))}
        </ul>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div className={s.mono} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, fontSize: 10, letterSpacing: '0.12em', color: 'var(--pv-muted)' }}>
          <span>07:00 → 20:00</span>
          <span style={{ color: '#b8976a' }}>{p.trading ? `MARCHÉ US ${hm(p.market.open)} – ${hm(p.market.close)}${p.market.early ? (p.compact ? ' · ANTICIPÉE' : ' · CLÔTURE ANTICIPÉE') : ''}` : p.market.holiday ? `MARCHÉ US FERMÉ · ${p.market.holiday.toUpperCase()}` : 'MARCHÉ US FERMÉ'}</span>
        </div>
        <div className={s.map}>
          {p.trading && (
            <span aria-hidden="true" style={{ position: 'absolute', top: 0, bottom: 0, left: `${mapPercent(p.market.open).toFixed(2)}%`, width: `${(mapPercent(p.market.close) - mapPercent(p.market.open)).toFixed(2)}%`, boxSizing: 'border-box', background: 'rgba(var(--pv-gold-rgb), 0.06)', borderLeft: '1px dashed rgba(var(--pv-gold-rgb), 0.4)', borderRight: '1px dashed rgba(var(--pv-gold-rgb), 0.4)' }} />
          )}
          {p.blocks.map(b => (
            <span key={b.id} aria-hidden="true" style={{ position: 'absolute', top: 8, bottom: 8, left: `${mapPercent(b.s).toFixed(2)}%`, width: `${Math.max(0.8, mapPercent(b.e) - mapPercent(b.s)).toFixed(2)}%`, borderRadius: 4, background: catTint(b.cat, b.e <= now ? 0.5 : 0.85) }} />
          ))}
          <span aria-hidden="true" className={s.mapPast} style={{ width: `${mapPercent(now).toFixed(2)}%` }} />
          <span aria-hidden="true" className={s.mapNow} style={{ left: `${mapPercent(now).toFixed(2)}%` }} />
        </div>
        <div aria-hidden="true" style={{ position: 'relative', height: 14 }}>
          {hours.map(h => (
            <span key={h} className={s.mono} style={{ position: 'absolute', left: `${mapPercent(h * 60).toFixed(2)}%`, transform: 'translateX(-50%)', fontSize: 10, color: 'var(--pv-muted)' }}>{String(h).padStart(2, '0')}h</span>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {!showPast && past.length > 0 && (
          <button type="button" className={s.dashedBtn} style={{ marginBottom: 10 }} onClick={() => setShowPast(true)}>
            <Icon name="check" size={15} stroke="var(--pv-gold)" width={2.2} />
            <span style={{ flex: '1 1 auto' }}>
              {past.length} {past.length > 1 ? 'blocs passés' : 'bloc passé'}{pastChk.length ? ` · ${pastChk.filter(p.isDone).length}/${pastChk.length} faits` : ''}
            </span>
            <span style={{ color: 'var(--pv-gold)' }}>Afficher</span>
          </button>
        )}
        {rows.map((r, i) => {
          if (r.type === 'block') return blockRow(r.block)
          if (r.type === 'now') {
            return (
              <div key={`now-${i}`} className={s.lineRow} style={{ alignItems: 'center', minHeight: 46 }}>
                <span className={s.mono} style={{ fontSize: 12, fontWeight: 500, color: 'var(--pv-gold-light)' }}>{hm(now)}</span>
                <span aria-hidden="true" className={s.pulse} style={{ justifySelf: 'center', width: 12, height: 12, background: 'var(--pv-gold-light)', boxShadow: `0 0 0 ${p.pulseOn ? 7 : 2}px rgba(226, 200, 154, 0.22), 0 0 16px rgba(226, 200, 154, 0.7)` }} />
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <span aria-hidden="true" style={{ flex: '0 0 24px', height: 2, borderRadius: 1, background: 'var(--pv-gold-light)' }} />
                  <span style={{ fontSize: 13, color: 'var(--pv-gold-light)' }}>Maintenant · {r.next.title.toLowerCase()} dans {human(r.next.s * 60 - p.nowSec)}</span>
                </div>
              </div>
            )
          }
          if (r.type === 'gap') {
            return (
              <div key={`gap-${i}`} className={s.lineRow} style={{ minHeight: 46 }}>
                <span />
                <span aria-hidden="true" style={{ justifySelf: 'center', width: 0, borderLeft: line(r.past) }} />
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 12px', fontSize: 12.5, color: 'var(--pv-muted)' }}>
                  <span>Temps libre · {durTxt(r.minutes)}</span>
                  {r.canPlan && (
                    <button type="button" className={s.planBtn} onClick={() => p.onPlanHere(r.start)}>
                      <Icon name="plus" size={13} width={2} />Planifier ici
                    </button>
                  )}
                </div>
              </div>
            )
          }
          return (
            <div key={`sp-${i}`} aria-hidden="true" className={s.lineRow} style={{ height: 12 }}>
              <span /><span style={{ justifySelf: 'center', width: 0, borderLeft: line(r.past) }} /><span />
            </div>
          )
        })}
        {moreN > 0 && (
          <button type="button" className={s.dashedBtn} style={{ justifyContent: 'center', marginTop: 10, color: 'var(--pv-gold)' }} onClick={() => setShowAll(true)}>
            Voir la suite de la journée ({moreN})
          </button>
        )}
        {vis.length === 0 && <p className={s.meta} style={{ padding: '12px 0' }}>Plus rien de prévu aujourd’hui.</p>}
      </div>
      {p.toast && <Toast text={p.toast} icon={false} />}
    </CardFrame>
  )
}
