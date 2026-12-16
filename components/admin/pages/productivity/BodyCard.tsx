'use client'

import type { RecoveryZone } from '@/lib/productivity/body'
import type { HeartStatus } from './useHeartRate'
import type { WhoopState } from './useWhoop'
import { CardFrame, Icon } from './parts'
import s from './productivity.module.css'

export const ZONE: Record<RecoveryZone, { label: string; c: string; t: string; soft: string; title: string; advice: string }> = {
  vert: { label: 'Zone verte', c: 'var(--color-profit)', t: 'var(--pv-profit-light)', soft: 'rgba(var(--color-profit-rgb), 0.12)', title: 'Prêt pour la session', advice: 'Ton corps a bien récupéré : trade ton plan normalement.' },
  jaune: { label: 'Zone jaune', c: 'var(--color-warn)', t: 'var(--pv-warn-light)', soft: 'rgba(var(--color-warn-rgb), 0.12)', title: 'Récupération moyenne', advice: 'Reste sur tes meilleurs setups et coupe tôt si ça ne vient pas.' },
  rouge: { label: 'Zone rouge', c: 'var(--color-loss)', t: 'var(--pv-loss-light)', soft: 'rgba(var(--color-loss-rgb), 0.12)', title: 'Corps à plat aujourd’hui', advice: 'Journée à risque réduit : tes meilleurs setups seulement, taille divisée par 2.' },
}

export const HEART_UNSUPPORTED = 'Cœur en direct : disponible sur Chrome, ordinateur ou Android'

const fmtNum = (v: number, d = 1) => v.toFixed(d).replace('.', ',')
const fmtDur = (min: number) => `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`

type WhoopOk = Extract<WhoopState, { status: 'ok' }>

/** Les 4 tuiles WHOOP (VFC, FC au repos, sommeil, effort). Partagé avec le cockpit. */
export function whoopMetrics(w: WhoopOk, strainSub: string) {
  const rec = w.recovery
  const dash = '—'
  return [
    { icon: 'pulse', k: 'VFC', v: rec.hrvMs != null ? String(rec.hrvMs) : dash, u: rec.hrvMs != null ? 'ms' : '', sub: 'nuit dernière' },
    { icon: 'heart', k: 'FC AU REPOS', v: rec.restingHr != null ? String(rec.restingHr) : dash, u: rec.restingHr != null ? 'bpm' : '', sub: 'base de l’alerte stress' },
    { icon: 'moon', k: 'SOMMEIL', v: w.sleep?.durationMin != null ? fmtDur(w.sleep.durationMin) : dash, u: '', sub: w.sleep?.performance != null ? `Performance ${w.sleep.performance} %` : 'pas encore calculé' },
    { icon: 'bolt', k: 'EFFORT DU JOUR', v: w.strain != null ? fmtNum(w.strain) : dash, u: w.strain != null ? '/21' : '', sub: strainSub },
  ]
}

/** Pastille d'état du cœur en direct (texte et couleur). Partagé avec le cockpit. */
export function heartLook(status: HeartStatus, alertRaw: boolean) {
  const on = status === 'on'
  const busy = status === 'connecting'
  const c = busy ? 'var(--pv-gold-light)' : status === 'lost' ? 'var(--pv-warn-light)' : !on ? 'var(--pv-muted)' : alertRaw ? 'var(--pv-warn-light)' : 'var(--pv-gold)'
  const t = busy ? 'Connexion…' : status === 'lost' ? 'Connexion perdue' : status === 'unsupported' ? 'Indisponible ici' : !on ? 'Non connecté' : alertRaw ? 'Signal de stress' : 'Connecté'
  const halo = alertRaw ? 'rgba(var(--color-warn-rgb), 0.25)' : 'rgba(var(--pv-gold-rgb), 0.22)'
  return { on, busy, c, t, halo }
}

interface Props {
  /** Panneau du cockpit : titre masqué (le panneau a déjà le sien), gardé pour les lecteurs d'écran. */
  hideTitle?: boolean
  /** Pas de session aujourd'hui (week-end ou férié US). */
  restDay: boolean
  mounted: boolean
  pulseOn: boolean
  whoop: WhoopState
  /** Heure de la dernière lecture WHOOP (fuseau de la page). */
  syncedAt: string | null
  /** Ligne sous l'effort du jour (plus grosse activité du jour). */
  strainSub: string
  onWhoopDisconnect: () => void
  heart: BodyHeart
  /** Nom de l'étape du rituel que WHOOP coche (option « WHOOP la coche tout seul »), sinon null. */
  whoopRitualStep: string | null
}

