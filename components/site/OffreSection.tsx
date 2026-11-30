import Image from 'next/image'
import Link from 'next/link'
import { ArrowIcon, CheckIcon, Eyebrow, Mark, WHOP_URL } from './ui'

const INCLUDED = [
  { t: 'Dashboard complet', d: 'ATP Score, journal, calendrier P&L, analyses IA.' },
  { t: 'Espace Marchés', d: 'Calendrier éco, banques centrales, COT, sentiment de risque.', isNew: true },
  { t: 'Lives trading quotidiens', d: 'Gaël trade en direct sur NQ et YM, tu vois chaque décision.' },
  { t: 'Discord exclusif', d: 'La communauté ATP, les annonces et l’entraide entre traders.' },
  { t: 'Coaching neurosciences', d: 'Les ateliers mentaux et tous leurs replays.' },
  { t: 'Contenu crypto + forex', d: 'En complément des lives sur les futures US.' },
  { t: 'Formations vidéo', d: 'Le contenu pédagogique, à ton rythme.' },
]

/** L'offre ÉLITE PRO : aucun prix affiché, formules sur Whop. */
export default function OffreSection() {
  return (
    <section id="offre" className="site-section">
      <div className="site-wrap" style={{ display: 'flex', flexDirection: 'column', gap: 48 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, textAlign: 'center' }}>
          <Eyebrow center>L’OFFRE</Eyebrow>
          <h2 className="site-h2">Tout ATP dans <Mark>un seul abonnement</Mark>.</h2>
          <p className="site-lead" style={{ maxWidth: 640 }}>Mensuel, 6 mois ou 1 an&nbsp;: tu choisis ta formule sur Whop, et l’accès est le même.</p>
        </div>
        <div className="site-offer">
          <div className="site-offer-dark">
            <Image src="/logo-atp-white.png" alt="Alpha Trading Pro" width={489} height={107} style={{ display: 'block', height: 33, width: 'auto', alignSelf: 'flex-start', margin: '-6px 0 -7px -10px' }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <span className="site-mono" style={{ fontSize: 12, letterSpacing: '0.14em', color: 'var(--site-gold)' }}>ABONNEMENT</span>
              <h3 style={{ fontSize: 52, lineHeight: 1.02, letterSpacing: '-0.035em', fontWeight: 700 }}>ÉLITE PRO</h3>
            </div>
            <p style={{ fontSize: 17, lineHeight: 1.6, color: 'var(--site-on-dark-2)' }}>Les lives, le Discord, le dashboard, l’espace Marchés et le travail mental. Une seule offre, tout compris.</p>
            <a className="site-btn site-btn-gold" href={WHOP_URL} style={{ alignSelf: 'flex-start', padding: '0 24px' }}>Voir les formules<ArrowIcon /></a>
            <p className="site-offer-note" style={{ fontSize: 13, lineHeight: 1.55, color: 'var(--site-on-dark-muted)' }}>
              Abonnement géré sur Whop. Déjà membre&nbsp;? <Link href="/login">Connecte-toi avec ton compte Whop</Link>.
            </p>
          </div>
          <div className="site-offer-list">
            <span className="site-tag">TOUT EST INCLUS</span>
            <ul className="site-incl">
              {INCLUDED.map(i => (
                <li key={i.t}>
                  <span aria-hidden="true" className="site-check"><CheckIcon /></span>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span className="site-incl-t">{i.t}{i.isNew && <span className="site-badge-new">NOUVEAU</span>}</span>
                    <span className="site-incl-d">{i.d}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
