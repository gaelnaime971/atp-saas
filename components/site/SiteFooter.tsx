import Image from 'next/image'
import Link from 'next/link'
import { CFTC_SOURCE, CFTC_URL, FRED_NOTICE, FRED_TERMS_URL } from '@/lib/market/catalog'
import { WHOP_URL } from './ui'

/** Pied de page ; mentions des sources quand le bandeau Agenda affiche leurs données. */
export default function SiteFooter({ usesFred, usesCftc }: { usesFred: boolean; usesCftc: boolean }) {
  return (
    <footer className="site-footer">
      <div className="site-wrap" style={{ display: 'flex', flexDirection: 'column', gap: 40 }}>
        <div className="site-footer-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Image src="/logo-atp-white.png" alt="Alpha Trading Pro" width={489} height={107} className="site-logo-dark" style={{ display: 'block', height: 36, width: 'auto', alignSelf: 'flex-start', margin: '-7px 0 -7px -11px' }} />
            <p style={{ fontSize: 15, lineHeight: 1.6, color: 'var(--site-text-2)' }}>La communauté de traders d’Alpha Trading Pro. Lives quotidiens, dashboard, marchés et mental.</p>
          </div>
          <nav aria-label="Plateforme">
            <span className="site-footer-k">PLATEFORME</span>
            <a href="#plateforme">Dashboard</a>
            <a href="#marches">Espace Marchés</a>
            <a href="#mental">Mental</a>
            {/* Page HTML statique (rewrite) : lien classique, sans préchargement de Next. */}
            <a href="/koh-samui">Séminaire Koh Samui</a>
          </nav>
          <nav aria-label="Compte">
            <span className="site-footer-k">COMPTE</span>
            <Link href="/login">Connexion</Link>
            <a href={WHOP_URL}>Rejoindre ÉLITE PRO</a>
          </nav>
          <nav aria-label="Informations légales">
            <span className="site-footer-k">LÉGAL</span>
            <Link href="/cgu">CGU</Link>
            <Link href="/mentions-legales">Mentions légales</Link>
            <Link href="/paiement">CGV</Link>
          </nav>
        </div>
        <p className="site-footer-legal">Alpha Trading Pro propose de la formation et des outils d’analyse. Les lives, contenus et données présentés ne constituent pas un conseil en investissement. Le trading de contrats à terme et de produits à effet de levier comporte un risque élevé de perte en capital. Les performances passées ne préjugent pas des performances futures.</p>
        {(usesFred || usesCftc) && (
          <div className="site-footer-src" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <p>
              Agenda ATP : heures de Paris ; publications officielles US{usesFred ? ' (dates via FRED)' : ''}, calendriers de la Fed, de la BCE et de la BoJ
              {usesFred ? ' ; sentiment de risque ATP calculé à partir de séries FRED' : ''}
              {usesCftc ? <> ; positionnement : <a href={CFTC_URL} target="_blank" rel="noopener noreferrer">{CFTC_SOURCE}</a></> : null}.
            </p>
            {usesFred && (
              <p>
                {FRED_NOTICE}{' '}
                <a href={FRED_TERMS_URL} target="_blank" rel="noopener noreferrer">Conditions d’utilisation de l’API FRED®</a>
              </p>
            )}
          </div>
        )}
        <div className="site-footer-bottom">
          <span>© 2026 Alpha Trading Pro</span>
          <span>Fait en Guadeloupe</span>
        </div>
      </div>
    </footer>
  )
}