/** Cœur en direct : état, mesures et actions (partagé avec le cockpit). */
export interface BodyHeart {
  status: HeartStatus
  hr: number
  series: number[]
  alertRaw: boolean
  threshold: number
  delta: number
  rest: number
  /** Repos donné par WHOOP aujourd'hui (sinon valeur par défaut). */
  restFromWhoop: boolean
  idleText: string
  onConnect: () => void
  onReconnect: () => void
  onDisconnect: () => void
  onCycleThreshold: () => void
}

/** Titre de la carte Corps (zone WHOOP du jour). Partagé avec le cockpit. */
export function bodyTitle(whoop: WhoopState, restDay: boolean) {
  const w = whoop.status === 'ok' ? whoop : null
  const rec = w?.recovery ?? null
  const zone = rec?.state === 'scored' ? rec.zone : null
  const z = zone ? ZONE[zone] : null
  return !w ? 'Corps'
    : rec?.state === 'pending' ? 'Recovery en cours de calcul'
      : z ? (restDay && zone === 'vert' ? 'Bien récupéré' : z.title) : 'Corps'
}

export default function BodyCard(p: Props) {
  const w = p.whoop.status === 'ok' ? p.whoop : null
  const title = bodyTitle(p.whoop, p.restDay)

  return (
    <CardFrame delay={200} id="pv-body">
      <div className={s.cardHead}>
        <div className={p.hideTitle ? s.srOnly : s.cardTitle}>
          <span className={s.label}>CORPS<span className={s.tag}>WHOOP</span></span>
          <h2 id="pv-body" className={s.h2}>{title}</h2>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          {w && p.syncedAt && <span className={s.pill}><Icon name="pulse" size={14} stroke="var(--color-cat-corps)" />Synchro WHOOP · {p.syncedAt}</span>}
          <span className={s.pill}><Icon name="lock" size={13} stroke="var(--pv-soft)" />Visible par toi seul</span>
          {w && <button type="button" className={s.underline} onClick={p.onWhoopDisconnect}>Déconnecter WHOOP</button>}
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'stretch', gap: 16 }}>
        {w ? <WhoopToday w={w} mounted={p.mounted} strainSub={p.strainSub} /> : <WhoopEmpty state={p.whoop.status} />}
        <HeartBox h={p.heart} pulseOn={p.pulseOn} />
      </div>
      <p className={s.note}>
        <Icon name="spark" size={14} stroke="var(--pv-gold)" style={{ flex: '0 0 auto', marginTop: 2 }} />
        Recovery à 33 % ou moins : prudence auto, risque divisé par 2.{p.whoopRitualStep ? ` Ta séance enregistrée par WHOOP coche l’étape « ${p.whoopRitualStep} » du rituel.` : ''}
      </p>
    </CardFrame>
  )
}

function WhoopEmpty({ state }: { state: WhoopState['status'] }) {
  const loading = state === 'loading'
  const down = state === 'unavailable'
  return (
    <div className={s.inset} style={{ flex: '2 1 420px', minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 12, padding: '18px 20px', borderRadius: 18 }}>
      {loading ? (
        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--pv-muted)' }} aria-busy="true">Lecture WHOOP…</p>
      ) : down ? (
        <p role="status" style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: 'var(--pv-text-2)' }}>WHOOP indisponible pour l’instant.</p>
      ) : (
        <>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: 'var(--pv-text-2)' }}>
            Connecte ton compte WHOOP : ta recovery, ton sommeil et ton effort du jour s’affichent ici.
          </p>
          {/* Navigation complète : la route vérifie l'admin puis part chez WHOOP. */}
          <a href="/api/admin/whoop/connect" className={s.btnSoft} style={{ alignSelf: 'flex-start', height: 46, padding: '0 18px', borderRadius: 14, fontSize: 14, textDecoration: 'none' }}>
            <Icon name="pulse" />Connecter WHOOP
          </a>
        </>
      )}
    </div>
  )
}

