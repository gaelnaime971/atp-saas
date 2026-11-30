import type { ReactNode } from 'react'

/** Liens de la page d'accueil. Aucun prix affiché. */
export const WHOP_URL = 'https://whop.com/elite-b6/elite-b6'

export function Eyebrow({ children, center = false, onDark = false }: { children: ReactNode; center?: boolean; onDark?: boolean }) {
  return <p className={`site-eyebrow${center ? ' center' : ''}${onDark ? ' on-dark' : ''}`}>{children}</p>
}

/** Surlignage or ; `animated` : se dessine au chargement (héros). */
export function Mark({ children, animated = false }: { children: ReactNode; animated?: boolean }) {
  return <span className={`site-mark${animated ? ' site-mark-anim' : ''}`}>{children}</span>
}

export function ArrowIcon({ color = 'var(--site-ink)' }: { color?: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  )
}

export function PlayIcon({ size = 18, color = 'var(--site-ink)' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 5.2v13.6L19 12z" fill={color} />
    </svg>
  )
}

export function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--site-gold-text)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}

export function Star() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3.2l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17.2l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill="var(--site-gold)" />
    </svg>
  )
}

/** Orbe or (section Mental et appel final) : anneaux qui tournent, cœur qui respire. */
export function Orb({ size, id, strokeWidth = 1, coreRadius = 46, withOuter = true }: {
  size: number; id: string; strokeWidth?: number; coreRadius?: number; withOuter?: boolean
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 240 240" aria-hidden="true" style={{ display: 'block', maxWidth: '100%', height: 'auto' }}>
      <defs>
        <radialGradient id={id} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--site-gold-light)" />
          <stop offset="42%" stopColor="var(--site-gold)" />
          <stop offset="100%" stopColor="var(--site-gold)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle className="site-breath" cx="120" cy="120" r={coreRadius} fill={`url(#${id})`} />
      <g className="site-spin" fill="none" stroke="var(--site-gold)" strokeWidth={strokeWidth}>
        <ellipse cx="120" cy="120" rx="104" ry="36" strokeOpacity="0.6" />
        <ellipse cx="120" cy="120" rx="104" ry="36" transform="rotate(60 120 120)" strokeOpacity="0.45" />
        <ellipse cx="120" cy="120" rx="104" ry="36" transform="rotate(120 120 120)" strokeOpacity="0.35" />
      </g>
      {withOuter && (
        <g className="site-spin-rev" fill="none" stroke="var(--site-gold)" strokeWidth="0.8">
          <ellipse cx="120" cy="120" rx="88" ry="60" transform="rotate(30 120 120)" strokeOpacity="0.28" />
          <ellipse cx="120" cy="120" rx="88" ry="60" transform="rotate(105 120 120)" strokeOpacity="0.22" />
          <circle cx="120" cy="120" r="114" strokeOpacity="0.2" strokeDasharray="2 7" />
        </g>
      )}
    </svg>
  )
}
