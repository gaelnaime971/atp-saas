'use client'

import type { DiffusionState } from '@/lib/productivity/score'
import { DEMO_CHANNELS, DEMO_DIFF_LINKS, type DemoChannel } from '@/lib/productivity/demo'
import { CardFrame, Icon, Toast } from './parts'
import s from './productivity.module.css'

type K = DemoChannel['k']

export const LAB: Record<DiffusionState, string> = {
  todo: 'À faire', later: 'Après le live', ready: 'Prêt à publier', prog: 'Programmé', pub: 'Publié',
}

/** État suivant d'un canal (clic sur son bouton). */
export const nextChanState = (c: DemoChannel, st: DiffusionState) => c.cycle[(c.cycle.indexOf(st) + 1) % c.cycle.length]

/** Couleurs du bouton d'état d'un canal. Partagé avec le cockpit. */
export function chanLook(st: DiffusionState) {
  return st === 'pub' ? { bg: 'var(--pv-gold)', bd: 'var(--pv-gold)', fg: 'var(--pv-ink)' }
    : st === 'prog' ? { bg: 'rgba(var(--pv-gold-rgb), 0.12)', bd: 'rgba(var(--pv-gold-rgb), 0.5)', fg: 'var(--pv-gold-light)' }
      : st === 'ready' ? { bg: 'transparent', bd: 'rgba(var(--pv-gold-rgb), 0.55)', fg: 'var(--pv-gold-light)' }
        : { bg: 'transparent', bd: 'var(--pv-line-3)', fg: st === 'later' ? 'var(--pv-soft)' : 'var(--pv-text-2)' }
}

interface Props {
  weekIdx: number // lundi = 0
  /** Publié ou non, chaque jour passé de la semaine (lundi → hier). */
  pastPub: Record<K, boolean[]>
  diff: Record<K, DiffusionState>
  pubAt: Partial<Record<K, string>>
  sessionDone: boolean
  onCycle: (k: K, next: DiffusionState) => void
  onDrafts: () => void
  onLink: (label: string) => void
  toast: string | null
}

export default function DiffusionCard(p: Props) {
  const pubN = DEMO_CHANNELS.filter(c => p.diff[c.k] === 'pub').length
  const sugg = pubN === 3
    ? { t: 'Les 3 canaux sont à jour. Demain : programme un réel « routine du trader » pour 18:00.', btn: false }
    : p.sessionDone
      ? { t: 'Ta session est terminée : prépare le récap Discord et le thread X du trade YM, prêts à valider.', btn: p.diff.dc !== 'pub' || p.diff.x !== 'pub' }
      : { t: 'Après le live, ton récap Discord et un thread X se préparent tout seuls, à valider en un clic.', btn: false }

  return (
    <CardFrame delay={480} flex="1 1 300px" id="pv-diff" style={{ gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <div className={s.cardTitle}>
          <span className={s.label}>DIFFUSION</span>
          <h2 id="pv-diff" className={s.h2}>Publier aujourd’hui</h2>
        </div>
        <span className={s.goldNum}>{pubN}/3 publiés</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {DEMO_CHANNELS.map(c => {
          const st = p.diff[c.k]
          const nxt = nextChanState(c, st)
          const sty = chanLook(st)
          const dots = [
            // Lundi → dimanche : jours passés (enregistrés), aujourd'hui, jours à venir.
            ...Array.from({ length: Math.min(p.weekIdx, 6) }, (_, i) => !!p.pastPub[c.k][i]).map(v => ({ bg: v ? 'var(--pv-gold)' : 'transparent', bd: v ? 'var(--pv-gold)' : 'var(--pv-dim)' })),
            { bg: st === 'pub' ? 'var(--pv-gold)' : 'transparent', bd: 'var(--pv-gold-light)' },
            ...Array.from({ length: 6 - Math.min(p.weekIdx, 6) }, () => ({ bg: 'transparent', bd: '#232328' })),
          ]
          return (
            <div key={c.k} className={s.listRow}>
              <span aria-hidden="true" className={s.chanIcon} style={{ color: 'var(--color-cat-contenu)' }}><Icon name={c.icon} size={18} /></span>
              <div style={{ flex: '1 1 100px', minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: 14.5, fontWeight: 600 }}>{c.name}</p>
                <p style={{ margin: 0, fontSize: 12, color: 'var(--pv-muted)' }}>{c.what}</p>
                <div aria-hidden="true" style={{ display: 'flex', gap: 5, marginTop: 7 }}>
                  {dots.map((d, i) => <span key={i} style={{ width: 8, height: 8, boxSizing: 'border-box', borderRadius: '50%', background: d.bg, border: `1.5px solid ${d.bd}` }} />)}
                </div>
              </div>
              <button
                type="button" className={s.stateBtn} onClick={() => p.onCycle(c.k, nxt)}
                aria-label={`${c.name} : ${LAB[st]}. Passer à : ${LAB[nxt]}`}
                style={{ background: sty.bg, border: `1px solid ${sty.bd}`, color: sty.fg }}
              >
                {st === 'pub' && <Icon name="check" size={13} width={2.6} />}
                {st === 'pub' ? `Publié ${p.pubAt[c.k] ?? ''}`.trim() : LAB[st]}
              </button>
            </div>
          )
        })}
      </div>
      <div className={s.inset} style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '14px 16px', borderRadius: 14, borderColor: 'var(--pv-line-2)' }}>
        <p style={{ margin: 0, display: 'flex', gap: 10, fontSize: 13, lineHeight: 1.55, color: '#c4c4cc' }}>
          <Icon name="spark" size={16} stroke="var(--pv-gold)" style={{ flex: '0 0 auto', marginTop: 2 }} />{sugg.t}
        </p>
        {sugg.btn && <button type="button" className={s.btnSoft} style={{ alignSelf: 'flex-start' }} onClick={p.onDrafts}>Préparer les brouillons</button>}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {DEMO_DIFF_LINKS.map(l => (
          <button key={l} type="button" className={s.linkBtn} onClick={() => p.onLink(l)}>{l}<Icon name="ext" size={12} /></button>
        ))}
      </div>
      {p.toast && <Toast text={p.toast} icon={false} />}
    </CardFrame>
  )
}
