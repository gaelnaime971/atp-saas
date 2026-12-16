'use client'

import { useState } from 'react'
import AnimatedNumber from '@/components/ui/AnimatedNumber'
import type { ScoreTierKey } from '@/lib/productivity/score'
import { capProgress, daysInMonth } from '@/lib/productivity/score'
import { DAY_LETTERS, MONTHS_FR, groupDigits } from '@/lib/productivity/format'
import { DEMO_CAP } from '@/lib/productivity/demo'
import type { WeekBar } from '@/lib/productivity/store'
import type { CalendarDay } from '@/lib/productivity/time'
import { CardFrame, DemoBadge, Icon } from './parts'
import s from './productivity.module.css'

/** Teintes des 4 piliers (or, du plus franc au plus clair, puis bronze). */
export const QC = ['var(--pv-gold)', '#ddbf8e', '#ecd6ae', '#a98756']

const TIER_STYLE: Record<ScoreTierKey, { bg: string; bd: string; c: string; num: string }> = {
  alpha: { bg: 'rgba(var(--pv-gold-rgb), 0.16)', bd: 'rgba(var(--pv-gold-rgb), 0.6)', c: 'var(--pv-gold-light)', num: 'var(--pv-gold-light)' },
  solide: { bg: 'rgba(var(--pv-gold-rgb), 0.08)', bd: 'rgba(var(--pv-gold-rgb), 0.35)', c: 'var(--pv-gold-light)', num: 'var(--pv-text)' },
  lancee: { bg: '#17171b', bd: 'var(--pv-line-3)', c: 'var(--pv-text-btn)', num: 'var(--pv-text)' },
  route: { bg: '#17171b', bd: 'var(--pv-line-3)', c: 'var(--pv-text-2)', num: 'var(--pv-text)' },
}
export const tierStyle = (k: ScoreTierKey) => TIER_STYLE[k]

interface Props {
  /** Panneau du cockpit : titre masqué (le panneau a déjà le sien), gardé pour les lecteurs d'écran. */
  hideTitle?: boolean
  score: number
  tier: { key: ScoreTierKey; label: string }
  pillars: [number, number, number, number]
  mounted: boolean
  counts: { rituals: number; ritualsTotal: number; tasksDone: number; tasksTotal: number; published: number; slots: number }
  /** lundi = 0 */
  weekIdx: number
  /** Jours passés de la semaine, lundi → hier. */
  pastBars: WeekBar[]
  /** Moyenne de la semaine (aujourd'hui compris). */
  weekAvg: number | null
  streak: number
  today: CalendarDay
}

