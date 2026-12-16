'use client'

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import Reveal from '@/components/ui/Reveal'
import { hm, human, durTxt, groupDigits } from '@/lib/productivity/format'
import { timelineRows, mapPercent, blockMissed, type TimelineRow } from '@/lib/productivity/timeline'
import { fitTimeline, cockpitTaskPick, type CockpitCard, type FitKind, type FitSizes } from '@/lib/productivity/cockpit'
import type { ParsedTask } from '@/lib/productivity/quick-add'
import type { RitualKey, RitualStepKey, RitualStepState } from '@/lib/productivity/ritual'
import type { DiffusionState, ScoreTierKey } from '@/lib/productivity/score'
import type { PostChannel } from '@/lib/productivity/store'
import { DEMO_CHANNELS, DEMO_SLOTS, DEMO_FOLLOW_UPS, DEMO_INSTRUMENTS } from '@/lib/productivity/demo'
import type { DayBlock, DialModel, HeroModel, Task } from './types'
import type { WhoopState } from './useWhoop'
import { Icon, CAT, DemoBadge, catColor, catTint } from './parts'
import { blockAction, blockCheckable, blockLook } from './DayCard'
import type { RitualStepItem } from './RitualCard'
import { ZONE, HEART_UNSUPPORTED, bodyTitle, heartLook, whoopMetrics, type BodyHeart } from './BodyCard'
import { tradingView, money, type TradingInput } from './TradingCard'
import { LAB, chanLook, nextChanState } from './DiffusionCard'
import { QC, tierStyle } from './ScoreCard'
import { qaChips } from './TasksCard'
import { useFillViewport } from './useCockpit'
import s from './productivity.module.css'
import c from './cockpit.module.css'

/**
 * Cockpit de la page Productivité (grand écran, 1600 × 760 et plus) :
 * tout sur un écran, sans scroll. Aucune donnée ni règle propre : tout vient
 * de Productivity.tsx (mêmes états, mêmes fonctions que la page empilée).
 * Le détail s'ouvre dans un panneau à droite (CockpitPanel).
 */

export type PanelKey = 'taches' | 'journee' | 'score' | 'corps' | 'messages'

type Calendar = { status: 'loading' | 'ok' | 'not-configured' | 'unavailable'; names: string[] }

export interface CockpitProps {
  /** Panneau, mode focus ou clôture ouvert par-dessus. */
  hidden: boolean
  mounted: boolean
  pulseOn: boolean
  head: {
    dateTxt: string
    greet: string
    summary: string
    clocks: { city: string; time: string; main: boolean }[]
    closed: boolean
    /** Heure de clôture passée, journée pas clôturée : bouton en or. */
    cloHot: boolean
  }
  score: { score: number; tier: { key: ScoreTierKey; label: string }; pillars: [number, number, number, number] }
  /** La carte qui compte maintenant (bordure or, ambre si alerte cardiaque). */
  hi: CockpitCard | null
  alert: boolean
  hero: HeroModel
  dial: DialModel
  ritual: {
    steps: RitualStepItem[]
    states: Partial<Record<RitualStepKey, RitualStepState>>
    doneAt: Partial<Record<RitualKey, string>>
    count: number
    total: number
    sessionEnd: number
    nowSec: number
    emptyText: string
    onToggle: (k: RitualKey, v: boolean) => void
  }
  body: { whoop: WhoopState; syncedAt: string | null; strainSub: string; restDay: boolean; heart: BodyHeart }
  day: {
    blocks: DayBlock[]
    nowMin: number
    nowSec: number
    isDone: (b: DayBlock) => boolean
    ritualStates: Partial<Record<RitualStepKey, RitualStepState>>
    trading: boolean
    market: { open: number; close: number; early: boolean; holiday: string | null }
    calendar: Calendar
    /** Rendez-vous Google du jour (avec ceux de la journée entière). */
    googleN: number
    onToggle: (b: DayBlock) => void
    onAction: (b: DayBlock) => void
    onPlanHere: (start: number) => void
  }
  tasks: {
    today: Task[]
    draft: string
    setDraft: (v: string) => void
    parsed: ParsedTask | null
    onAdd: () => void
    inputRef: RefObject<HTMLInputElement | null>
    onToggle: (t: Task) => void
  }
  diff: {
    diff: Record<PostChannel, DiffusionState>
    pubAt: Partial<Record<PostChannel, string>>
    onCycle: (k: PostChannel, next: DiffusionState) => void
    slot: number
    zeroedN: number
    nowMin: number
  }
  trade: TradingInput & { onNote: () => void; onOpenTrading: () => void }
  onOpen: (k: PanelKey) => void
  onClosing: () => void
  onFocus: () => void
}

// ─── Petites pièces ───────────────────────────────────────────────────

function Ic({ name, size = '1.1em', stroke, width, style }: { name: string; size?: string; stroke?: string; width?: number; style?: CSSProperties }) {
  return <Icon name={name} stroke={stroke} width={width} style={{ flex: '0 0 auto', width: size, height: size, ...style }} />
}

function Card({ id, delay, flex, className, hi, warn, children }: {
  id: string; delay: number; flex: string; className?: string; hi?: boolean; warn?: boolean; children: ReactNode
}) {
  return (
    <Reveal delay={delay} className={c.reveal} style={{ flex }}>
      <section aria-labelledby={id} className={`${c.card} ${className ?? ''} ${hi ? (warn ? c.hiWarn : c.hi) : ''}`}>
        {children}
      </section>
    </Reveal>
  )
}

