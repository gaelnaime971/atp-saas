'use client'

import Reveal from '@/components/ui/Reveal'
import type { DialModel, HeroModel } from './types'
import { Icon, Toast, catColor } from './parts'
import s from './productivity.module.css'

interface Props {
  hero: HeroModel
  dial: DialModel
  mounted: boolean
  compact: boolean
  pulseOn: boolean
  toast: string | null
}

export default function NowCard({ hero, dial, mounted, compact, pulseOn, toast }: Props) {
  const kickC = hero.alert ? 'var(--pv-warn-light)' : 'var(--pv-gold)'
  const kickHalo = hero.alert ? 'rgba(var(--color-warn-rgb), 0.25)' : 'rgba(var(--pv-gold-rgb), 0.2)'
  const pulse = pulseOn ? '7px' : '2px'

  const ringPx = compact ? 210 : 220
  const k = ringPx / 240
  const pr = mounted ? dial.p : 0
  const Cr = 2 * Math.PI * 88
  const ang = ((-90 + dial.p * 360) * Math.PI) / 180
  const lit = Math.round(pr * 60)

  return (
    <Reveal delay={80} className={s.wrap} style={{ flex: '2 1 560px' }}>
      <section aria-labelledby="pv-now" className={`${s.hero} ${hero.alert ? s.heroAlert : ''}`}>
        <svg aria-hidden="true" width="100%" height="100%" className={s.heroGrid}>
          <defs>
            <pattern id="pvGrid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M32 0H0V32" fill="none" stroke="#17171b" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#pvGrid)" />
        </svg>
        <span aria-hidden="true" className={s.heroGlow} />

        <div className={s.heroBody}>
          <span className={s.heroKick} style={{ color: kickC }}>
            <span aria-hidden="true" className={s.pulse} style={{ width: 8, height: 8, background: kickC, boxShadow: `0 0 0 ${pulse} ${kickHalo}` }} />
            {hero.kick}
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h2 id="pv-now" className={s.heroTitle}>{hero.title}</h2>
            <p className={s.heroDesc}>{hero.desc}</p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span className={s.label}>{hero.cdLabel}</span>
            <span className={s.heroCd}>{hero.cd}</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <button type="button" className={`${s.btnGold} ${s.heroPrimary}`} onClick={hero.primary.run}>
              <Icon name={hero.primary.icon} stroke="var(--pv-ink)" width={2} />{hero.primary.label}
            </button>
            {hero.secondary && (
              <button type="button" className={`${s.btnGhost} ${s.heroSecondary}`} onClick={hero.secondary.run}>{hero.secondary.label}</button>
            )}
          </div>
          {hero.next.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              <span className={s.label} style={{ marginRight: 4 }}>ENSUITE</span>
              {hero.next.map(n => (
                <span key={`${n.time}-${n.title}`} className={s.nextChip}>
                  <span aria-hidden="true" className={s.dot} style={{ width: 6, height: 6, background: catColor(n.cat) }} />
                  <span className={s.mono} style={{ fontSize: 12, color: 'var(--pv-muted)' }}>{n.time}</span>
                  {n.title}
                </span>
              ))}
            </div>
          )}
          {toast && <div style={{ alignSelf: 'flex-start' }}><Toast text={toast} /></div>}
        </div>

        <div role="img" aria-label={dial.aria} className={s.dial} style={{ width: ringPx, height: ringPx }}>
          {Array.from({ length: 60 }, (_, i) => {
            const major = i % 5 === 0
            return (
              <span
                key={i}
                aria-hidden="true"
                className={s.tick}
                style={{
                  width: major ? 2.5 : 1.5,
                  height: (major ? 13 : 8) * k,
                  background: i < lit ? (major ? 'var(--pv-gold-light)' : 'var(--pv-gold)') : major ? 'var(--pv-dim)' : 'var(--pv-line-2)',
                  transform: `translate(-50%, -50%) rotate(${i * 6}deg) translateY(-${((major ? 105.5 : 107) * k).toFixed(1)}px)`,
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
            className={s.dialDot}
            style={{
              left: `${(k * (120 + 88 * Math.cos(ang))).toFixed(1)}px`,
              top: `${(k * (120 + 88 * Math.sin(ang))).toFixed(1)}px`,
              opacity: mounted && dial.p > 0 ? 1 : 0,
              boxShadow: `0 0 0 ${pulse} rgba(226, 200, 154, 0.22), 0 0 14px rgba(226, 200, 154, 0.8)`,
            }}
          />
          <div className={s.dialCenter}>
            <span className={s.clockCity}>{dial.kicker}</span>
            <span className={s.dialCd}>{dial.cd}</span>
            <span style={{ fontSize: 12, color: 'var(--pv-soft)' }}>{dial.sub}</span>
          </div>
        </div>
      </section>
    </Reveal>
  )
}