export default function ScoreCard({ score, tier, pillars, mounted, counts, weekIdx, pastBars, weekAvg, streak, today, hideTitle }: Props) {
  const [help, setHelp] = useState(false)
  const ts = TIER_STYLE[tier.key]
  const Cq = 2 * Math.PI * 64
  const seg = Cq / 4 - 7
  const rows = [
    { label: 'Rituels', val: `${counts.rituals}/${counts.ritualsTotal}` },
    { label: 'Tâches', val: `${counts.tasksDone}/${counts.tasksTotal}` },
    { label: 'Diffusion', val: `${counts.published}/3` },
    { label: 'Messages', val: `${counts.slots}/2` },
  ]
  const cap = capProgress(DEMO_CAP.current, DEMO_CAP.target, today.d, daysInMonth(today.y, today.m))

  return (
    <CardFrame delay={160} flex="1 1 320px" id="pv-score" className={s.scoreCard}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: hideTitle ? 'flex-end' : 'space-between', gap: 10 }}>
        <h2 id="pv-score" className={hideTitle ? s.srOnly : s.label}>SCORE DU JOUR</h2>
        <button
          type="button" onClick={() => setHelp(h => !h)} aria-expanded={help} aria-label="Comment le score est calculé"
          style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, margin: '-10px -10px -10px 0', borderRadius: '50%', border: 0, background: 'transparent', cursor: 'pointer' }}
        >
          <Icon name="help" size={17} stroke="var(--pv-soft)" />
        </button>
      </div>
      {help && (
        <p className={s.helpBox}>
          Moyenne de 4 piliers : tes rituels, tes tâches (le Top 3 compte double), ta diffusion (un post programmé compte pour moitié) et tes créneaux messages. 80 et plus : journée alpha. Dans la semaine, une barre pleine est un score figé à la clôture ; une barre plus claire, un score recalculé pour un jour pas clôturé.
        </p>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '18px 22px' }}>
        <div style={{ position: 'relative', flex: '0 0 auto', width: 156, height: 156 }}>
          <svg width="156" height="156" viewBox="0 0 160 160" aria-hidden="true">
            {pillars.map((v, i) => {
              const f = mounted ? seg * v : 0
              const rot = `rotate(${-90 + i * 90 + 3.1} 80 80)`
              return (
                <g key={i}>
                  <circle cx="80" cy="80" r="64" fill="none" stroke="var(--pv-line)" strokeWidth="11" strokeDasharray={`${seg.toFixed(2)} ${(Cq - seg).toFixed(2)}`} transform={rot} />
                  <circle className={s.ringArc} cx="80" cy="80" r="64" fill="none" stroke={QC[i]} strokeWidth="11" strokeDasharray={`${f.toFixed(2)} ${(Cq - f).toFixed(2)}`} transform={rot} style={{ transitionDelay: `${0.2 + i * 0.15}s` }} />
                </g>
              )
            })}
          </svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
            <AnimatedNumber
              value={score}
              duration={1.4}
              format={n => String(Math.round(n))}
              style={{ fontSize: 46, fontWeight: 600, lineHeight: 1, letterSpacing: '-0.04em', color: ts.num, fontVariantNumeric: 'tabular-nums' }}
            />
            <span className={s.mono} style={{ marginTop: 4, fontSize: 11, color: 'var(--pv-muted)' }}>/100</span>
          </div>
        </div>
        <div style={{ flex: '1 1 150px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 11 }}>
          <span className={s.tier} style={{ background: ts.bg, border: `1px solid ${ts.bd}`, color: ts.c }}>
            {tier.key === 'alpha' && <Icon name="trophy" size={13} width={2} />}{tier.label}
          </span>
          {rows.map((r, i) => (
            <div key={r.label} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 2, background: QC[i] }} />
                <span style={{ flex: '1 1 auto', color: 'var(--pv-text-2)' }}>{r.label}</span>
                <span className={s.mono} style={{ fontSize: 12, color: 'var(--pv-soft)' }}>{r.val}</span>
              </div>
              <span aria-hidden="true" className={s.bar}>
                <span className={s.barFill} style={{ width: `${mounted ? Math.round(pillars[i] * 100) : 0}%`, background: QC[i] }} />
              </span>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '6px 10px' }}>
          <span className={s.label}>CETTE SEMAINE{weekAvg != null ? ` · MOYENNE ${weekAvg}` : ''}</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--pv-gold-light)' }}>
            <Icon name="flame" size={14} stroke="var(--pv-gold-light)" />Série : {streak} {streak > 1 ? 'jours' : 'jour'} à 70 et plus
          </span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 8, height: 66 }}>
          {DAY_LETTERS.map((d, i) => {
            const isToday = i === weekIdx
            const bar = i < weekIdx ? pastBars[i] : undefined
            const v = isToday ? score : bar?.value ?? null
            const has = v != null
            // Jour passé pas clôturé : score recalculé, plus clair.
            const pastBg = bar?.frozen ? 'rgba(var(--pv-gold-rgb), 0.55)' : 'rgba(var(--pv-gold-rgb), 0.22)'
            return (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
                <span
                  aria-hidden="true" className={s.weekBar}
                  style={{
                    height: has ? Math.max(6, Math.round(((mounted ? v : 0) / 100) * 46)) : 10,
                    background: isToday ? (score >= 80 ? 'var(--pv-gold)' : 'rgba(var(--pv-gold-rgb), 0.32)') : has ? pastBg : 'transparent',
                    border: `1px solid ${isToday ? 'var(--pv-gold-light)' : has ? 'transparent' : 'var(--pv-line-2)'}`,
                  }}
                />
                <span className={s.mono} style={{ fontSize: 10.5, color: isToday ? 'var(--pv-gold-light)' : 'var(--pv-muted)' }}>{d}</span>
              </div>
            )
          })}
        </div>
      </div>

      <div className={s.inset} style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '14px 16px', borderRadius: 14 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '6px 10px' }}>
          <span className={s.label}><Icon name="target" size={14} stroke="var(--pv-gold)" />CAP DE {MONTHS_FR[today.m - 1].toUpperCase()}<DemoBadge /></span>
          <span className={s.mono} style={{ fontSize: 13, color: 'var(--pv-soft)' }}>
            <span style={{ color: 'var(--pv-text)' }}>{groupDigits(DEMO_CAP.current)} {DEMO_CAP.unit}</span> / {groupDigits(DEMO_CAP.target)} {DEMO_CAP.unit}
          </span>
        </div>
        <span aria-hidden="true" className={s.bar} style={{ height: 6, borderRadius: 3 }}>
          <span className={s.barFill} style={{ width: `${mounted ? cap.pct : 0}%`, background: 'var(--pv-gold)', borderRadius: 3, transitionDuration: '1.4s', transitionDelay: '0.5s' }} />
        </span>
        <span style={{ fontSize: 12.5, color: 'var(--pv-soft)' }}>
          {cap.pct} % du cap · encore {cap.daysLeft} {cap.daysLeft > 1 ? 'jours' : 'jour'}, soit {groupDigits(cap.perDay)} {DEMO_CAP.unit} par jour
        </span>
      </div>
    </CardFrame>
  )
}
