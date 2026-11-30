import Image from 'next/image'
import { Eyebrow } from './ui'

const PILLS = ['Ingénieur financier', 'Ex-banque d’investissement', 'Ex-hedge fund', 'En live chaque jour']

export default function BioSection() {
  return (
    <section id="gael" className="site-bio">
      <div className="site-wrap site-bio-row">
        <figure className="site-portrait">
          <div className="site-portrait-frame">
            <Image src="/landing/gael-portrait.jpg" alt="Gaël, fondateur d’Alpha Trading Pro" fill sizes="(max-width: 520px) 100vw, 440px" />
          </div>
        </figure>
        <div className="site-bio-txt">
          <Eyebrow>QUI EST DERRIÈRE ATP</Eyebrow>
          <h2 className="site-bio-h">Un trader de salle des marchés. <span style={{ color: 'var(--site-gold-text)' }}>Pas un gourou.</span></h2>
          <p className="site-bio-p">Ingénieur financier de formation, Gaël a été trader en banque d’investissement puis en hedge fund, à Paris et au Luxembourg. Aujourd’hui indépendant et installé en Guadeloupe, il trade les futures NQ et YM tous les jours, en live, devant la communauté.</p>
          <p className="site-bio-p">Pourquoi «&nbsp;Alpha&nbsp;»&nbsp;? En salle des marchés, l’alpha mesure la performance qu’un gérant crée au-delà du marché. Ici, c’est la tienne qu’on travaille.</p>
          <div className="site-pills" style={{ marginTop: 4 }}>{PILLS.map(p => <span key={p} className="site-pill">{p}</span>)}</div>
        </div>
      </div>
    </section>
  )
}
