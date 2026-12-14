'use client'

import type { RecoveryZone } from '@/lib/productivity/body'
import { DEMO_STRAIN, DEMO_WHOOP_SYNC, DEMO_SPORT, type DemoZoneMetrics } from '@/lib/productivity/demo'
import { hm } from '@/lib/productivity/format'
import { CardFrame, DemoBadge, Icon } from './parts'
import s from './productivity.module.css'

const ZONE: Record<RecoveryZone, { label: string; c: string; t: string; soft: string; title: string; advice: string; prefill: string }> = {
  vert: { label: 'Zone verte', c: 'var(--color-profit)', t: 'var(--pv-profit-light)', soft: 'rgba(var(--color-profit-rgb), 0.12)', title: 'Prêt pour la session', advice: 'Ton corps a bien récupéré : trade ton plan normalement.', prefill: 'Check-in pré-rempli : sommeil bien, énergie en forme.' },
  jaune: { label: 'Zone jaune', c: 'var(--color-warn)', t: 'var(--pv-warn-light)', soft: 'rgba(var(--color-warn-rgb), 0.12)', title: 'Récupération moyenne', advice: 'Reste sur tes meilleurs setups et coupe tôt si ça ne vient pas.', prefill: 'Check-in pré-rempli : sommeil moyen, énergie moyenne.' },
  rouge: { label: 'Zone rouge', c: 'var(--color-loss)', t: 'var(--pv-loss-light)', soft: 'rgba(var(--color-loss-rgb), 0.12)', title: 'Corps à plat aujourd’hui', advice: 'Check-in passé en prudence automatique : ton risque est divisé par 2.', prefill: 'Check-in pré-rempli : sommeil mauvais, énergie basse.' },
}
const TONE = { accent: 'var(--pv-gold-light)', warn: 'var(--pv-warn-light)', muted: 'var(--pv-soft)' } as const

interface Props {
  /** Pas de session aujourd'hui (week-end ou férié US). */
  restDay: boolean
  recovery: number
  zone: RecoveryZone
  metrics: DemoZoneMetrics
  mounted: boolean
  hr: number
  hrSeries: number[]
  hrOn: boolean
  hrBusy: boolean
  alertRaw: boolean
  threshold: number
  delta: number
  rest: number
  pulseOn: boolean
  idleText: string
  onConnect: () => void
  onDisconnect: () => void
  onCycleThreshold: () => void
}

