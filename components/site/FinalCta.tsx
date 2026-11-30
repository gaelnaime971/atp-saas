import { ArrowIcon, Eyebrow, Orb, WHOP_URL } from './ui'

export default function FinalCta() {
  return (
    <section className="site-final">
      <div className="site-final-in">
        <Orb size={150} id="siteOrbCoreCta" strokeWidth={1.4} coreRadius={50} withOuter={false} />
        <Eyebrow center onDark>ÉLITE PRO</Eyebrow>
        <h2 className="site-h2">Rejoins les 1&nbsp;200+ traders d’ATP.</h2>
        <p style={{ maxWidth: 620, fontSize: 'clamp(17px, 1.35vw, 19px)', lineHeight: 1.6, color: 'var(--site-on-dark-2)' }}>
          Lives quotidiens, dashboard, espace Marchés et travail mental, dans un seul abonnement.
        </p>
        <div className="site-ctas" style={{ marginTop: 8 }}>
          <a className="site-btn site-btn-gold" href={WHOP_URL}>Rejoindre ÉLITE PRO<ArrowIcon /></a>
          <a className="site-btn site-btn-ghost" href="#faq">Lire la FAQ</a>
        </div>
      </div>
    </section>
  )
}
