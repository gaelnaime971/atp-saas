'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import { PlayIcon } from './ui'

/**
 * Carte vidéo du héros : capture de l'espace Marchés + bouton lecture.
 * Au clic, la vidéo de lancement se lance dans la carte, avec les
 * contrôles (rien n'est chargé avant : preload="none").
 */
export default function HeroVideo() {
  const [playing, setPlaying] = useState(false)
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (playing) ref.current?.play().catch(() => { /* lecture bloquée : les contrôles restent */ })
  }, [playing])

  return (
    <section id="video" className="site-video-sec" aria-label="Vidéo de lancement de l'espace Marchés">
      <div className="site-video-frame">
        {playing ? (
          <video ref={ref} className="site-video-media" src="/landing/lancement-marches.mp4" preload="none" playsInline controls
            poster="/landing/marches/marches-vue-ensemble.webp" aria-label="Vidéo de lancement de l'espace Marchés" />
        ) : (
          <>
            <Image src="/landing/marches/marches-vue-ensemble.webp" alt="L'espace Marchés du dashboard ATP : briefing du jour, sentiment de risque, banques centrales et sessions"
              width={1172} height={776} sizes="(max-width: 1224px) 100vw, 1176px" className="site-video-media" />
            <div className="site-video-overlay">
              <button type="button" className="site-video-play" aria-label="Lire la vidéo de lancement de l'espace Marchés" onClick={() => setPlaying(true)}>
                <PlayIcon size={30} />
              </button>
            </div>
            <div className="site-video-label"><span aria-hidden="true" className="site-gold-dot" />VIDÉO · L&apos;ESPACE MARCHÉS EN 55 S</div>
          </>
        )}
      </div>
    </section>
  )
}