function Box({ on, round, warn = false, top = false }: { on: boolean; round: boolean; warn?: boolean; top?: boolean }) {
  return (
    <span
      className={c.box}
      style={{
        borderRadius: round ? '50%' : '0.45em',
        border: `1.5px solid ${on ? 'var(--pv-gold)' : warn ? 'var(--color-warn)' : top ? 'rgba(var(--pv-gold-rgb), 0.65)' : 'var(--pv-dim)'}`,
        background: on ? 'var(--pv-gold)' : 'transparent',
      }}
    >
      {on && <Ic name="check" size="0.85em" stroke="var(--pv-ink)" width={3} />}
    </span>
  )
}

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`

// ─── Cockpit ──────────────────────────────────────────────────────────

export default function Cockpit(p: CockpitProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const fill = useFillViewport(rootRef)
  const warn = p.alert

  return (
    <div ref={rootRef} className={`${s.cockpit} ${c.root}`} style={fill} aria-hidden={p.hidden || undefined}>
      <Header {...p} />
      <div className={c.grid}>
        <div className={c.col}>
          <NowCard hero={p.hero} dial={p.dial} mounted={p.mounted} pulseOn={p.pulseOn} />
          <RitualStrip r={p.ritual} hi={p.hi === 'rit'} pulseOn={p.pulseOn} />
          <BodyBox b={p.body} hi={p.hi === 'corps'} warn={warn} mounted={p.mounted} pulseOn={p.pulseOn} onOpen={() => p.onOpen('corps')} />
        </div>
        <DayBox d={p.day} dateTxt={p.head.dateTxt} pulseOn={p.pulseOn} onOpen={() => p.onOpen('journee')} />
        <div className={c.col}>
          <TasksBox t={p.tasks} onOpen={() => p.onOpen('taches')} />
          <DiffBox d={p.diff} hi={p.hi === 'diff'} onOpen={() => p.onOpen('messages')} />
          <TradeBox t={p.trade} hi={p.hi === 'trade'} mounted={p.mounted} />
        </div>
      </div>
    </div>
  )
}

/** Toast unique du cockpit, en bas au centre (hors du conteneur masqué par un panneau). */
export function CockpitToast({ text }: { text: string | null }) {
  return (
    <div role="status" aria-live="polite">
      {text && (
        <p className={`${s.cockpit} ${c.toast}`}>
          <Ic name="check" size="1em" stroke="var(--pv-gold-light)" width={2.4} />{text}
        </p>
      )}
    </div>
  )
}

// ─── En-tête ──────────────────────────────────────────────────────────

function Header(p: CockpitProps) {
  const { head, dial, score } = p
  const ts = tierStyle(score.tier.key)
  const Cq = 2 * Math.PI * 64
  const seg = Cq / 4 - 7
  return (
    <Reveal delay={0} className={c.reveal} style={{ flex: '0 0 auto' }}>
      <header className={c.header}>
        <div className={c.headText}>
          <span className={c.headDate}>PRODUCTIVITÉ · {head.dateTxt.toUpperCase()}</span>
          <div className={c.headLine}>
            <h1 className={c.greet}>{head.greet}</h1>
            <span className={c.summary} title={head.summary}>{head.summary}</span>
          </div>
        </div>
        <div className={c.clocks}>
          {head.clocks.map(k => (
            <div key={k.city} className={c.clock}>
              <span className={c.clockCity}>{k.city}</span>
              <span className={c.clockTime} style={{ color: k.main ? 'var(--pv-text)' : 'var(--pv-soft)' }}>{k.time}</span>
            </div>
          ))}
          <span className={c.market}>
            <span aria-hidden="true" className={c.dotPulse} style={{ background: dial.dot, boxShadow: `0 0 0 ${p.pulseOn ? '0.45em' : '0.12em'} ${dial.halo}` }} />
            {dial.badge}
          </span>
        </div>
        <button
          type="button" className={c.scoreBtn} onClick={() => p.onOpen('score')}
          aria-label={`Score du jour : ${score.score} sur 100, ${score.tier.label}. Ouvrir le détail`}
          style={{ border: `1px solid ${ts.bd}`, background: ts.bg }}
        >
          <svg aria-hidden="true" viewBox="0 0 160 160" style={{ flex: '0 0 auto', width: '2.4em', height: '2.4em' }}>
            {score.pillars.map((v, i) => {
              const f = p.mounted ? seg * v : 0
              const rot = `rotate(${-90 + i * 90 + 3.1} 80 80)`
              return (
                <g key={i}>
                  <circle cx="80" cy="80" r="64" fill="none" stroke="#26262b" strokeWidth="18" strokeDasharray={`${seg.toFixed(2)} ${(Cq - seg).toFixed(2)}`} transform={rot} />
                  <circle className={s.ringArc} cx="80" cy="80" r="64" fill="none" stroke={QC[i]} strokeWidth="18" strokeDasharray={`${f.toFixed(2)} ${(Cq - f).toFixed(2)}`} transform={rot} style={{ transitionDelay: `${0.2 + i * 0.15}s` }} />
                </g>
              )
            })}
          </svg>
          <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.1em', lineHeight: 1.05 }}>
            <span style={{ fontSize: '1.32em', fontWeight: 600, letterSpacing: '-0.03em', color: ts.num, fontVariantNumeric: 'tabular-nums' }}>
              {score.score}<span className={c.mono} style={{ marginLeft: '0.15em', fontSize: '0.5em', fontWeight: 400, letterSpacing: 0, color: 'var(--pv-muted)' }}>/100</span>
            </span>
            <span style={{ fontSize: '0.72em', fontWeight: 600, color: ts.c, whiteSpace: 'nowrap' }}>{score.tier.label}</span>
          </span>
        </button>
        <button type="button" className={`${c.headBtn} ${head.cloHot ? c.headBtnHot : ''}`} onClick={p.onClosing}>
          <Ic name="moon" stroke="var(--pv-gold)" />{head.closed ? 'Clôturée' : 'Clôturer'}
        </button>
        <button type="button" className={c.focusBtn} onClick={p.onFocus} aria-keyshortcuts="F">
          <Ic name="target" stroke="var(--pv-ink)" width={2} />Mode focus<kbd className={c.kbd}>F</kbd>
        </button>
      </header>
    </Reveal>
  )
}

// ─── Maintenant ───────────────────────────────────────────────────────

const RING = 8.6
const kq = RING / 240

function NowCard({ hero, dial, mounted, pulseOn }: { hero: HeroModel; dial: DialModel; mounted: boolean; pulseOn: boolean }) {
  const kickC = hero.alert ? 'var(--pv-warn-light)' : 'var(--pv-gold)'
  const kickHalo = hero.alert ? 'rgba(var(--color-warn-rgb), 0.25)' : 'rgba(var(--pv-gold-rgb), 0.2)'
  const pulse = pulseOn ? '0.45em' : '0.12em'
  const pr = mounted ? dial.p : 0
  const Cr = 2 * Math.PI * 88
  const ang = ((-90 + dial.p * 360) * Math.PI) / 180
  const lit = Math.round(pr * 60)
  const next = hero.next.slice(0, 2)

  return (
    <Card id="pv-ck-now" delay={60} flex="0 0 auto" className={`${c.now} ${hero.alert ? c.nowAlert : ''}`}>
      <svg aria-hidden="true" width="100%" height="100%" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        <defs>
          <pattern id="pvGridCk" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#17171b" strokeWidth="1" /></pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#pvGridCk)" />
      </svg>
      <span aria-hidden="true" className={c.nowGlow} />

      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '1em' }}>
        <div style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.5em' }}>
          <span className={c.nowKick} style={{ color: kickC }}>
            <span aria-hidden="true" className={c.dotPulse} style={{ width: '0.75em', height: '0.75em', background: kickC, boxShadow: `0 0 0 ${pulse} ${kickHalo}` }} />
            {hero.kick}
          </span>
          <h2 id="pv-ck-now" className={`${c.nowTitle} ${c.clamp2}`} title={hero.title}>{hero.title}</h2>
          <p style={{ margin: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '0.2em 0.6em' }}>
            <span className={c.mono} style={{ fontSize: '0.66em', letterSpacing: '0.14em', color: 'var(--pv-muted)' }}>{hero.cdLabel}</span>
            <span className={c.nowCd}>{hero.cd}</span>
          </p>
          <p className={`${c.nowDesc} ${c.clamp2}`} title={hero.desc}>{hero.desc}</p>
        </div>

        <div role="img" aria-label={dial.aria} className={c.dial}>
          {Array.from({ length: 60 }, (_, i) => {
            const major = i % 5 === 0
            return (
              <span
                key={i} aria-hidden="true" className={c.tick}
                style={{
                  width: major ? 2 : 1.2,
                  height: `${((major ? 13 : 8) * kq).toFixed(3)}em`,
                  background: i < lit ? (major ? 'var(--pv-gold-light)' : 'var(--pv-gold)') : major ? 'var(--pv-dim)' : 'var(--pv-line-2)',
                  transform: `translate(-50%, -50%) rotate(${i * 6}deg) translateY(-${((major ? 105.5 : 107) * kq).toFixed(3)}em)`,
                  transitionDelay: `${(i * 0.018).toFixed(3)}s`,
                }}
              />
            )
          })}
          <svg aria-hidden="true" width="100%" height="100%" viewBox="0 0 240 240" style={{ position: 'absolute', inset: 0 }}>
            <circle cx="120" cy="120" r="88" fill="none" stroke="#1c1c21" strokeWidth="3" />
            <circle className={s.dialArc} cx="120" cy="120" r="88" fill="none" stroke="var(--pv-gold)" strokeWidth="3" strokeLinecap="round"
              strokeDasharray={`${(Cr * pr).toFixed(1)} ${Cr.toFixed(1)}`} transform="rotate(-90 120 120)" />
            <circle cx="120" cy="120" r="74" fill="var(--pv-inset)" stroke="var(--pv-line)" strokeWidth="1" />
          </svg>
          <span
            aria-hidden="true"
            style={{
              position: 'absolute', width: '0.6em', height: '0.6em', margin: '-0.3em 0 0 -0.3em', borderRadius: '50%', background: 'var(--pv-gold-light)',
              left: `${(kq * (120 + 88 * Math.cos(ang))).toFixed(3)}em`,
              top: `${(kq * (120 + 88 * Math.sin(ang))).toFixed(3)}em`,
              opacity: mounted && dial.p > 0 ? 1 : 0,
              boxShadow: `0 0 0 ${pulse} rgba(226, 200, 154, 0.22), 0 0 0.9em rgba(226, 200, 154, 0.8)`,
              transition: 'opacity 0.4s ease 1.3s, box-shadow 1s ease',
            }}
          />
          <div className={c.dialCenter}>
            <span className={c.mono} style={{ maxWidth: '9em', fontSize: '0.52em', lineHeight: 1.25, letterSpacing: '0.12em', color: 'var(--pv-muted)' }}>{dial.kicker}</span>
            <span className={c.mono} style={{ fontSize: '1.22em', fontWeight: 500, letterSpacing: '-0.02em' }}>{dial.cd}</span>
            <span style={{ maxWidth: '8.4em', fontSize: '0.62em', lineHeight: 1.25, color: 'var(--pv-soft)' }}>{dial.sub}</span>
          </div>
        </div>
      </div>

      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '0.6em', minWidth: 0 }}>
        <button type="button" className={c.primary} onClick={hero.primary.run}>
          <Ic name={hero.primary.icon} stroke="var(--pv-ink)" width={2} />{hero.primary.label}
        </button>
        {hero.secondary && (
          <button type="button" className={c.secondary} onClick={hero.secondary.run} title={hero.secondary.label}>{hero.secondary.label}</button>
        )}
      </div>

      {next.length > 0 && (
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '0.45em', minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap' }}>
          <span className={c.mono} style={{ flex: '0 0 auto', marginRight: '0.15em', fontSize: '0.62em', letterSpacing: '0.14em', color: 'var(--pv-muted)' }}>ENSUITE</span>
          {next.map(n => (
            <span key={`${n.time}-${n.title}`} className={c.nextChip} title={`${n.time} · ${n.title}`}>
              <span aria-hidden="true" style={{ flex: '0 0 auto', width: '0.45em', height: '0.45em', borderRadius: '50%', background: catColor(n.cat) }} />
              <span className={c.mono} style={{ flex: '0 0 auto', color: 'var(--pv-muted)' }}>{n.time}</span>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{n.title}</span>
            </span>
          ))}
        </div>
      )}
    </Card>
  )
}

// ─── Rituel ───────────────────────────────────────────────────────────

function RitualStrip({ r, hi, pulseOn }: { r: CockpitProps['ritual']; hi: boolean; pulseOn: boolean }) {
  return (
    <Card id="pv-ck-rit" delay={120} flex="0 0 auto" hi={hi}>
      <div className={c.cardHead}>
        <h2 id="pv-ck-rit" className={c.kick} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.7em' }}>
          RITUEL AVANT SESSION<span style={{ color: 'var(--pv-gold-light)' }}>{r.count}/{r.total}</span>
        </h2>
        {r.steps.length > 0 && <span style={{ fontSize: '0.72em', color: 'var(--pv-muted)', whiteSpace: 'nowrap' }}>clique un rond pour cocher</span>}
      </div>
      {r.steps.length === 0 ? (
        <p style={{ margin: 0, fontSize: '0.8em', lineHeight: 1.45, color: 'var(--pv-soft)' }}>{r.emptyText}</p>
      ) : (
        <ol className={c.steps} style={{ gridTemplateColumns: `repeat(${Math.max(r.steps.length, 1)}, minmax(0, 1fr))` }}>
          {r.steps.map((x, i) => {
            const st = r.states[x.k] ?? 'pending'
            const done = st === 'done'
            const cur = st === 'current'
            const skipped = st === 'skipped'
            const missed = st === 'missed'
            const startsIn = x.s * 60 - r.nowSec
            const at = x.k !== 'session' ? r.doneAt[x.k as RitualKey] : undefined
            const meta = done
              ? x.k === 'session' ? `Finie ${hm(r.sessionEnd)}` : at ? `Fait ${at.split(' · ')[0]}` : 'Fait'
              : skipped ? 'Passée'
                : missed ? 'Pas fait'
                  : cur ? (startsIn > 0 ? `Dans ${human(startsIn)}` : 'En cours') : hm(x.s)
            const metaTitle = done && at ? `Fait à ${at}` : undefined
            const mc = missed ? 'var(--pv-warn-light)' : cur ? 'var(--pv-gold-light)' : done ? 'var(--pv-soft)' : 'var(--pv-muted)'
            const nodeStyle: CSSProperties = {
              border: `1.5px solid ${done || cur ? 'var(--pv-gold)' : missed ? 'rgba(var(--color-warn-rgb), 0.7)' : 'var(--pv-line-3)'}`,
              background: done ? 'var(--pv-gold)' : cur ? 'rgba(var(--pv-gold-rgb), 0.12)' : 'var(--pv-card)',
              color: done ? 'var(--pv-ink)' : cur ? 'var(--pv-gold-light)' : missed ? 'var(--pv-warn-light)' : 'var(--pv-muted)',
              boxShadow: cur ? `0 0 0 ${pulseOn ? '0.45em' : '0.2em'} rgba(var(--pv-gold-rgb), 0.14)` : 'none',
            }
            return (
              <li key={x.k} className={c.step}>
                {i < r.steps.length - 1 && (
                  <span aria-hidden="true" className={c.stepLine} style={{ background: done ? 'rgba(var(--pv-gold-rgb), 0.7)' : 'var(--pv-line-2)' }} />
                )}
                {x.k === 'session' ? (
                  <span className={c.node} style={nodeStyle}><Ic name={x.icon} size="1.25em" /></span>
                ) : (
                  <button
                    type="button" className={c.node} style={{ ...nodeStyle, cursor: 'pointer' }} aria-pressed={done}
                    aria-label={`${done ? 'Marquer comme non fait : ' : 'Marquer comme fait : '}${x.title}`}
                    onClick={() => r.onToggle(x.k as RitualKey, !done)}
                  >
                    <Ic name={x.icon} size="1.25em" />
                  </button>
                )}
                <span className={c.stepName}>{x.short}</span>
                <span className={c.stepMeta} style={{ color: mc }} title={metaTitle}>{meta}</span>
              </li>
            )
          })}
        </ol>
      )}
    </Card>
  )
}

// ─── Corps · WHOOP ────────────────────────────────────────────────────

function BodyBox({ b, hi, warn, mounted, pulseOn, onOpen }: {
  b: CockpitProps['body']; hi: boolean; warn: boolean; mounted: boolean; pulseOn: boolean; onOpen: () => void
}) {
  const w = b.whoop.status === 'ok' ? b.whoop : null
  const rec = w?.recovery ?? null
  const z = rec?.state === 'scored' && rec.zone ? ZONE[rec.zone] : null
  const C = 2 * Math.PI * 52
  const h = b.heart
  const look = heartLook(h.status, h.alertRaw)
  const hrC = h.alertRaw ? 'var(--pv-warn-light)' : 'var(--pv-gold-light)'
  const yOf = (v: number) => 120 - Math.max(40, Math.min(120, v))
  const series = h.series.length > 1 ? h.series : [h.hr, h.hr]
  const pts = series.map((v, i) => `${((i * 300) / (series.length - 1)).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ')

  return (
    <Card id="pv-ck-body" delay={180} flex="1 1 auto" hi={hi} warn={warn}>
      <div className={c.cardHead}>
        <h2 id="pv-ck-body" className={c.kick} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6em', minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap' }}>
          CORPS<span style={{ padding: '0.1em 0.55em', borderRadius: '0.4em', border: '1px solid var(--pv-dim)', color: 'var(--pv-text-2)', letterSpacing: '0.12em' }}>WHOOP</span>
          {w && b.syncedAt && <span style={{ letterSpacing: '0.04em' }}>synchro {b.syncedAt}</span>}
        </h2>
        <button type="button" className={c.ghostBtn} onClick={onOpen}>Détails<Ic name="arrow" size="1em" /></button>
      </div>

      {w ? (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1em', minWidth: 0 }}>
            {z && rec?.score != null ? (
              <div role="img" aria-label={`Recovery WHOOP : ${rec.score} %, ${z.label.toLowerCase()}`} style={{ position: 'relative', flex: '0 0 auto', width: '5.7em', height: '5.7em' }}>
                <svg aria-hidden="true" width="100%" height="100%" viewBox="0 0 124 124">
                  <circle cx="62" cy="62" r="52" fill="none" stroke="var(--pv-line)" strokeWidth="10" />
                  <circle className={s.ringArc} cx="62" cy="62" r="52" fill="none" stroke={z.c} strokeWidth="10" strokeLinecap="round"
                    strokeDasharray={`${(mounted ? (C * rec.score) / 100 : 0).toFixed(1)} ${C.toFixed(1)}`} transform="rotate(-90 62 62)"
                    style={{ transitionDuration: '1.3s', transitionDelay: '0.3s' }} />
                </svg>
                <div aria-hidden="true" style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ fontSize: '1.45em', fontWeight: 600, lineHeight: 1, letterSpacing: '-0.03em', color: z.t }}>{rec.score}<span style={{ fontSize: '0.5em' }}>%</span></span>
                  <span className={c.mono} style={{ marginTop: '0.25em', fontSize: '0.52em', letterSpacing: '0.12em', color: 'var(--pv-muted)' }}>RÉCUP</span>
                </div>
              </div>
            ) : null}
            <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.35em' }}>
              {z && (
                <span style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: '0.45em', height: '1.85em', padding: '0 0.7em', borderRadius: 999, background: z.soft, color: z.t, fontSize: '0.74em', fontWeight: 600, whiteSpace: 'nowrap' }}>
                  <span aria-hidden="true" style={{ width: '0.5em', height: '0.5em', borderRadius: '50%', background: z.c }} />{z.label}
                </span>
              )}
              <p className={c.ell} style={{ margin: 0, fontSize: '1em', fontWeight: 600, letterSpacing: '-0.015em' }}>{bodyTitle(b.whoop, b.restDay)}</p>
              <p className={c.clamp2} style={{ margin: 0, fontSize: '0.8em', lineHeight: 1.45, color: '#c4c4cc' }}>
                {z ? z.advice : rec?.state === 'pending' ? 'Elle s’affiche dès que WHOOP a fini d’analyser ta nuit.' : 'WHOOP n’a pas assez de données sur ta nuit.'}
              </p>
            </div>
          </div>
          <div className={c.metrics}>
            {whoopMetrics(w, b.strainSub).map(m => (
              <div key={m.k} className={c.metric} title={`${m.k} : ${m.v}${m.u ? ` ${m.u}` : ''} · ${m.sub}`}>
                <span className={c.metricKey}><Ic name={m.icon} size="1.3em" stroke="var(--color-cat-corps)" />{m.k}</span>
                <span className={c.metricVal}>{m.v}{m.u && <span style={{ marginLeft: '0.25em', fontSize: '0.58em', color: 'var(--pv-muted)' }}>{m.u}</span>}</span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className={c.tile} style={{ flexDirection: 'row', alignItems: 'center', gap: '0.9em', padding: '0.8em 0.9em' }}>
          {b.whoop.status === 'loading' ? (
            <p aria-busy="true" style={{ margin: 0, fontSize: '0.8em', color: 'var(--pv-muted)' }}>Lecture WHOOP…</p>
          ) : b.whoop.status === 'unavailable' ? (
            <p role="status" style={{ margin: 0, fontSize: '0.8em', color: 'var(--pv-text-2)' }}>WHOOP indisponible pour l’instant.</p>
          ) : (
            <>
              {/* Navigation complète : la route vérifie l'admin puis part chez WHOOP. */}
              <a href="/api/admin/whoop/connect" className={c.softBtn}><Ic name="pulse" size="1.15em" />Connecter WHOOP</a>
              <p style={{ margin: 0, minWidth: 0, fontSize: '0.72em', lineHeight: 1.45, color: 'var(--pv-muted)' }}>Recovery, sommeil et effort du jour s’affichent ici.</p>
            </>
          )}
        </div>
      )}

      <div className={`${c.heart} ${h.alertRaw ? c.heartAlert : ''}`}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6em' }}>
          <span className={c.mono} style={{ fontSize: '0.58em', letterSpacing: '0.14em', color: 'var(--pv-muted)' }}>CŒUR EN DIRECT</span>
          <span role="status" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45em', fontSize: '0.74em', color: look.c, whiteSpace: 'nowrap' }}>
            <span aria-hidden="true" className={c.dotPulse} style={{ width: '0.5em', height: '0.5em', background: look.c, boxShadow: `0 0 0 ${look.on ? (pulseOn ? '0.4em' : '0.12em') : '0em'} ${look.halo}` }} />{look.t}
          </span>
        </div>
        {look.on ? (
          <div style={{ flex: '1 1 auto', minHeight: 0, display: 'flex', alignItems: 'stretch', gap: '0.9em' }}>
            <div style={{ flex: '0 0 auto', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '0.2em' }}>
              <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: '0.35em' }}>
                <span className={c.mono} style={{ fontSize: '2em', fontWeight: 500, lineHeight: 1, letterSpacing: '-0.03em', color: hrC, transition: 'color 0.4s ease' }}>{h.hr}</span>
                <span style={{ fontSize: '0.74em', color: 'var(--pv-muted)' }}>bpm</span>
              </span>
              <span style={{ fontSize: '0.7em', color: 'var(--pv-soft)', whiteSpace: 'nowrap' }}>
                repos {h.rest}{h.restFromWhoop ? ' (WHOOP)' : ''} · {h.hr >= h.rest ? '+' : '−'}{Math.abs(h.hr - h.rest)}
              </span>
              <button type="button" className={c.chipBtn} onClick={h.onCycleThreshold} aria-label={`Changer le seuil d’alerte, actuellement ${h.delta} bpm au-dessus du repos`}>
                <Ic name="bell" size="1.05em" stroke="var(--pv-warn-light)" />Alerte +{h.delta} bpm
              </button>
            </div>
            <div style={{ position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: '2.6em' }}>
              <svg aria-hidden="true" width="100%" height="100%" viewBox="0 0 300 80" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0 }}>
                <polygon points={`${pts} 300,80 0,80`} fill={h.alertRaw ? 'rgba(var(--color-warn-rgb), 0.12)' : 'rgba(var(--pv-gold-rgb), 0.08)'} />
                <line x1="0" y1={yOf(h.threshold)} x2="300" y2={yOf(h.threshold)} stroke="rgba(var(--color-warn-rgb), 0.6)" strokeWidth="1" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
                <polyline points={pts} fill="none" stroke={hrC} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              </svg>
              <span aria-hidden="true" style={{ position: 'absolute', right: 0, top: `${((yOf(h.hr) / 80) * 100).toFixed(1)}%`, width: '0.6em', height: '0.6em', margin: '-0.3em -0.3em 0 0', borderRadius: '50%', background: hrC, boxShadow: `0 0 0.8em ${hrC}` }} />
              <span aria-hidden="true" className={c.mono} style={{ position: 'absolute', left: 0, top: `${((yOf(h.threshold) / 80) * 100).toFixed(1)}%`, transform: 'translateY(0.25em)', fontSize: '0.55em', letterSpacing: '0.08em', color: 'var(--pv-warn-light)' }}>SEUIL {h.threshold}</span>
            </div>
          </div>
        ) : h.status === 'unsupported' ? (
          <p style={{ margin: 0, fontSize: '0.74em', lineHeight: 1.45, color: '#c4c4cc' }}>{HEART_UNSUPPORTED}.</p>
        ) : (
          <div style={{ flex: '1 1 auto', minHeight: 0, display: 'flex', alignItems: 'center', gap: '0.9em' }}>
            <button
              type="button" className={c.softBtn} disabled={look.busy}
              onClick={h.status === 'lost' ? h.onReconnect : h.onConnect}
            >
              <Ic name="radio" size="1.15em" />{look.busy ? 'Recherche…' : h.status === 'lost' ? 'Reconnecter' : 'Cœur en direct'}
            </button>
            <p className={c.clamp2} style={{ margin: 0, minWidth: 0, fontSize: '0.72em', lineHeight: 1.45, color: 'var(--pv-muted)', WebkitLineClamp: 3 }} title={h.idleText}>
              {h.status === 'lost' ? 'Le bracelet ne répond plus : vérifie la diffusion du rythme dans l’app WHOOP.'
                : h.status === 'error' ? 'Bracelet introuvable ou connexion refusée. Réessaie, bracelet à proximité.'
                  : h.idleText}
            </p>
          </div>
        )}
      </div>
    </Card>
  )
}

