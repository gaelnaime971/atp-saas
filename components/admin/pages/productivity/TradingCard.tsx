'use client'

import type { RecoveryZone } from '@/lib/productivity/body'
import { DEMO_INSTRUMENTS, DEMO_SESSION_RESULT, DEMO_WEEK_PNL } from '@/lib/productivity/demo'
import { hm, human, groupDigits, capitalize } from '@/lib/productivity/format'
import { CardFrame, DemoBadge, Icon } from './parts'
import s from './productivity.module.css'

export interface TradingInput {
  /** Zone WHOOP du jour, null si la recovery n'est pas calculée. */
  zone: RecoveryZone | null
  routineDone: boolean
  noted: boolean
  trading: boolean
  nowMin: number
  nowSec: number
  open: number
  sessionEnd: number
  inSession: boolean
  hrOn: boolean
  hr: number
  alertRaw: boolean
  /** Résumé du cœur en direct pendant la session, null sans mesure. */
  sessionHeart: string | null
  weekIdx: number
  nextOpenText: string
}

interface Props extends TradingInput {
  mounted: boolean
  onNote: () => void
  onOpenTrading: () => void
}

export const money = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${groupDigits(Math.abs(v))} $`

/**
 * Contenu de la carte Trading du jour (check-in, session, cœur, résultat,
 * semaine). Partagé par la carte de la page et le cockpit.
 */
export function tradingView(p: TradingInput) {
  // Zone rouge WHOOP : prudence automatique (lib/productivity/body · forcesPrudence).
  const prudence = p.zone === 'rouge'
  const after = p.trading && p.nowMin >= p.sessionEnd
  const ck = prudence
    ? { dot: 'var(--color-warn)', t: 'Prudence auto · risque ÷ 2' }
    : p.routineDone ? { dot: 'var(--color-profit)', t: 'Feu vert · risque normal' } : { dot: 'var(--pv-dim)', t: 'À valider dans ta routine' }
  const hrT = p.inSession && p.hrOn ? `En direct · ${p.hr} bpm`
    : after ? (p.sessionHeart ? capitalize(p.sessionHeart) : 'Pas de mesure en direct')
      : !p.trading ? 'Pas de session aujourd’hui'
        : p.hrOn ? `Connecté · ${p.hr} bpm` : `Cœur en direct à connecter avant ${hm(p.open)}`
  const hrTc = p.alertRaw ? 'var(--pv-warn-light)' : p.inSession && p.hrOn ? 'var(--pv-gold-light)' : 'var(--pv-text)'
  const openT = !p.trading ? p.nextOpenText
    : p.nowMin < p.open ? `Ouverture à ${hm(p.open)}, dans ${human(p.open * 60 - p.nowSec)}`
      : p.nowMin < p.sessionEnd ? 'En cours · live Discord' : `Terminée à ${hm(p.sessionEnd)}`
  const res = p.noted
    ? { t: money(DEMO_SESSION_RESULT.pnl), c: 'var(--pv-profit-light)', sub: `${DEMO_SESSION_RESULT.trades} trades · ${DEMO_SESSION_RESULT.note}` }
    : after ? { t: 'À noter', c: 'var(--pv-warn-light)', sub: 'Session pas encore enregistrée' }
      : { t: '—', c: 'var(--pv-muted)', sub: p.trading ? 'Après la session' : 'Marché fermé' }

  const days = ['L', 'M', 'M', 'J', 'V']
  const week = days.map((d, i) => {
    const isToday = i === p.weekIdx
    const v = isToday ? (p.noted ? DEMO_SESSION_RESULT.pnl : null) : i < p.weekIdx ? DEMO_WEEK_PNL[i] : null
    return { d, v, isToday }
  })
  const weekSum = week.reduce((a, x) => a + (x.v ?? 0), 0)
  return { prudence, after, ck, hrT, hrTc, openT, res, week, weekSum }
}

export default function TradingCard(p: Props) {
  const { after, ck, hrT, hrTc, openT, res, week, weekSum } = tradingView(p)

  return (
    <CardFrame delay={640} flex="1 1 300px" id="pv-trade" style={{ gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <div className={s.cardTitle}>
          <span className={s.label}>TRADING DU JOUR<DemoBadge /></span>
          <h2 id="pv-trade" className={s.h2}>{DEMO_INSTRUMENTS}</h2>
        </div>
        <button type="button" className={s.linkBtn} onClick={p.onOpenTrading} style={{ gap: 6 }}>Dashboard trading<Icon name="ext" size={12} /></button>
      </div>
      <dl className={s.dl}>
        <div className={s.dlRow}><dt className={s.dt}>Check-in</dt><dd className={s.dd}><span aria-hidden="true" className={s.dot} style={{ width: 8, height: 8, background: ck.dot }} />{ck.t}</dd></div>
        <div className={s.dlRow}><dt className={s.dt}>Session US</dt><dd className={s.dd}>{openT}</dd></div>
        <div className={s.dlRow}><dt className={s.dt}>Cœur en session</dt><dd className={s.dd} style={{ color: hrTc }}><Icon name="heart" size={14} />{hrT}</dd></div>
        <div className={s.dlRow} style={{ minHeight: 56 }}>
          <dt className={s.dt}>Résultat du jour</dt>
          <dd style={{ margin: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            <span className={s.mono} style={{ fontSize: 19, fontWeight: 500, color: res.c }}>{res.t}</span>
            <span style={{ fontSize: 12, color: 'var(--pv-muted)' }}>{res.sub}</span>
          </dd>
        </div>
      </dl>
      {!p.noted && after && (
        <button type="button" className={s.btnGold} style={{ justifyContent: 'center' }} onClick={p.onNote}>
          <Icon name="journal" stroke="var(--pv-ink)" width={2} />Noter ma session
        </button>
      )}
      <div className={s.inset} style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '14px 16px', borderRadius: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <span className={s.label}>P&amp;L DE LA SEMAINE</span>
          <span className={s.mono} style={{ fontSize: 13, color: weekSum >= 0 ? 'var(--pv-profit-light)' : 'var(--pv-loss-light)' }}>{money(weekSum)}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 10 }}>
          {week.map((x, i) => {
            const has = x.v !== null
            const hpx = has ? Math.max(4, Math.round((Math.abs(x.v!) / 1500) * 44)) : 0
            return (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                <span className={s.mono} style={{ height: 14, fontSize: 10.5, lineHeight: '14px', color: has ? (x.v! > 0 ? 'var(--pv-profit-light)' : 'var(--pv-loss-light)') : 'var(--pv-muted)' }}>
                  {has ? `${x.v! > 0 ? '+' : '−'}${groupDigits(Math.abs(x.v!))}` : ''}
                </span>
                <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', width: '100%', height: 44, borderBottom: '1px solid var(--pv-line-3)' }}>
                  <span className={s.pnlBar} style={{
                    height: p.mounted ? (has && x.v! > 0 ? hpx : x.isToday && !has ? 10 : 0) : 0,
                    borderRadius: '4px 4px 0 0',
                    background: has ? 'rgba(var(--color-profit-rgb), 0.75)' : 'transparent',
                    border: `1px ${has ? 'solid' : 'dashed'} ${has ? 'transparent' : 'var(--pv-dim)'}`,
                  }} />
                </div>
                <div style={{ width: '100%', height: 16 }}>
                  <span className={s.pnlBar} style={{ height: p.mounted && has && x.v! < 0 ? hpx : 0, borderRadius: '0 0 4px 4px', background: 'rgba(var(--color-loss-rgb), 0.75)' }} />
                </div>
                <span className={s.mono} style={{ fontSize: 10.5, color: x.isToday ? 'var(--pv-gold-light)' : 'var(--pv-muted)' }}>{x.d}</span>
              </div>
            )
          })}
        </div>
      </div>
    </CardFrame>
  )
}