export default function BodyCard(p: Props) {
  const z = ZONE[p.zone]
  const C = 2 * Math.PI * 52
  const yOf = (v: number) => 120 - Math.max(40, Math.min(120, v))
  const pts = p.hrSeries.map((v, i) => `${((i * 300) / (p.hrSeries.length - 1)).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ')
  const hrC = p.alertRaw ? 'var(--pv-warn-light)' : 'var(--pv-gold-light)'
  const stC = p.hrBusy ? 'var(--pv-gold-light)' : !p.hrOn ? 'var(--pv-muted)' : p.alertRaw ? 'var(--pv-warn-light)' : 'var(--pv-gold)'
  const st = p.hrBusy ? 'Connexion…' : !p.hrOn ? 'Non connecté' : p.alertRaw ? 'Signal de stress' : 'Connecté'
  const stHalo = p.alertRaw ? 'rgba(var(--color-warn-rgb), 0.25)' : 'rgba(var(--pv-gold-rgb), 0.22)'
  const metrics = [
    { icon: 'pulse', k: 'VFC', v: String(p.metrics.hrv), u: 'ms', sub: p.metrics.hrvDelta, c: TONE[p.metrics.hrvTone] },
    { icon: 'heart', k: 'FC AU REPOS', v: String(p.rest), u: 'bpm', sub: p.metrics.restDelta, c: TONE[p.metrics.restTone] },
    { icon: 'moon', k: 'SOMMEIL', v: p.metrics.sleep, u: '', sub: p.metrics.sleepDetail, c: 'var(--pv-soft)' },
    { icon: 'bolt', k: 'EFFORT DU JOUR', v: DEMO_STRAIN, u: '/21', sub: `dont padel ${DEMO_SPORT.effort} à ${hm(DEMO_SPORT.start)}`, c: 'var(--pv-soft)' },
  ]

  return (
    <CardFrame delay={200} id="pv-body">
      <div className={s.cardHead}>
        <div className={s.cardTitle}>
          <span className={s.label}>CORPS<span className={s.tag}>WHOOP</span><DemoBadge /></span>
          <h2 id="pv-body" className={s.h2}>{p.restDay && p.zone === 'vert' ? 'Bien récupéré' : z.title}</h2>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <span className={s.pill}><Icon name="pulse" size={14} stroke="var(--color-cat-corps)" />Synchro WHOOP · {DEMO_WHOOP_SYNC}</span>
          <span className={s.pill}><Icon name="lock" size={13} stroke="var(--pv-soft)" />Visible par toi seul</span>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'stretch', gap: 16 }}>
        <div className={s.inset} style={{ flex: '1 1 290px', minWidth: 0, display: 'flex', alignItems: 'center', gap: 18, padding: '16px 18px', borderRadius: 18 }}>
          <div role="img" aria-label={`Récupération WHOOP : ${p.recovery} %, ${z.label.toLowerCase()}`} style={{ position: 'relative', flex: '0 0 auto', width: 116, height: 116 }}>
            <svg aria-hidden="true" width="116" height="116" viewBox="0 0 124 124">
              <circle cx="62" cy="62" r="52" fill="none" stroke="var(--pv-line)" strokeWidth="9" />
              <circle className={s.ringArc} cx="62" cy="62" r="52" fill="none" stroke={z.c} strokeWidth="9" strokeLinecap="round"
                strokeDasharray={`${(p.mounted ? (C * p.recovery) / 100 : 0).toFixed(1)} ${C.toFixed(1)}`} transform="rotate(-90 62 62)"
                style={{ transitionDuration: '1.3s', transitionDelay: '0.3s' }} />
            </svg>
            <div aria-hidden="true" style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ fontSize: 30, fontWeight: 600, lineHeight: 1, letterSpacing: '-0.03em', color: z.t }}>{p.recovery}<span style={{ fontSize: 14 }}>%</span></span>
              <span className={s.clockCity} style={{ marginTop: 4, letterSpacing: '0.12em' }}>RÉCUP</span>
            </div>
          </div>
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: 6, height: 26, padding: '0 10px', borderRadius: 999, background: z.soft, color: z.t, fontSize: 12, fontWeight: 600 }}>
              <span aria-hidden="true" className={s.dot} style={{ width: 7, height: 7, background: z.c }} />{z.label}
            </span>
            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5, color: 'var(--pv-text-2)' }}>{z.advice}</p>
            <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5, color: 'var(--pv-muted)' }}>{z.prefill}</p>
          </div>
        </div>

        <div style={{ flex: '1.1 1 330px', minWidth: 0, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
          {metrics.map(m => (
            <div key={m.k} className={s.metric}>
              <span className={s.metricKey}><Icon name={m.icon} size={13} stroke="var(--color-cat-corps)" />{m.k}</span>
              <span className={s.metricVal}>{m.v}<span style={{ marginLeft: 4, fontSize: 12, color: 'var(--pv-muted)' }}>{m.u}</span></span>
              <span style={{ fontSize: 12, lineHeight: 1.45, color: m.c }}>{m.sub}</span>
            </div>
          ))}
        </div>

        <div className={`${s.hrBox} ${p.alertRaw ? s.hrBoxAlert : ''}`}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '6px 10px' }}>
            <span className={s.clockCity} style={{ fontSize: 10 }}>FRÉQUENCE CARDIAQUE EN DIRECT</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: stC }}>
              <span aria-hidden="true" className={s.pulse} style={{ width: 7, height: 7, background: stC, boxShadow: `0 0 0 ${p.hrOn ? (p.pulseOn ? 6 : 2) : 0}px ${stHalo}` }} />{st}
            </span>
          </div>
          {p.hrOn ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: '4px 12px' }}>
                <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 6 }}>
                  <span className={s.mono} style={{ fontSize: 40, fontWeight: 500, lineHeight: 1, letterSpacing: '-0.03em', color: hrC, transition: 'color 0.4s ease' }}>{p.hr}</span>
                  <span style={{ fontSize: 13, color: 'var(--pv-muted)' }}>bpm</span>
                </span>
                <span style={{ paddingBottom: 4, fontSize: 12.5, color: 'var(--pv-soft)' }}>repos {p.rest} · {p.hr >= p.rest ? '+' : '−'}{Math.abs(p.hr - p.rest)}</span>
              </div>
              <div style={{ position: 'relative', height: 74 }}>
                <svg aria-hidden="true" width="100%" height="100%" viewBox="0 0 300 80" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0 }}>
                  <polygon points={`${pts} 300,80 0,80`} fill={p.alertRaw ? 'rgba(var(--color-warn-rgb), 0.12)' : 'rgba(var(--pv-gold-rgb), 0.08)'} />
                  <line x1="0" y1={yOf(p.threshold)} x2="300" y2={yOf(p.threshold)} stroke="rgba(var(--color-warn-rgb), 0.6)" strokeWidth="1" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
                  <polyline points={pts} fill="none" stroke={hrC} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                </svg>
                <span aria-hidden="true" style={{ position: 'absolute', right: 0, top: `${((yOf(p.hr) / 80) * 100).toFixed(1)}%`, width: 9, height: 9, margin: '-4.5px -4.5px 0 0', borderRadius: '50%', background: hrC, boxShadow: `0 0 12px ${hrC}` }} />
                <span aria-hidden="true" className={s.mono} style={{ position: 'absolute', left: 0, top: `${((yOf(p.threshold) / 80) * 100).toFixed(1)}%`, transform: 'translateY(4px)', fontSize: 9.5, letterSpacing: '0.08em', color: 'var(--pv-warn-light)' }}>SEUIL {p.threshold} BPM</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <button type="button" className={s.chip} style={{ fontSize: 12.5, gap: 6 }} onClick={p.onCycleThreshold} aria-label={`Changer le seuil d’alerte, actuellement ${p.delta} bpm au-dessus du repos`}>
                  <Icon name="bell" size={13} stroke="var(--pv-warn-light)" />Alerte à +{p.delta} bpm pendant 3 min
                </button>
                <button type="button" className={s.underline} onClick={p.onDisconnect}>Déconnecter</button>
              </div>
            </div>
          ) : (
            <div style={{ flex: '1 1 auto', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 12 }}>
              <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, color: '#c4c4cc' }}>{p.idleText}</p>
              <button type="button" className={s.btnSoft} style={{ alignSelf: 'flex-start', height: 46, padding: '0 18px', borderRadius: 14, fontSize: 14 }} onClick={p.onConnect} disabled={p.hrBusy}>
                <Icon name="radio" />{p.hrBusy ? 'Recherche du bracelet…' : 'Connecter mon WHOOP'}
              </button>
              <p style={{ margin: 0, fontSize: 12, lineHeight: 1.5, color: 'var(--pv-muted)' }}>Active la diffusion de la fréquence cardiaque dans l’app WHOOP. Marche dans Chrome, sur ordinateur et sur Android.</p>
            </div>
          )}
        </div>
      </div>
      <p className={s.note}>
        <Icon name="spark" size={14} stroke="var(--pv-gold)" style={{ flex: '0 0 auto', marginTop: 2 }} />
        Récupération à 33 % ou moins : ton check-in passe tout seul en prudence, risque divisé par 2. Ta séance de padel enregistrée par WHOOP coche l’étape Sport du rituel.
      </p>
    </CardFrame>
  )
}

