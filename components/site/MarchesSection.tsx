'use client'

import Image from 'next/image'
import { useState } from 'react'
import { Eyebrow, Mark } from './ui'

const TABS = [
  { t: 'Vue d’ensemble', d: 'Le briefing du jour, les prochaines annonces fortes et l’état des sessions.',
    src: '/landing/marches/marches-vue-ensemble.webp', w: 1172, h: 776, alt: 'Vue d’ensemble de l’espace Marchés' },
  { t: 'Calendrier éco', d: 'En heure de Paris, avec une fenêtre ATP de ±15 min autour de chaque annonce forte.',
    src: '/landing/marches/marches-calendrier.webp', w: 1180, h: 630, alt: 'Calendrier économique avec les fenêtres ATP autour des annonces fortes' },
  { t: 'Positionnement COT', d: 'Le rapport de la CFTC lu pour toi sur NQ, ES, YM et ZN, avec le percentile sur 3 ans.',
    src: '/landing/marches/marches-cot.webp', w: 1300, h: 580, alt: 'Positionnement COT des institutionnels, spéculateurs et banques sur NQ, ES, YM et ZN' },
  { t: 'Sentiment de risque', d: 'Un score de 0 à 100 : aversion sous 40, neutre de 40 à 60, appétit au-dessus.',
    src: '/landing/marches/marches-sentiment.webp', w: 600, h: 550, alt: 'Jauge du sentiment de risque à 28 sur 100, en aversion au risque' },
  { t: 'Sur ton téléphone', d: 'Le même espace dans ta poche, pour préparer ta journée où que tu sois.',
    src: '/landing/marches/marches-mobile.webp', w: 1060, h: 770, alt: 'L’espace Marchés sur trois écrans de téléphone' },
]

/** Section « Espace Marchés » : 5 onglets, une capture par onglet. */
export default function MarchesSection() {
  const [active, setActive] = useState(0)
  return (
    <section id="marches" className="site-section">
      <div className="site-wrap site-stack">
        <div className="site-head">
          <Eyebrow>NOUVEAU · ESPACE MARCHÉS</Eyebrow>
          <h2 className="site-h2">Tout ce qui compte avant l’ouverture, <Mark>au même endroit</Mark>.</h2>
          <p className="site-lead">
            Calendrier économique, banques centrales, positionnement des gros acteurs, sentiment de risque, sessions et horaires&nbsp;: l’espace Marchés rassemble les données officielles et te dit quand rester à plat.
          </p>
        </div>
        <div className="site-tabs-row">
          <div className="site-tabs" role="group" aria-label="Pages de l’espace Marchés">
            {TABS.map((tab, i) => (
              <button key={tab.t} type="button" className="site-tab" aria-pressed={active === i} onClick={() => setActive(i)}>
                <span className="site-tab-num">{String(i + 1).padStart(2, '0')}</span>
                <span className="site-tab-txt">
                  <span className="site-tab-t">{tab.t}</span>
                  <span className="site-tab-d">{tab.d}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="site-shot-col">
            <div className="site-shot-frame">
              <div className="site-shot">
                {TABS.map((tab, i) => (
                  <Image key={tab.src} src={tab.src} alt={tab.alt} fill sizes="(max-width: 960px) 100vw, 760px" hidden={active !== i} />
                ))}
              </div>
            </div>
            <p className="site-sources">SOURCES OFFICIELLES · FED · BCE · CFTC · BLS · BEA · TRÉSOR US</p>
          </div>
        </div>
      </div>
    </section>
  )
}