// ─── Ma journée ───────────────────────────────────────────────────────

type Row = TimelineRow<DayBlock> & { kind: FitKind }
const sameSizes = (a: FitSizes, b: FitSizes) =>
  Math.abs(a.avail - b.avail) < 0.5 && Math.abs(a.rowGap - b.rowGap) < 0.5 && Math.abs(a.top - b.top) < 0.5 && Math.abs(a.more - b.more) < 0.5
  && (['block', 'gap', 'now'] as const).every(k => Math.abs(a.h[k] - b.h[k]) < 0.5)

function DayBox({ d, dateTxt, pulseOn, onOpen }: { d: CockpitProps['day']; dateTxt: string; pulseOn: boolean; onOpen: () => void }) {
  const listRef = useRef<HTMLDivElement>(null)
  const rulerRef = useRef<HTMLDivElement>(null)
  const [sz, setSz] = useState<FitSizes | null>(null)

  // Hauteur disponible et hauteur de chaque sorte de ligne (règle cachée) : on coupe après le dernier bloc entier.
  useLayoutEffect(() => {
    const list = listRef.current
    const ruler = rulerRef.current
    if (!list || !ruler) return
    const measure = () => {
      const h = (k: string) => ruler.querySelector<HTMLElement>(`[data-k="${k}"]`)?.getBoundingClientRect().height ?? 0
      const next: FitSizes = {
        avail: list.clientHeight,
        rowGap: parseFloat(getComputedStyle(list).rowGap) || 0,
        h: { block: h('block'), gap: h('gap'), now: h('now') },
        top: h('top'),
        more: h('more'),
      }
      setSz(o => (o && sameSizes(o, next) ? o : next))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(list)
    ro.observe(ruler)
    return () => ro.disconnect()
  }, [])

  const now = d.nowMin
  const past = d.blocks.filter(b => b.e <= now)
  const upcoming = d.blocks.filter(b => b.e > now)
  const rowsFor = (k: number): Row[] =>
    timelineRows([...past.slice(past.length - k), ...upcoming].sort((a, b) => a.s - b.s), now, k > 0)
      .filter(r => r.type !== 'spacer' && !(r.type === 'gap' && r.start + r.minutes <= now))
      .map(r => ({ ...r, kind: r.type as FitKind }))
  const fit = sz
    ? fitTimeline(rowsFor, past.length, upcoming.length, sz)
    : { rows: rowsFor(0), pastShown: 0, pastHidden: past.length, moreHidden: 0 }
  const hiddenPast = past.slice(0, past.length - fit.pastShown)
  const hiddenChk = hiddenPast.filter(blockCheckable)

  const blockRow = (b: DayBlock, ruler = false) => {
    const done = d.isDone(b)
    const missed = blockMissed(b, now, done, b.ritual ? d.ritualStates[b.ritual] : undefined)
    const { isPast, cur, fill, tag, tagC, tagBg } = blockLook(b, now, done, missed)
    const act = blockAction(b, now)
    return (
      <div
        key={b.id} data-k={ruler ? 'block' : undefined} className={c.block}
        style={{
          background: `linear-gradient(90deg, ${catTint(b.cat, cur ? 0.34 : 0.14)} ${fill}%, ${catTint(b.cat, isPast ? 0.06 : 0.1)} ${fill}%)`,
          border: `1px solid ${cur ? 'rgba(226, 200, 154, 0.8)' : catTint(b.cat, isPast ? 0.16 : 0.32)}`,
          boxShadow: cur ? '0 0 0 0.25em rgba(var(--pv-gold-rgb), 0.1), 0 0.6em 1.9em -0.6em rgba(var(--pv-gold-rgb), 0.5)' : 'none',
          opacity: isPast && !missed ? 0.55 : 1,
        }}
      >
        <span className={c.mono} style={{ fontSize: '0.8em', color: cur ? 'var(--pv-gold-light)' : 'var(--pv-muted)' }}>{hm(b.s)}</span>
        <span aria-hidden="true" className={c.blockIcon} style={{ color: catColor(b.cat) }}><Ic name={b.icon || CAT[b.cat].icon} /></span>
        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.05em', padding: '0.35em 0' }}>
          <p className={c.blockTitle} title={b.title}>{b.title}</p>
          <p className={c.blockMeta}>{hm(b.s)} – {hm(b.e)} · {durTxt(b.e - b.s)}{b.note ? ` · ${b.note}` : ''}</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.3em' }}>
          {tag && <span className={c.tag} style={{ background: tagBg, color: tagC }}>{tag}</span>}
          {act && (
            <button type="button" className={c.actBtn} onClick={() => d.onAction(b)} aria-label={`${act.label} : ${b.title}`} title={act.label}>
              <Ic name={act.icon} size="1.05em" />
            </button>
          )}
          {blockCheckable(b) && (
            <button
              type="button" className={c.checkBtn} onClick={() => d.onToggle(b)} aria-pressed={done}
              aria-label={`${done ? 'Marquer comme non fait : ' : 'Marquer comme fait : '}${b.title}`}
            >
              <Box on={done} round warn={missed} />
            </button>
          )}
        </div>
      </div>
    )
  }
  const gapRow = (start: number, minutes: number, canPlan: boolean, key: string, ruler = false) => (
    <div key={key} data-k={ruler ? 'gap' : undefined} className={c.gap}>
      <span aria-hidden="true" style={{ flex: '0 0 1.2em', height: 0, borderTop: '1px dashed #2f2f36' }} />
      <span style={{ fontSize: '0.74em', color: 'var(--pv-muted)', whiteSpace: 'nowrap' }}>Temps libre · {durTxt(minutes)}</span>
      {canPlan && (
        <button type="button" className={c.planBtn} onClick={() => d.onPlanHere(start)} aria-label={`Planifier une tâche à ${hm(start)}`}>
          <Ic name="plus" size="1em" width={2} />Planifier ici
        </button>
      )}
    </div>
  )
  const nowRow = (next: DayBlock, key: string, ruler = false) => {
    const txt = `Maintenant · ${next.title.toLowerCase()} dans ${human(next.s * 60 - d.nowSec)}`
    return (
      <div key={key} data-k={ruler ? 'now' : undefined} className={c.nowRow}>
        <span className={c.mono} style={{ flex: '0 0 auto', width: '3.85em', fontSize: '0.8em', color: 'var(--pv-gold-light)' }}>{hm(now)}</span>
        <span aria-hidden="true" style={{ flex: '0 0 1.6em', height: 2, borderRadius: 1, background: 'var(--pv-gold-light)', boxShadow: pulseOn ? '0 0 0.6em rgba(226, 200, 154, 0.6)' : 'none', transition: 'box-shadow 1s ease' }} />
        <span className={c.ell} style={{ fontSize: '0.8em', color: 'var(--pv-gold-light)' }} title={txt}>{txt}</span>
      </div>
    )
  }
  const pastBtn = (n: number, ruler = false) => (
    <button
      type="button" data-k={ruler ? 'top' : undefined} className={c.pastBtn} onClick={ruler ? undefined : onOpen}
      aria-label={ruler ? undefined : `${fit.pastShown ? 'Encore ' : ''}${plural(n, 'bloc passé', 'blocs passés')} : voir toute la journée`}
    >
      <Ic name="check" size="1.1em" stroke="var(--pv-gold)" width={2.2} />
      <span style={{ flex: '1 1 auto', minWidth: 0 }} className={c.ell}>
        {fit.pastShown ? 'Encore ' : ''}{plural(n, 'bloc passé', 'blocs passés')}
        {hiddenChk.length ? ` · ${hiddenChk.filter(d.isDone).length}/${hiddenChk.length} faits` : ''}
      </span>
      <span style={{ color: 'var(--pv-gold)' }}>Voir</span>
    </button>
  )
  const moreBtn = (n: number, ruler = false) => (
    <button type="button" data-k={ruler ? 'more' : undefined} className={c.dashBtn} onClick={ruler ? undefined : onOpen}>
      Voir la suite de la journée · {plural(n, 'bloc', 'blocs')}
    </button>
  )

  const calTxt = d.calendar.status === 'not-configured' ? 'Agenda non connecté'
    : d.calendar.status === 'unavailable' ? 'Agenda indisponible'
      : d.calendar.status === 'loading' ? 'Google Agenda…'
        : `${d.googleN || 'Aucun'} rendez-vous Google`
  const sample: DayBlock = { id: 'ruler', cat: 'trading', icon: 'session', title: 'Mesure', note: 'mesure', s: 0, e: 1, ritual: 'med' }

  return (
    <Card id="pv-ck-day" delay={140} flex="1 1 auto" className={c.day}>
      <div className={c.cardHead} style={{ alignItems: 'flex-end', gap: '0.8em' }}>
        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.15em' }}>
          <span className={c.kick}>MA JOURNÉE</span>
          <h2 id="pv-ck-day" className={c.h2}>{dateTxt}</h2>
        </div>
        <div style={{ flex: '0 1 auto', minWidth: 0, display: 'flex', alignItems: 'center', gap: '0.5em' }}>
          <span className={`${c.ell}`} role="status" title={d.calendar.names.length ? d.calendar.names.join(' · ') : undefined}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45em', height: '2.3em', padding: '0 0.75em', borderRadius: 999, background: 'var(--pv-inset)', border: '1px solid var(--pv-line)', fontSize: '0.74em', color: 'var(--pv-soft)' }}>
            <Ic name="calendar" stroke={d.calendar.status === 'ok' ? 'var(--color-cat-business)' : 'var(--pv-muted)'} />
            <span className={c.ell}>{calTxt}</span>
          </span>
          <button type="button" className={c.ghostBtn} onClick={onOpen}>Toute la journée<Ic name="arrow" size="1em" /></button>
        </div>
      </div>

      <div style={{ flex: '0 0 auto', display: 'flex', flexDirection: 'column', gap: '0.3em' }}>
        <div className={c.mono} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6em', fontSize: '0.6em', letterSpacing: '0.12em', color: 'var(--pv-muted)', whiteSpace: 'nowrap' }}>
          <span>07:00 → 20:00</span>
          <span className={c.ell} style={{ color: '#b8976a' }}>
            {d.trading ? `MARCHÉ US ${hm(d.market.open)} – ${hm(d.market.close)}${d.market.early ? ' · CLÔTURE ANTICIPÉE' : ''}` : d.market.holiday ? `MARCHÉ US FERMÉ · ${d.market.holiday.toUpperCase()}` : 'MARCHÉ US FERMÉ'}
          </span>
        </div>
        <div className={c.map}>
          {d.trading && (
            <span aria-hidden="true" style={{ position: 'absolute', top: 0, bottom: 0, left: `${mapPercent(d.market.open).toFixed(2)}%`, width: `${(mapPercent(d.market.close) - mapPercent(d.market.open)).toFixed(2)}%`, boxSizing: 'border-box', background: 'rgba(var(--pv-gold-rgb), 0.07)', borderLeft: '1px dashed rgba(var(--pv-gold-rgb), 0.35)', borderRight: '1px dashed rgba(var(--pv-gold-rgb), 0.35)' }} />
          )}
          {d.blocks.map(b => (
            <span key={b.id} aria-hidden="true" style={{ position: 'absolute', top: '0.5em', bottom: '0.5em', left: `${mapPercent(b.s).toFixed(2)}%`, width: `${Math.max(0.8, mapPercent(b.e) - mapPercent(b.s)).toFixed(2)}%`, borderRadius: '0.25em', background: catTint(b.cat, b.e <= now ? 0.5 : 0.85) }} />
          ))}
          <span aria-hidden="true" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: `${mapPercent(now).toFixed(2)}%`, background: 'rgba(9, 9, 11, 0.55)', borderRight: '2px solid var(--pv-gold-light)' }} />
        </div>
        <div aria-hidden="true" style={{ position: 'relative', height: '0.95em' }}>
          {[8, 10, 12, 14, 16, 18].map(h => (
            <span key={h} className={c.mono} style={{ position: 'absolute', left: `${mapPercent(h * 60).toFixed(2)}%`, transform: 'translateX(-50%)', fontSize: '0.6em', color: 'var(--pv-muted)' }}>{String(h).padStart(2, '0')}h</span>
          ))}
        </div>
      </div>

      <div ref={listRef} className={c.list}>
        <div ref={rulerRef} className={c.ruler} aria-hidden="true" inert>
          {blockRow(sample, true)}
          {gapRow(0, 60, true, 'rg', true)}
          {nowRow(sample, 'rn', true)}
          {pastBtn(2, true)}
          {moreBtn(2, true)}
        </div>
        {fit.pastHidden > 0 && pastBtn(fit.pastHidden)}
        {fit.rows.map((r, i) => {
          if (r.type === 'block') return blockRow(r.block)
          if (r.type === 'gap') return gapRow(r.start, r.minutes, r.canPlan, `gap-${i}`)
          if (r.type === 'now') return nowRow(r.next, `now-${i}`)
          return null
        })}
        {fit.moreHidden > 0 && moreBtn(fit.moreHidden)}
        {d.blocks.length === 0 && <p style={{ margin: 0, padding: '0.6em 0', fontSize: '0.8em', color: 'var(--pv-muted)' }}>Rien de prévu aujourd’hui.</p>}
      </div>
    </Card>
  )
}

