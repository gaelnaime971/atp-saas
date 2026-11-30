import type { ReactNode } from 'react'
import { Eyebrow, Orb } from './ui'

const icon = (d: ReactNode) => (
  <span aria-hidden="true" className="site-feat-ic">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--site-gold)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
  </span>
)

const FEATS = [
  { ic: icon(<path d="M3 12h4l3-7 4 14 3-7h4" />), t: 'Des ateliers avec une coach en neurosciences', d: 'Discipline, gestion des pertes, confiance : du concret, en live avec la communauté.' },
  { ic: icon(<><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1" /><path d="M3.5 4v4.5H8" /><path d="M10.5 9.2l4.3 2.8-4.3 2.8z" /></>), t: 'Tous les replays dans ton espace', d: 'Tu revois chaque atelier quand tu veux, autant de fois que tu veux.' },
  { ic: icon(<><path d="M4 16.5a8 8 0 1 1 16 0" /><path d="M12 16.5l4.2-5" /><path d="M12 16.5h0" /></>), t: 'Le tilt repéré par ton dashboard', d: 'L’analyse IA voit quand ta taille de position grimpe après des pertes, et te le dit.' },
]

export default function MentalSection() {
  return (
    <section id="mental" className="site-section site-dark">
      <div className="site-wrap site-split">
        <div className="site-mental-txt">
          <Eyebrow>MENTAL · NEUROSCIENCES</Eyebrow>
          <h2 className="site-h2">Le trading, c’est <span style={{ color: 'var(--site-gold)' }}>80&nbsp;% mental</span>.</h2>
          <p className="site-on-dark-lead">Ta technique ne sert à rien si tu coupes tes gains trop tôt ou si tu doubles ta taille après deux pertes. Avec une coach en neurosciences, tu travailles ce qui se passe dans ta tête pendant que tu trades.</p>
          <ul className="site-feats">
            {FEATS.map(f => (
              <li key={f.t} className="site-feat">
                {f.ic}
                <span className="site-feat-txt">
                  <span className="site-feat-t">{f.t}</span>
                  <span className="site-feat-d">{f.d}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="site-mental-card-col">
          <div className="site-mental-card">
            <div className="site-mental-top">
              <span>ANALYSE IA · PSYCHOLOGIE &amp; MENTAL</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span aria-hidden="true" className="site-gold-dot" />DASHBOARD ATP</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', padding: '6px 0' }}>
              <Orb size={240} id="siteOrbCore" />
            </div>
            <div className="site-insight">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <span className="site-mono" style={{ fontSize: 11, letterSpacing: '0.14em', color: 'var(--site-on-dark-2)' }}>INSIGHT IA</span>
                <span className="site-tilt">Tilt détecté</span>
              </div>
              <p style={{ fontSize: 17, lineHeight: 1.5, color: 'var(--site-on-dark)' }}>Après 2 pertes d’affilée, ta taille de position grimpe de 40&nbsp;%. Pause de 15&nbsp;min recommandée.</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--site-on-dark-3)' }}>
                  <span>Niveau de tilt</span><span className="site-mono" style={{ fontWeight: 600, color: 'var(--site-alert)' }}>72/100</span>
                </div>
                <div className="site-bar"><div /></div>
              </div>
            </div>
            <div className="site-soon">
              <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span className="site-mono" style={{ fontSize: 11, letterSpacing: '0.14em', color: 'var(--site-gold)' }}>BIENTÔT · EN PRÉPARATION</span>
                <span style={{ fontSize: 16, fontWeight: 600 }}>Jarvis, ton coach vocal pendant tes sessions</span>
              </span>
              <svg width="44" height="24" viewBox="0 0 44 24" fill="none" stroke="var(--site-gold)" strokeWidth="2" strokeLinecap="round" aria-hidden="true" style={{ flex: '0 0 auto' }}><path d="M8 9v6M14 5v14M20 9v6M26 6v12M32 10v4M38 8v8" /></svg>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
