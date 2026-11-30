'use client'

import { useEffect, useState } from 'react'
import type { AgendaEntry } from '@/lib/site/agenda'

/**
 * Bandeau « Agenda ATP » qui défile (pause au survol, arrêté si
 * prefers-reduced-motion). Données lues côté serveur (lib/site/agenda) ;
 * un événement déjà passé est retiré dans le navigateur, la page n'étant
 * régénérée qu'une fois par heure.
 */
export default function AgendaBand({ entries }: { entries: AgendaEntry[] }) {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    const tick = () => setNow(Date.now())
    tick()
    const id = setInterval(tick, 60_000)
    return () => clearInterval(id)
  }, [])

  const shown = now === null ? entries : entries.filter(e => e.at === undefined || e.at > now)
  if (shown.length === 0) return null

  const run = (hidden: boolean) => (
    <div className="site-agenda-run" aria-hidden={hidden || undefined}>
      {shown.map(e => (
        <span key={e.key} className="site-agenda-item">
          <span className="site-agenda-label">{e.label}</span>
          <span>{e.title}</span>
          {e.note && <span className="site-agenda-note">{e.note}</span>}
        </span>
      ))}
    </div>
  )

  return (
    <div className="site-agenda" role="region" aria-label="Agenda ATP : prochaines annonces et données de marché, heures de Paris">
      <div className="site-agenda-tag">AGENDA ATP</div>
      <div className="site-agenda-track">
        <div className="site-marquee" style={{ display: 'flex', width: 'max-content' }}>
          {run(false)}
          {run(true)}
        </div>
      </div>
    </div>
  )
}
