'use client'

import type { CSSProperties, ReactNode } from 'react'
import Reveal from '@/components/ui/Reveal'
import type { TaskCategory } from '@/lib/productivity/quick-add'
import { DEMO_BADGE } from '@/lib/productivity/demo'
import s from './productivity.module.css'

// ─── Icônes (tracés de la maquette, 24×24, trait) ──────────────────────

const Cp = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`
const Rp = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`

export const I = {
  padel: Cp(10, 9.5, 6) + 'M14.4 13.9l5.6 5.6' + Cp(8, 8, 0.7) + Cp(12, 8, 0.7) + Cp(10, 11.5, 0.7),
  med: Cp(12, 12, 2.6) + Cp(12, 12, 6.2) + Cp(12, 12, 9.6),
  routine: Rp(5, 4.5, 14, 16.5, 2.5) + 'M9 4.5h6v3H9zM8.8 13.2l2.2 2.2 4.2-4.2',
  session: 'M7 3.5v17M17 3.5v17' + Rp(5, 7.5, 4, 8, 1) + Rp(15, 5.5, 4, 9, 1),
  journal: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  video: Rp(3, 6.5, 12.5, 11, 2.5) + 'M15.5 10.5l5-3v9l-5-3z',
  users: Cp(9, 8, 3.2) + 'M3.5 19.5c.8-3.2 3-5 5.5-5s4.7 1.8 5.5 5M16 5.2a3 3 0 0 1 0 5.6M18.6 19.5c-.3-1.7-1.1-3-2.3-3.9',
  clapper: Rp(3, 5, 18, 14, 2.5) + 'M3 9.5h18M8 5l2.2 4.5M14 5l2.2 4.5',
  chat: 'M20 11.5a8 8 0 0 1-11.6 7.1L4 20l1.4-4.2A8 8 0 1 1 20 11.5z',
  sms: 'M4 5.5h16v11H10l-4.5 3.5v-3.5H4z',
  hash: 'M9 4L7 20M17 4l-2 16M4.5 9h16M3.5 15h16',
  xg: 'M5 5l14 14M19 5L5 19',
  send: 'M20.5 3.5L3.5 10.5l7 3 3 7zM10.5 13.5l10-10',
  coffee: 'M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5V6M12 3.5V6',
  moon: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z',
  inbox: 'M3.5 13.5l2.6-7.2a1.6 1.6 0 0 1 1.5-1.1h8.8a1.6 1.6 0 0 1 1.5 1.1l2.6 7.2v4.8a1.5 1.5 0 0 1-1.5 1.5h-14a1.5 1.5 0 0 1-1.5-1.5zM3.5 13.5H8l1.5 2.5h5l1.5-2.5h4.5',
  target: Cp(12, 12, 8.5) + Cp(12, 12, 4.5) + Cp(12, 12, 1),
  check: 'M5 12.5l4.5 4.5L19 7.5',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z',
  clock: Cp(12, 12, 9) + 'M12 7.5V12l3 2',
  plus: 'M12 5v14M5 12h14',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  ext: 'M14 5h5v5M19 5l-8 8M18 14v4.5a.5.5 0 0 1-.5.5h-12a.5.5 0 0 1-.5-.5v-12a.5.5 0 0 1 .5-.5H10',
  sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9' + Cp(15, 7, 2) + Cp(9, 17, 2),
  close: 'M6 6l12 12M18 6L6 18',
  help: Cp(12, 12, 9) + 'M9.6 9.6a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2-2.4 3.6M12 17.2v.1',
  repeat: 'M17 2.5l3 3-3 3M4 11.5v-1a5 5 0 0 1 5-5h11M7 21.5l-3-3 3-3M20 12.5v1a5 5 0 0 1-5 5H4',
  flame: 'M12 3c1.2 3.6 5 5.6 5 10.2a5 5 0 0 1-10 0c0-2.4 1.2-4 2.6-5.1.2 1.8 1 2.9 2.1 3.4C11.4 8.8 11 6 12 3z',
  spark: 'M12 3.5l1.9 5.2 5.1 1.9-5.1 1.9L12 17.7l-1.9-5.2L5 10.6l5.1-1.9z',
  play: 'M8 5.5v13l10.5-6.5z',
  pause: 'M9 6v12M15 6v12',
  trophy: 'M7.5 4.5h9V9a4.5 4.5 0 0 1-9 0zM7.5 6.5h-3a3 3 0 0 0 3 4M16.5 6.5h3a3 3 0 0 1-3 4M12 13.5V17M8.5 20h7M9.5 17h5v3h-5z',
  bolt: 'M13 3L5 13.5h6L10 21l8-10.5h-6z',
  calendar: Rp(3.5, 5, 17, 15, 2.5) + 'M3.5 9.5h17M8 3v4M16 3v4',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
  dot: Cp(12, 12, 4.5),
  pulse: 'M3 12h4l2-5 4 10 2-5h6',
  heart: 'M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z',
  lock: Rp(5, 10.5, 14, 10, 2.5) + 'M8 10.5V7.5a4 4 0 0 1 8 0v3',
  radio: Cp(12, 12, 1.5) + 'M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.5 5.5a9.2 9.2 0 0 0 0 13M18.5 5.5a9.2 9.2 0 0 1 0 13',
  bell: 'M6.5 16v-5a5.5 5.5 0 0 1 11 0v5l1.5 2h-14zM10 20.5a2 2 0 0 0 4 0',
  // Icônes des étapes du rituel (maquette du rituel modifiable).
  dumbbell: 'M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11',
  drop: 'M12 3.5c3.2 4.3 6 7.5 6 10.7a6 6 0 0 1-12 0c0-3.2 2.8-6.4 6-10.7z',
  sun: Cp(12, 12, 3.8) + 'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4',
  book: 'M12 6.5C10.5 5 8 4.5 4.5 4.8v13.4c3.5-.3 6 .2 7.5 1.7 1.5-1.5 4-2 7.5-1.7V4.8C16 4.5 13.5 5 12 6.5zM12 6.5v13.4',
  news: Rp(3.5, 4.5, 17, 15, 2) + 'M7.5 9h9M7.5 12.5h9M7.5 16h5',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  chevD: 'M6 9l6 6 6-6',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  trash: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5l1-12.5M10 11v6M14 11v6',
} as const

