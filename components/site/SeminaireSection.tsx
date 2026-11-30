import { ArrowIcon, Eyebrow, Mark } from './ui'
import ReelCard from './ReelCard'

const ic = (d: React.ReactNode) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--site-gold-text)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
)

const REELS = [
  { src: '/landing/seminaire-journee.mp4', title: 'Une journée au séminaire' },
  { src: '/landing/seminaire-routine-julien.mp4', title: 'La routine de Julien' },
  { src: '/landing/seminaire-trader-20-ans.mp4', title: 'Témoignage d’un participant' },
]

export default function SeminaireSection() {
  return (
    <section id="seminaire" className="site-section site-cream">
      <div className="site-wrap site-split">
        <div className="site-sem-txt">
          <Eyebrow>SÉMINAIRE · PROCHAINE ÉDITION</Eyebrow>
          <h2 className="site-h2">Une semaine de trading <Mark>à Koh Samui</Mark>.</h2>
          <p className="site-bio-p">Du 10 au 16 mai 2027, en Thaïlande&nbsp;: trading en live, coaching mental et session asiatique, avec Gaël. Logement, repas et activités compris, seul ton vol reste à ta charge.</p>
          <ul className="site-pills" style={{ gap: 10 }}>
            <li className="site-pill" style={{ padding: '9px 14px' }}>{ic(<><rect x="3.5" y="5" width="17" height="15" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>)}10 → 16 mai 2027</li>
            <li className="site-pill" style={{ padding: '9px 14px' }}>{ic(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.9.7 3.1 2.4 3.5 5.2" /></>)}10 places</li>
            <li className="site-pill" style={{ padding: '9px 14px' }}>{ic(<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />)}Sur candidature</li>
          </ul>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '14px 20px', marginTop: 6 }}>
            {/* Page HTML statique (rewrite) : lien classique, sans préchargement de Next (404 sinon). */}
            <a className="site-btn site-btn-ink" href="/koh-samui">Découvrir le séminaire<ArrowIcon color="var(--site-bg)" /></a>
            <span style={{ fontSize: 14, color: 'var(--site-text-2)' }}>Ouvert à tous, après un appel avec Gaël.</span>
          </div>
        </div>
        <div className="site-sem-media">
          <span className="site-mono" style={{ fontSize: 12, letterSpacing: '0.12em', color: 'var(--site-text-2)' }}>EN IMAGES · LA DERNIÈRE ÉDITION, EN GUADELOUPE</span>
          <div className="site-reels">{REELS.map(r => <ReelCard key={r.src} {...r} />)}</div>
        </div>
      </div>
    </section>
  )
}
