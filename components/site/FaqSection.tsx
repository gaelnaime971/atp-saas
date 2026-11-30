import { Eyebrow } from './ui'

const COLS: { q: string; a: string; open?: boolean }[][] = [
  [
    { q: 'Qu’est-ce qu’il y a dans ÉLITE PRO ?', open: true, a: 'Les lives de trading quotidiens, le Discord, le dashboard complet (ATP Score, journal, analyses IA), l’espace Marchés, les ateliers mentaux avec leurs replays, le contenu crypto et forex et les formations vidéo.' },
    { q: 'Comment j’accède à mon espace ?', a: 'Tu rejoins ÉLITE PRO sur Whop, puis tu te connectes sur le site avec ton compte Whop. Ton espace se crée tout seul à la première connexion.' },
    { q: 'Sur quels marchés se font les lives ?', a: 'Sur les futures américains : le Nasdaq (NQ) et le Dow Jones (YM).' },
    { q: 'Je trade en prop firm, ça me sert ?', a: 'Oui. Le dashboard a un espace Prop Firm pour suivre tes comptes et tes payouts, à côté de ton journal et de ton ATP Score.' },
  ],
  [
    { q: 'C’est quoi, l’espace Marchés ?', open: true, a: 'La préparation de ta journée : calendrier économique en heure de Paris, banques centrales, positionnement COT, sentiment de risque, sessions et horaires. Avec des fenêtres ATP pour rester à plat autour des annonces fortes.' },
    { q: 'Vous donnez des signaux ou des conseils en investissement ?', a: 'Non. ATP est une communauté de formation et un outil d’analyse : tu prends tes décisions toi-même. Le trading comporte un risque de perte en capital.' },
    { q: 'Et un accompagnement individuel ?', a: 'C’est ATP ULTRA, l’accompagnement de Gaël, sur candidature. Écris-lui sur le Discord pour en parler.' },
    { q: 'Le séminaire est compris dans l’abonnement ?', a: 'Non, il se réserve à part et il est ouvert à tous, après un appel avec Gaël. Prochaine édition : Koh Samui, du 10 au 16 mai 2027.' },
  ],
]

const Plus = () => (
  <span className="site-plus" aria-hidden="true">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--site-ink)" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
  </span>
)

export default function FaqSection() {
  return (
    <section id="faq" className="site-section">
      <div className="site-wrap" style={{ display: 'flex', flexDirection: 'column', gap: 48 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <Eyebrow>FAQ</Eyebrow>
          <h2 className="site-h2">Les questions qu’on nous pose.</h2>
        </div>
        <div className="site-faq-grid">
          {COLS.map((col, k) => (
            <div key={k} className="site-faq-col">
              {col.map(item => (
                <details key={item.q} open={item.open}>
                  <summary><span>{item.q}</span><Plus /></summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