// ─── Tâches ───────────────────────────────────────────────────────────

function TasksBox({ t, onOpen }: { t: CockpitProps['tasks']; onOpen: () => void }) {
  const listRef = useRef<HTMLDivElement>(null)
  const [cut, setCut] = useState<number | null>(null)
  const { top, rest, restOpen } = cockpitTaskPick(t.today)
  const doneN = t.today.filter(x => x.done).length
  const canAdd = !!(t.parsed && t.parsed.title)
  const chips = qaChips(t.parsed)

  type Item = { kind: 'head'; key: string; label: string; icon: string; color: string; mt: string } | { kind: 'task'; key: string; task: Task }
  const items: Item[] = [
    ...(top.length ? [{ kind: 'head' as const, key: 'h-top', label: 'TOP 3 · COMPTE DOUBLE', icon: 'star', color: 'var(--pv-gold-light)', mt: '0em' }] : []),
    ...top.map(x => ({ kind: 'task' as const, key: x.id, task: x })),
    ...(rest.length ? [{
      kind: 'head' as const, key: 'h-rest', icon: 'dot', color: 'var(--pv-muted)', mt: top.length ? '0.75em' : '0em',
      label: `${top.length ? 'LE RESTE' : 'AUJOURD’HUI'} · ${restOpen} ${restOpen > 1 ? 'OUVERTES' : 'OUVERTE'}`,
    }] : []),
    ...rest.map(x => ({ kind: 'task' as const, key: x.id, task: x })),
  ]
  const sig = items.map(i => i.key).join('|')

  // Lignes qui tiennent vraiment dans la carte (mesuré) : le reste passe dans « + N autres ».
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const measure = () => {
      // Positions exactes (fractions de pixel) : 1 px de tolérance pour l'arrondi.
      const lr = list.getBoundingClientRect()
      const limit = lr.top + list.clientHeight + 1
      const rows = Array.from(list.children) as HTMLElement[]
      let k = rows.length
      for (let i = 0; i < rows.length; i++) {
        if (rows[i].getBoundingClientRect().bottom > limit) { k = i; break }
      }
      while (k > 0 && rows[k - 1].dataset.head) k--
      setCut(o => (o === k ? o : k))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(list)
    return () => ro.disconnect()
  }, [sig])

  const shown = cut ?? items.length
  const hiddenTasks = items.slice(shown).filter(i => i.kind === 'task').length
  const moreN = hiddenTasks + (t.today.length - top.length - rest.length)

  return (
    <Card id="pv-ck-tasks" delay={200} flex="0 1 auto" className={c.tasks}>
      <div className={c.cardHead} style={{ alignItems: 'flex-end' }}>
        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.15em' }}>
          <span className={c.kick}>TÂCHES<span style={{ marginLeft: '0.7em', color: 'var(--pv-gold-light)' }}>{doneN}/{t.today.length} FAITES</span></span>
          <h2 id="pv-ck-tasks" className={c.h2} style={{ fontSize: '1.08em' }}>À faire aujourd’hui</h2>
        </div>
        <button type="button" className={c.ghostBtn} onClick={onOpen}>Tout voir<Ic name="arrow" size="1em" /></button>
      </div>

      <div style={{ position: 'relative', flex: '0 0 auto' }}>
        <div className={`${c.qa} ${t.draft ? c.qaOn : ''}`}>
          <Ic name="plus" size="1.15em" stroke="var(--pv-gold)" width={2} />
          <input
            id="pv-ck-qa" ref={t.inputRef} type="text" className={c.qaInput} value={t.draft} autoComplete="off"
            aria-label="Ajout rapide d’une tâche" aria-keyshortcuts="N" aria-describedby={chips.length ? 'pv-ck-qa-help' : undefined}
            onChange={e => t.setDraft(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); t.onAdd() } else if (e.key === 'Escape') (e.target as HTMLInputElement).blur() }}
            placeholder="Appeler un prospect demain 14h #business !"
          />
          <button
            type="button" className={c.qaAdd} onClick={t.onAdd} disabled={!canAdd} aria-label="Ajouter la tâche"
            style={{ background: canAdd ? 'var(--pv-gold)' : '#1c1c20', color: canAdd ? 'var(--pv-ink)' : 'var(--pv-muted)', cursor: canAdd ? 'pointer' : 'not-allowed' }}
          >
            <Ic name="arrow" size="1.05em" width={2.2} />
          </button>
        </div>
        {chips.length > 0 && (
          <div id="pv-ck-qa-help" className={c.chips}>
            {chips.map(x => (
              <span key={x.icon + x.t} className={c.chip} style={{ color: x.c }}><Ic name={x.icon} size="1em" width={2} />{x.t}</span>
            ))}
            <span style={{ fontSize: '0.72em', color: 'var(--pv-muted)' }}>Entrée pour ajouter</span>
          </div>
        )}
      </div>

      <div ref={listRef} className={c.taskList}>
        {items.map((it, i) => {
          const off = i >= shown
          if (it.kind === 'head') {
            return (
              <span key={it.key} data-head="1" className={c.taskHead} style={{ marginTop: it.mt, color: it.color, visibility: off ? 'hidden' : undefined }}>
                <Ic name={it.icon} size="1.2em" />{it.label}
              </span>
            )
          }
          const x = it.task
          const when = x.carried ? 'Reportée' : x.at != null ? hm(x.at) : 'Sans horaire'
          return (
            <div key={it.key} className={c.task} style={{ opacity: x.done ? 0.72 : 1, visibility: off ? 'hidden' : undefined }}>
              <button
                type="button" className={c.checkBtn} style={{ width: '2.7em', height: '2.7em', marginLeft: '-0.65em' }}
                onClick={() => t.onToggle(x)} aria-pressed={x.done} aria-label={`${x.done ? 'Rouvrir : ' : 'Terminer : '}${x.title}`}
              >
                <Box on={x.done} round={false} top={x.top} />
              </button>
              <p className={c.taskTitle} title={x.title} style={{ color: x.done ? 'var(--pv-muted)' : 'var(--pv-text)', textDecoration: x.done ? 'line-through' : 'none' }}>{x.title}</p>
              <span className={c.taskMeta}>
                {x.prio > 0 && <span style={{ color: 'var(--pv-warn-light)' }}>{x.prio > 1 ? 'Urgent' : 'Important'}</span>}
                <span className={c.mono}>{when}</span>
                <span aria-hidden="true" title={CAT[x.cat].label} style={{ width: '0.6em', height: '0.6em', borderRadius: '50%', background: catColor(x.cat) }} />
              </span>
            </div>
          )
        })}
        {t.today.length === 0 && <p style={{ margin: 0, padding: '0.5em 0', fontSize: '0.8em', color: 'var(--pv-muted)' }}>Aucune tâche pour aujourd’hui.</p>}
      </div>

      <button type="button" className={c.dashBtn} onClick={onOpen}>
        {moreN > 0 ? `+ ${moreN} ${moreN > 1 ? 'autres tâches' : 'autre tâche'} · à venir · faites` : 'À venir et faites'}
      </button>
    </Card>
  )
}