function WhoopToday({ w, mounted, strainSub }: { w: WhoopOk; mounted: boolean; strainSub: string }) {
  const rec = w.recovery
  const z = rec.state === 'scored' && rec.zone ? ZONE[rec.zone] : null
  const C = 2 * Math.PI * 52
  const metrics = whoopMetrics(w, strainSub)
  return (
    <>
      <div className={s.inset} style={{ flex: '1 1 290px', minWidth: 0, display: 'flex', alignItems: 'center', gap: 18, padding: '16px 18px', borderRadius: 18 }}>
        {z && rec.score != null ? (
          <>
            <div role="img" aria-label={`Recovery WHOOP : ${rec.score} %, ${z.label.toLowerCase()}`} style={{ position: 'relative', flex: '0 0 auto', width: 116, height: 116 }}>
              <svg aria-hidden="true" width="116" height="116" viewBox="0 0 124 124">
                <circle cx="62" cy="62" r="52" fill="none" stroke="var(--pv-line)" strokeWidth="9" />
                <circle className={s.ringArc} cx="62" cy="62" r="52" fill="none" stroke={z.c} strokeWidth="9" strokeLinecap="round"
                  strokeDasharray={`${(mounted ? (C * rec.score) / 100 : 0).toFixed(1)} ${C.toFixed(1)}`} transform="rotate(-90 62 62)"
                  style={{ transitionDuration: '1.3s', transitionDelay: '0.3s' }} />
              </svg>
              <div aria-hidden="true" style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ fontSize: 30, fontWeight: 600, lineHeight: 1, letterSpacing: '-0.03em', color: z.t }}>{rec.score}<span style={{ fontSize: 14 }}>%</span></span>
                <span className={s.clockCity} style={{ marginTop: 4, letterSpacing: '0.12em' }}>RECOVERY</span>
              </div>
            </div>
            <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 26, padding: '0 10px', borderRadius: 999, background: z.soft, color: z.t, fontSize: 12, fontWeight: 600 }}>
                  <span aria-hidden="true" className={s.dot} style={{ width: 7, height: 7, background: z.c }} />{z.label}
                </span>
                {rec.zone === 'rouge' && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', height: 26, padding: '0 10px', borderRadius: 999, border: '1px solid rgba(var(--color-loss-rgb), 0.45)', color: 'var(--pv-loss-light)', fontSize: 12 }}>
                    prudence auto · risque ÷ 2
                  </span>
                )}
              </div>
              <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5, color: 'var(--pv-text-2)' }}>{z.advice}</p>
              {rec.calibrating && <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5, color: 'var(--pv-muted)' }}>WHOOP est encore en calibrage : chiffres indicatifs.</p>}
            </div>
          </>
        ) : (
          <div role="status" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className={s.clockCity} style={{ fontSize: 10 }}>RECOVERY</span>
            <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: 'var(--pv-text-2)' }}>
              {rec.state === 'pending' ? 'Recovery en cours de calcul' : 'Recovery non calculée aujourd’hui'}
            </p>
            <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5, color: 'var(--pv-muted)' }}>
              {rec.state === 'pending' ? 'Elle s’affiche dès que WHOOP a fini d’analyser ta nuit.' : 'WHOOP n’a pas assez de données sur ta nuit.'}
            </p>
          </div>
        )}
      </div>

      <div style={{ flex: '1.1 1 330px', minWidth: 0, display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
        {metrics.map(m => (
          <div key={m.k} className={s.metric}>
            <span className={s.metricKey}><Icon name={m.icon} size={13} stroke="var(--color-cat-corps)" />{m.k}</span>
            <span className={s.metricVal}>{m.v}{m.u && <span style={{ marginLeft: 4, fontSize: 12, color: 'var(--pv-muted)' }}>{m.u}</span>}</span>
            <span style={{ fontSize: 12, lineHeight: 1.45, color: 'var(--pv-soft)' }}>{m.sub}</span>
          </div>
        ))}
      </div>
    </>
  )
}

