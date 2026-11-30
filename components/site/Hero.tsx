import { ArrowIcon, Mark, PlayIcon, Star, WHOP_URL } from './ui'

/** Héros : texte qui sort du flou au chargement, surlignage or, chiffres clés. */
export default function Hero() {
  return (
    <section className="site-hero">
      <div aria-hidden="true" className="site-dots" />
      <div className="site-hero-in">
        <p className="site-kicker site-rise"><span aria-hidden="true" className="site-kicker-dot" />ALPHA TRADING PRO · DEPUIS 2024</p>
        <h1 className="site-h1 site-rise site-d1">
          Ton PnL ne dit pas tout.<br />Deviens un <Mark animated>meilleur trader</Mark>.
        </h1>
        <p className="site-hero-lead site-rise site-d2">
          Des lives de trading chaque jour, un dashboard qui lit tes sessions, l&apos;espace Marchés pour préparer ta journée et un vrai travail mental avec une coach en neurosciences. Tout est dans ÉLITE PRO.
        </p>
        <div className="site-ctas site-rise site-d3">
          <a className="site-btn site-btn-gold site-btn-shadow" href={WHOP_URL}>Rejoindre ÉLITE PRO<ArrowIcon /></a>
          <a className="site-btn site-btn-light" href="#video">
            <span aria-hidden="true" className="site-play-dot"><PlayIcon size={12} color="var(--site-bg)" /></span>Voir la vidéo
          </a>
        </div>
        <div className="site-stats site-rise site-d4">
          <div className="site-stat">
            <span className="site-stat-v">1&nbsp;200+</span>
            <span className="site-stat-l">traders dans la communauté</span>
          </div>
          <div className="site-sep" aria-hidden="true" />
          <div className="site-stat">
            <span className="site-stat-v">5.0<span aria-hidden="true" style={{ display: 'flex', gap: 2 }}><Star /><Star /><Star /><Star /><Star /></span></span>
            <span className="site-stat-l">note moyenne sur 19 avis</span>
          </div>
          <div className="site-sep" aria-hidden="true" />
          <div className="site-stat">
            <span className="site-stat-v">Chaque jour</span>
            <span className="site-stat-l">trading en live sur NQ et YM</span>
          </div>
        </div>
      </div>
    </section>
  )
}