// ─── Diffusion · Messages ─────────────────────────────────────────────

function DiffBox({ d, hi, onOpen }: { d: CockpitProps['diff']; hi: boolean; onOpen: () => void }) {
  const pubN = DEMO_CHANNELS.filter(ch => d.diff[ch.k] === 'pub').length
  const cs = DEMO_SLOTS[Math.min(d.slot, DEMO_SLOTS.length - 1)]
  const line = d.slot >= 2 ? 'Inbox zéro · notifications coupées'
    : d.nowMin < cs.s ? `Prochain créneau à ${hm(cs.s)} · notifications coupées`
      : `Créneau en cours · ${d.zeroedN}/5 canaux à zéro`
  return (
    <Card id="pv-ck-diff" delay={260} flex="0 0 auto" className={c.diff} hi={hi}>
      <div className={c.cardHead}>
        <h2 id="pv-ck-diff" className={c.kick}>DIFFUSION · MESSAGES</h2>
        <span className={c.mono} style={{ fontSize: '0.74em', color: 'var(--pv-gold-light)', whiteSpace: 'nowrap' }}>{pubN}/3 publiés</span>
      </div>
      <div className={c.chans}>
        {DEMO_CHANNELS.map(ch => {
          const st = d.diff[ch.k]
          const nxt = nextChanState(ch, st)
          const look = chanLook(st)
          const label = st === 'pub' ? `Publié ${d.pubAt[ch.k] ?? ''}`.trim() : LAB[st]
          return (
            <button
              key={ch.k} type="button" className={c.chan} onClick={() => d.onCycle(ch.k, nxt)}
              aria-label={`${ch.name} : ${LAB[st]}. Passer à : ${LAB[nxt]}`} title={`${ch.name} · ${label}`}
              style={{ background: look.bg, border: `1px solid ${look.bd}`, color: look.fg }}
            >
              <Ic name={ch.icon} size="1.15em" />
              <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.05em' }}>
                <span className={c.ell} style={{ fontSize: '0.82em', fontWeight: 600, lineHeight: 1.25 }}>{ch.name}</span>
                <span className={c.ell} style={{ fontSize: '0.66em', lineHeight: 1.3 }}>{label}</span>
              </span>
            </button>
          )
        })}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45em', minWidth: 0 }}>
        {DEMO_SLOTS.map((x, i) => {
          const done = d.slot > i
          const curr = d.slot === i
          return (
            <span key={x.s} className={c.slot} title={`Créneau messages de ${hm(x.s)}${done ? ' : fait' : ''}`}
              style={{ background: done ? 'rgba(var(--pv-gold-rgb), 0.14)' : 'transparent', border: `1px solid ${done ? 'rgba(var(--pv-gold-rgb), 0.5)' : curr ? 'var(--pv-gold-light)' : 'var(--pv-line-3)'}`, color: done ? 'var(--pv-gold-light)' : curr ? 'var(--pv-text)' : 'var(--pv-muted)' }}>
              {done && <Ic name="check" size="1em" width={2.4} />}{hm(x.s)}
            </span>
          )
        })}
        <span className={c.ell} style={{ flex: '1 1 auto', fontSize: '0.76em', color: d.slot >= 2 ? 'var(--pv-gold-light)' : 'var(--pv-soft)' }} title={line}>{line}</span>
        <button type="button" className={c.inboxBtn} onClick={onOpen} title="Relances : données de démonstration">
          <Ic name="inbox" size="1.05em" />Inbox · relances {DEMO_FOLLOW_UPS}
        </button>
      </div>
    </Card>
  )
}

