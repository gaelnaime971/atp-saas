import type { CSSProperties } from 'react'

/** Icônes de la page Contenu RS (tracés de maquette-contenu-rs.html ; plus, moins, corbeille, fermer : même trait). */
const PATHS = {
  spark: 'M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  back: 'M19 12H5M11 6l-6 6 6 6',
  ext: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  warn: 'M12 4l9 16H3z M12 10v4 M12 17.2v.3',
  goal: 'M4 12h12M12 6l6 6-6 6',
  pen: 'M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4',
  mirror: 'M12 3v18M9 7L4 17h5zM15 7l5 10h-5z',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  trash: 'M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5M10 11v5M14 11v5',
  close: 'M6 6l12 12M18 6L6 18',
} as const

export type IconName = keyof typeof PATHS | 'camera' | 'play' | 'pause' | 'stop'

export function Icon({ name, size = 14, stroke = 'currentColor', width = 2, style, className }: {
  name: IconName; size?: number; stroke?: string; width?: number; style?: CSSProperties; className?: string
}) {
  if (name === 'play' || name === 'pause' || name === 'stop') {
    const d = name === 'play' ? 'M7 4l13 8-13 8z' : name === 'pause' ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M7 7h10v10H7z'
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={style} className={className}><path d={d} /></svg>
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style} className={className}>
      {name === 'camera' ? <><rect x="3" y="6" width="13" height="12" rx="2" /><path d="M16 10l5-3v10l-5-3" /></> : <path d={PATHS[name]} />}
    </svg>
  )
}

/** Vignette 9:16 de démo : graphique (écran) ou silhouette (face caméra). */
export function ThumbArt({ visual, className }: { visual: 'face' | 'screen'; className?: string }) {
  if (visual === 'screen') {
    return (
      <svg viewBox="0 0 118 210" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
        <rect width="118" height="210" fill="#141417" />
        <path d="M8 150 L22 138 L34 146 L48 118 L60 126 L74 98 L88 108 L104 80" fill="none" stroke="#3DD6A0" strokeWidth="1.6" opacity=".55" />
        <rect x="20" y="128" width="5" height="18" fill="#E5484D" opacity=".55" />
        <rect x="46" y="112" width="5" height="22" fill="#3DD6A0" opacity=".55" />
        <rect x="72" y="92" width="5" height="20" fill="#3DD6A0" opacity=".55" />
        <rect x="12" y="104" width="94" height="14" fill="rgba(201,165,116,0.18)" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 118 210" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <rect width="118" height="210" fill="#16161A" />
      <circle cx="59" cy="118" r="22" fill="#2A2A30" />
      <path d="M17 210c4-34 22-52 42-52s38 18 42 52z" fill="#2A2A30" />
    </svg>
  )
}
