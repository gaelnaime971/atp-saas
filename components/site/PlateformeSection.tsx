import Image from 'next/image'
import { Eyebrow, Mark } from './ui'

const CHIPS = ['Routine pré-marché', 'Saisie de session', 'Mon cahier', 'Stats & performance', 'Backtest', 'Calculateur de risque', 'Prop Firm & payouts', 'Assistant trader', 'Bilan 2027']

// Captures d'origine du site (transparentes) ; fond de carte = fond des captures de la maquette.
const CARDS = [
  { h: 'Calendrier P&L', p: 'Chaque jour en vert ou en rouge, le total de chaque semaine et ton meilleur jour en évidence.',
    src: '/landing/07-calendrier-pnl.webp', w: 3200, h2: 1926, alt: 'Calendrier P&L mensuel avec le total par semaine et le meilleur jour' },
  { h: 'ATP Score', p: 'Une note sur 100 calculée sur 7 axes : win rate, profit factor, R:R, risque, plan, régularité et préparation.',
    src: '/landing/10-atp-score.webp', w: 3200, h2: 2680, alt: 'ATP Score : profil du trader sur un radar et note sur 100' },
  { h: 'Analyses IA', p: 'Ce qui marche, ce qu’il faut corriger, et le tilt dès qu’il apparaît : l’IA lit tes sessions pour toi.',
    src: '/landing/09-analyses-ia.webp', w: 3200, h2: 1866, alt: 'Analyses IA : performance et discipline, marché et setup, niveau de tilt' },
]

export default function PlateformeSection() {
  return (
    <section id="plateforme" className="site-section site-cream">
      <div className="site-wrap site-stack">
        <div className="site-head">
          <Eyebrow>TA PLATEFORME</Eyebrow>
          <h2 className="site-h2">Ton dashboard voit ce que ton PnL <Mark>ne montre pas</Mark>.</h2>
          <p className="site-lead">Chaque session que tu enregistres nourrit ton score, ton calendrier et les analyses de l’IA. Tu vois enfin pourquoi tu gagnes, et pourquoi tu perds.</p>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="site-dash">
            <div className="site-dash-txt">
              <span className="site-tag">DASHBOARD</span>
              <h3 className="site-h3">Tout ton trading sur un seul écran.</h3>
              <p className="site-p">P&amp;L, win rate, profit factor, ATP Score, comptes prop firm&nbsp;: ton tableau de bord se met à jour à chaque session enregistrée.</p>
              <span className="site-small-tag">ET AUSSI DANS TON ESPACE</span>
              <div className="site-chips">{CHIPS.map(c => <span key={c} className="site-chip">{c}</span>)}</div>
            </div>
            <div className="site-dash-img">
              <Image src="/landing/01-dashboard.webp" alt="Le dashboard ATP : P&L, calendrier, ATP Score, analyses IA et suivi prop firm"
                width={3200} height={2022} sizes="(max-width: 960px) 100vw, 760px" />
            </div>
          </div>
          <div className="site-cards">
            {CARDS.map(c => (
              <article key={c.h} className="site-card">
                <div className="site-card-txt">
                  <h3 className="site-card-h">{c.h}</h3>
                  <p className="site-card-p">{c.p}</p>
                </div>
                <div className="site-card-img">
                  <Image src={c.src} alt={c.alt} fill sizes="(max-width: 700px) 100vw, 400px" />
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