// ─── Trading du jour ──────────────────────────────────────────────────

const DAY_NAMES = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi']
const signed = (v: number) => `${v > 0 ? '+' : '−'}${groupDigits(Math.abs(v))} $`

function TradeBox({ t, hi, mounted }: { t: CockpitProps['trade']; hi: boolean; mounted: boolean }) {
  const v = tradingView(t)
  const canNote = !t.noted && v.after
  const has = v.week.filter(x => x.v !== null)
  const weekAria = has.length ? `Résultats de la semaine : ${v.week.map((x, i) => (x.v !== null ? `${DAY_NAMES[i]} ${signed(x.v)}` : null)).filter(Boolean).join(', ')}` : 'Pas encore de résultat cette semaine'
  return (
    <Card id="pv-ck-trade" delay={320} flex="1 0 auto" className={c.trade} hi={hi}>
      <div className={c.cardHead}>
        <h2 id="pv-ck-trade" className={c.kick} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.7em', minWidth: 0, whiteSpace: 'nowrap' }}>
          TRADING DU JOUR
          <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.25em', fontWeight: 600, letterSpacing: 0, color: 'var(--pv-text)' }}>{DEMO_INSTRUMENTS}</span>
          <DemoBadge />
        </h2>
        <button type="button" className={c.ghostBtn} onClick={t.onOpenTrading}>Dashboard trading<Ic name="ext" size="1em" /></button>
      </div>
      <div className={c.tiles3}>
        <div className={c.tile}>
          <span className={c.tileKey}>RÉSULTAT</span>
          {canNote ? (
            <button type="button" className={c.noteBtn} onClick={t.onNote}><Ic name="journal" size="1em" stroke="var(--pv-ink)" width={2} />Noter</button>
          ) : (
            <span className={c.mono} style={{ fontSize: '1.25em', fontWeight: 500, lineHeight: 1.2, color: v.res.c, whiteSpace: 'nowrap' }}>{v.res.t}</span>
          )}
          <span style={{ fontSize: '0.66em', lineHeight: 1.35, color: 'var(--pv-muted)' }}>{v.res.sub}</span>
        </div>
        <div className={c.tile} style={{ gap: '0.3em' }}>
          <span className={c.tileKey}>CHECK-IN</span>
          <span style={{ display: 'flex', alignItems: 'flex-start', gap: '0.45em', fontSize: '0.74em', lineHeight: 1.35, color: 'var(--pv-text-btn)' }}>
            <span aria-hidden="true" style={{ flex: '0 0 auto', width: '0.6em', height: '0.6em', marginTop: '0.35em', borderRadius: '50%', background: v.ck.dot }} />{v.ck.t}
          </span>
        </div>
        <div className={c.tile} style={{ gap: '0.3em' }}>
          <span className={c.tileKey}>SESSION</span>
          <span style={{ fontSize: '0.74em', lineHeight: 1.35, color: 'var(--pv-text-btn)' }}>{v.openT}</span>
          <span style={{ fontSize: '0.66em', lineHeight: 1.35, color: v.hrTc }}>{v.hrT}</span>
        </div>
      </div>
      <div className={c.week}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6em' }}>
          <span className={c.tileKey}>CETTE SEMAINE</span>
          <span className={c.mono} style={{ fontSize: '0.72em', color: v.weekSum >= 0 ? 'var(--pv-profit-light)' : 'var(--pv-loss-light)' }}>{money(v.weekSum)}</span>
        </div>
        <div role="img" aria-label={weekAria} className={c.bars}>
          {v.week.map((x, i) => {
            const val = x.v
            const hE = val !== null ? Math.max(0.2, Math.min(1.6, (Math.abs(val) / 1500) * 1.6)) : 0
            const up = mounted ? (val !== null && val > 0 ? `${hE.toFixed(2)}em` : x.isToday && val === null ? '0.45em' : '0em') : '0em'
            const dn = mounted && val !== null && val < 0 ? `${Math.min(0.7, hE).toFixed(2)}em` : '0em'
            return (
              <div key={i} title={val !== null ? `${DAY_NAMES[i]} : ${signed(val)}` : `${DAY_NAMES[i]} : pas encore de session`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.15em' }}>
                <div className={c.barUp}>
                  <span className={c.barFill} style={{
                    height: up, borderRadius: '0.25em 0.25em 0 0',
                    background: val !== null ? 'rgba(var(--color-profit-rgb), 0.75)' : 'transparent',
                    border: `1px ${val !== null ? 'solid' : 'dashed'} ${val !== null ? 'transparent' : 'var(--pv-dim)'}`,
                  }} />
                </div>
                <div className={c.barDown}>
                  <span className={c.barFill} style={{ height: dn, borderRadius: '0 0 0.25em 0.25em', background: 'rgba(var(--color-loss-rgb), 0.7)' }} />
                </div>
                <span className={c.mono} style={{ fontSize: '0.58em', color: x.isToday ? 'var(--pv-gold-light)' : 'var(--pv-muted)' }}>{x.d}</span>
              </div>
            )
          })}
        </div>
      </div>
    </Card>
  )
}
