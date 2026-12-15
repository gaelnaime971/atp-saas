'use client'

import { DEMO_INBOXES, DEMO_SLOTS, DEMO_FOLLOW_UPS, type DemoInbox } from '@/lib/productivity/demo'
import { hm, human } from '@/lib/productivity/format'
import { CardFrame, DemoBadge, Icon, Toast } from './parts'
import s from './productivity.module.css'

type K = DemoInbox['k']

interface Props {
  slot: number
  zeroed: Partial<Record<K, boolean>>
  nowMin: number
  nowSec: number
  onToggle: (k: K) => void
  onPipeline: () => void
  toast: string | null
}

export default function MessagesCard(p: Props) {
  const zN = DEMO_INBOXES.filter(m => p.zeroed[m.k]).length
  const cs = DEMO_SLOTS[Math.min(p.slot, DEMO_SLOTS.length - 1)]
  const line = p.slot >= 2
    ? 'Les deux créneaux sont faits : inbox zéro.'
    : p.nowMin < cs.s ? `Prochain créneau à ${hm(cs.s)}, dans ${human(cs.s * 60 - p.nowSec)}. Le reste du temps, notifications coupées.`
      : p.nowMin < cs.e ? `Créneau en cours, jusqu’à ${hm(cs.e)} : ${zN}/5 canaux à zéro.`
        : `Créneau de ${hm(cs.s)} en cours : ${zN}/5 canaux à zéro.`

  return (
    <CardFrame delay={560} flex="1 1 300px" id="pv-msg" style={{ gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <div className={s.cardTitle}>
          <span className={s.label}>MESSAGES</span>
          <h2 id="pv-msg" className={s.h2}>Inbox zéro</h2>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {DEMO_SLOTS.map((x, i) => {
            const done = p.slot > i
            return (
              <span key={x.s} className={s.mono}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 30, padding: '0 10px', borderRadius: 999, fontSize: 12, background: done ? 'rgba(var(--pv-gold-rgb), 0.14)' : 'transparent', border: `1px solid ${done ? 'rgba(var(--pv-gold-rgb), 0.5)' : p.slot === i ? 'var(--pv-gold-light)' : 'var(--pv-line-3)'}`, color: done ? 'var(--pv-gold-light)' : p.slot === i ? 'var(--pv-text)' : 'var(--pv-muted)' }}>
                {done && <Icon name="check" size={11} width={3} />}{hm(x.s)}
              </span>
            )
          })}
        </div>
      </div>
      <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: p.slot >= 2 ? 'var(--pv-gold-light)' : 'var(--pv-soft)' }}>{line}</p>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {DEMO_INBOXES.map(m => {
          const on = p.slot >= 2 ? true : !!p.zeroed[m.k]
          return (
            <div key={m.k} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 54, borderTop: '1px solid var(--pv-row)' }}>
              <span aria-hidden="true" className={s.chanIcon} style={{ width: 34, height: 34, borderRadius: 10, color: 'var(--color-cat-business)' }}><Icon name={m.icon} size={16} /></span>
              <div style={{ flex: '1 1 auto', minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>{m.name}</p>
                <p style={{ margin: 0, fontSize: 12, color: on ? 'var(--pv-gold-light)' : 'var(--pv-muted)', transition: 'color 0.25s ease' }}>
                  {on ? 'À zéro' : m.href ? 'À vider' : 'À vider, sur ton téléphone'}
                </p>
              </div>
              {m.href && (
                <a href={m.href} target="_blank" rel="noopener noreferrer" aria-label={`Ouvrir ${m.name}`}
                  style={{ flex: '0 0 auto', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, borderRadius: 10, color: 'var(--pv-soft)' }}>
                  <Icon name="ext" size={15} />
                </a>
              )}
              <button type="button" onClick={() => p.onToggle(m.k)} aria-pressed={on} aria-label={`${m.name} à zéro`} disabled={p.slot >= 2}
                style={{ flex: '0 0 auto', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 54, height: 44, padding: 0, border: 0, background: 'transparent', cursor: p.slot >= 2 ? 'default' : 'pointer' }}>
                <span className={s.switchTrack} style={{ background: on ? 'var(--pv-gold)' : 'var(--pv-line)', border: `1px solid ${on ? 'var(--pv-gold)' : 'var(--pv-line-3)'}` }}>
                  <span className={s.switchKnob} style={{ background: on ? 'var(--pv-ink)' : 'var(--pv-muted)', transform: on ? 'translateX(18px)' : 'translateX(0)' }} />
                </span>
              </button>
            </div>
          )
        })}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 12px', padding: '12px 14px', borderRadius: 14, background: 'rgba(var(--color-cat-business-rgb), 0.06)', border: '1px solid rgba(var(--color-cat-business-rgb), 0.22)' }}>
        <Icon name="users" size={18} stroke="var(--color-cat-business)" />
        <div style={{ flex: '1 1 150px', minWidth: 0 }}>
          <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 500 }}>Relances prospects<DemoBadge /></p>
          <p style={{ margin: 0, fontSize: 12, color: 'var(--pv-soft)' }}>{DEMO_FOLLOW_UPS} à relancer aujourd’hui, depuis ton pipeline</p>
        </div>
        <button type="button" className={s.linkBtn} onClick={p.onPipeline}
          style={{ borderRadius: 10, borderColor: 'rgba(var(--color-cat-business-rgb), 0.35)', color: 'var(--color-cat-business)', fontSize: 13, gap: 6 }}>
          Pipeline<Icon name="ext" size={12} />
        </button>
      </div>
      {p.toast && <Toast text={p.toast} icon={false} />}
    </CardFrame>
  )
}
