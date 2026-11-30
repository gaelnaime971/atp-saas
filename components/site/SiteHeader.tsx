import Image from 'next/image'
import Link from 'next/link'
import { WHOP_URL } from './ui'

/** Bandeau « Nouveau » + en-tête collant (logo, sections, Connexion, Rejoindre). */
export default function SiteHeader() {
  return (
    <>
      <div className="site-topbar">
        <div className="site-topbar-in">
          <span className="site-new">NOUVEAU</span>
          <span>L&apos;espace Marchés est ouvert à tous les membres ÉLITE PRO.</span>
          <a href="#marches">Découvrir →</a>
        </div>
      </div>
      <header className="site-header">
        <div className="site-header-in">
          <a href="#top" aria-label="Alpha Trading Pro, retour en haut de page" style={{ display: 'flex', alignItems: 'center', flex: '0 0 auto' }}>
            {/* Logo blanc d'origine, assombri en CSS sur fond clair ; agrandi pour compenser ses marges transparentes. */}
            <Image src="/logo-atp-white.png" alt="Alpha Trading Pro" width={489} height={107} priority className="site-logo-dark" style={{ display: 'block', height: 36, width: 'auto', margin: '-7px 0 -7px -11px' }} />
          </a>
          <nav className="site-nav" aria-label="Sections du site">
            <a href="#marches">Marchés</a>
            <a href="#plateforme">Plateforme</a>
            <a href="#mental">Mental</a>
            <a href="#seminaire">Séminaire</a>
            <a href="#faq">FAQ</a>
          </nav>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18, flex: '0 0 auto' }}>
            <Link className="site-login site-hide-sm" href="/login">Connexion</Link>
            <a className="site-btn site-btn-gold site-btn-sm" href={WHOP_URL}>Rejoindre ÉLITE PRO</a>
          </div>
        </div>
      </header>
    </>
  )
}
