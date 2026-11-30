'use client'

import { useEffect, useRef, useState } from 'react'
import { PlayIcon } from './ui'

/** Reel du séminaire : rien n'est chargé avant le clic, puis lecture dans la carte avec les contrôles. */
export default function ReelCard({ src, title }: { src: string; title: string }) {
  const [playing, setPlaying] = useState(false)
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (playing) ref.current?.play().catch(() => { /* lecture bloquée : les contrôles restent */ })
  }, [playing])

  return (
    <div className="site-reel">
      {playing ? (
        <video ref={ref} src={src} preload="none" playsInline controls aria-label={title} />
      ) : (
        <>
          <button type="button" className="site-reel-play" aria-label={`Lire la vidéo : ${title.charAt(0).toLowerCase()}${title.slice(1)}`} onClick={() => setPlaying(true)}>
            <PlayIcon color="var(--site-on-dark)" />
          </button>
          <span className="site-reel-cap">
            <span className="site-reel-k">VIDÉO</span>
            <span className="site-reel-t">{title}</span>
          </span>
        </>
      )}
    </div>
  )
}