export type IconName = keyof typeof I

export function Icon({
  name, size = 16, stroke = 'currentColor', width = 1.8, style,
}: { name: IconName | string; size?: number; stroke?: string; width?: number; style?: CSSProperties }) {
  const d = (I as Record<string, string>)[name] ?? I.dot
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={width}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}>
      <path d={d} />
    </svg>
  )
}

// ─── Catégories ───────────────────────────────────────────────────────

export const CAT: Record<TaskCategory, { label: string; icon: IconName }> = {
  trading: { label: 'Trading', icon: 'session' },
  corps: { label: 'Corps & mental', icon: 'med' },
  business: { label: 'Business', icon: 'users' },
  contenu: { label: 'Contenu', icon: 'clapper' },
  perso: { label: 'Perso', icon: 'check' },
}

// Noms écrits en toutes lettres : Tailwind v4 n'émet que les variables @theme
// qu'il trouve littéralement dans le code (un nom construit serait purgé).
const CAT_VAR: Record<TaskCategory, string> = {
  trading: 'var(--color-cat-trading)',
  corps: 'var(--color-cat-corps)',
  business: 'var(--color-cat-business)',
  contenu: 'var(--color-cat-contenu)',
  perso: 'var(--color-cat-perso)',
}
const CAT_RGB: Record<TaskCategory, string> = {
  trading: 'var(--color-cat-trading-rgb)',
  corps: 'var(--color-cat-corps-rgb)',
  business: 'var(--color-cat-business-rgb)',
  contenu: 'var(--color-cat-contenu-rgb)',
  perso: 'var(--color-cat-perso-rgb)',
}
export const catColor = (c: TaskCategory) => CAT_VAR[c]
export const catTint = (c: TaskCategory, a: number) => `rgba(${CAT_RGB[c]}, ${a})`

// ─── Petites pièces ───────────────────────────────────────────────────

export function DemoBadge({ title }: { title?: string }) {
  return (
    <span className={s.demo} title={title ?? 'Données de démonstration : la vraie connexion arrive à une prochaine étape'}>
      {DEMO_BADGE}
    </span>
  )
}

export function Toast({ text, icon = true }: { text: string; icon?: boolean }) {
  return (
    <p role="status" className={s.toast}>
      {icon && <Icon name="check" size={14} stroke="var(--pv-gold-light)" width={2.4} />}
      {text}
    </p>
  )
}

export function CardFrame({
  delay, flex, id, children, className, style,
}: { delay: number; flex?: string; id: string; children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <Reveal delay={delay} className={s.wrap} style={{ flex }}>
      <section aria-labelledby={id} className={`${s.card} ${className ?? ''}`} style={style}>
        {children}
      </section>
    </Reveal>
  )
}

export function Check({ on, square = false, warn = false, top = false }: { on: boolean; square?: boolean; warn?: boolean; top?: boolean }) {
  return (
    <span
      className={square ? s.checkSquare : s.checkCircle}
      style={{
        border: `1.5px solid ${on ? 'var(--pv-gold)' : warn ? 'var(--color-warn)' : top ? 'rgba(var(--pv-gold-rgb), 0.65)' : 'var(--pv-dim)'}`,
        background: on ? 'var(--pv-gold)' : 'transparent',
      }}
    >
      {on && <Icon name="check" size={13} stroke="var(--pv-ink)" width={3} />}
    </span>
  )
}