function HeartBox({ h, pulseOn }: { h: BodyHeart; pulseOn: boolean }) {
  const on = h.status === 'on'
  const yOf = (v: number) => 120 - Math.max(40, Math.min(120, v))
  const series = h.series.length > 1 ? h.series : [h.hr, h.hr]
  const pts = series.map((v, i) => `${((i * 300) / (series.length - 1)).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ')
  const hrC = h.alertRaw ? 'var(--pv-warn-light)' : 'var(--pv-gold-light)'
  const { busy, c: stC, t: st, halo: stHalo } = heartLook(h.status, h.alertRaw)
  const btn = { alignSelf: 'flex-start' as const, height: 46, padding: '0 18px', borderRadius: 14, fontSize: 14 }

  return (
    <div className={`${s.hrBox} ${h.alertRaw ? s.hrBoxAlert : ''}`}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '6px 10px' }}>
        <span className={s.clockCity} style={{ fontSize: 10 }}>CŒUR EN DIRECT</span>
        <span role="status" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: stC }}>
          <span aria-hidden="true" className={s.pulse} style={{ width: 7, height: 7, background: stC, boxShadow: `0 0 0 ${on ? (pulseOn ? 6 : 2) : 0}px ${stHalo}` }} />{st}
        </span>
      </div>
      {on ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: '4px 12px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 6 }}>
              <span className={s.mono} style={{ fontSize: 40, fontWeight: 500, lineHeight: 1, letterSpacing: '-0.03em', color: hrC, transition: 'color 0.4s ease' }}>{h.hr}</span>
              <span style={{ fontSize: 13, color: 'var(--pv-muted)' }}>bpm</span>
            </span>
            <span style={{ paddingBottom: 4, fontSize: 12.5, color: 'var(--pv-soft)' }}>
              repos {h.rest}{h.restFromWhoop ? ' (WHOOP)' : ''} · {h.hr >= h.rest ? '+' : '−'}{Math.abs(h.hr - h.rest)}
            </span>
          </div>
          <div style={{ position: 'relative', height: 74 }}>
            <svg aria-hidden="true" width="100%" height="100%" viewBox="0 0 300 80" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0 }}>
              <polygon points={`${pts} 300,80 0,80`} fill={h.alertRaw ? 'rgba(var(--color-warn-rgb), 0.12)' : 'rgba(var(--pv-gold-rgb), 0.08)'} />
              <line x1="0" y1={yOf(h.threshold)} x2="300" y2={yOf(h.threshold)} stroke="rgba(var(--color-warn-rgb), 0.6)" strokeWidth="1" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
              <polyline points={pts} fill="none" stroke={hrC} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            <span aria-hidden="true" style={{ position: 'absolute', right: 0, top: `${((yOf(h.hr) / 80) * 100).toFixed(1)}%`, width: 9, height: 9, margin: '-4.5px -4.5px 0 0', borderRadius: '50%', background: hrC, boxShadow: `0 0 12px ${hrC}` }} />
            <span aria-hidden="true" className={s.mono} style={{ position: 'absolute', left: 0, top: `${((yOf(h.threshold) / 80) * 100).toFixed(1)}%`, transform: 'translateY(4px)', fontSize: 9.5, letterSpacing: '0.08em', color: 'var(--pv-warn-light)' }}>SEUIL {h.threshold} BPM</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <button type="button" className={s.chip} style={{ fontSize: 12.5, gap: 6 }} onClick={h.onCycleThreshold} aria-label={`Changer le seuil d’alerte, actuellement ${h.delta} bpm au-dessus du repos`}>
              <Icon name="bell" size={13} stroke="var(--pv-warn-light)" />Alerte à +{h.delta} bpm pendant 3 min
            </button>
            <button type="button" className={s.underline} onClick={h.onDisconnect}>Déconnecter</button>
          </div>
        </div>
      ) : h.status === 'unsupported' ? (
        <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, color: '#c4c4cc' }}>{HEART_UNSUPPORTED}.</p>
      ) : h.status === 'lost' ? (
        <div style={{ flex: '1 1 auto', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 12 }}>
          <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, color: '#c4c4cc' }}>Le bracelet ne répond plus. Vérifie que la diffusion de la fréquence cardiaque est toujours active dans l’app WHOOP.</p>
          <button type="button" className={s.btnSoft} style={btn} onClick={h.onReconnect}><Icon name="radio" />Reconnecter</button>
        </div>
      ) : (
        <div style={{ flex: '1 1 auto', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 12 }}>
          <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, color: '#c4c4cc' }}>
            {h.status === 'error' ? 'Bracelet introuvable ou connexion refusée. Réessaie, bracelet à proximité.' : h.idleText}
          </p>
          <button type="button" className={s.btnSoft} style={btn} onClick={h.onConnect} disabled={busy}>
            <Icon name="radio" />{busy ? 'Recherche du bracelet…' : 'Cœur en direct'}
          </button>
          <p style={{ margin: 0, fontSize: 12, lineHeight: 1.5, color: 'var(--pv-muted)' }}>Active la diffusion de la fréquence cardiaque dans l’app WHOOP. Chrome ou Edge, sur ordinateur et Android.</p>
        </div>
      )}
    </div>
  )
}
