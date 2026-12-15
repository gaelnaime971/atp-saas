import type { TaskCategory } from '@/lib/productivity/quick-add'
import type { RitualKey } from '@/lib/productivity/ritual'
import type { DemoTask } from '@/lib/productivity/demo'

export type ToastWhere = 'hero' | 'tl' | 'tasks' | 'diff' | 'msg'
export interface ToastState { where: ToastWhere; text: string }

export interface Task extends DemoTask {
  done: boolean
  day: number
  prio: 0 | 1 | 2
  /** Prévue un jour passé, pas faite : revient aujourd'hui, « reportée ». */
  carried?: boolean
}

/** Un bloc de la frise « Ma journée ». Heures en minutes dans la journée. */
export interface DayBlock {
  id: string
  cat: TaskCategory
  icon: string
  title: string
  note?: string
  s: number
  e: number
  ritual?: RitualKey
  taskId?: string
  top?: boolean
  meet?: boolean
  session?: boolean
  slot?: number
  closing?: boolean
  passive?: boolean
  /** Séance de sport détectée par WHOOP. */
  whoop?: boolean
  /** Rendez-vous Google Agenda (avec `meet`) : lien de visio, s'il y en a un. */
  link?: string | null
}

export interface HeroAction {
  label: string
  icon: string
  run: () => void
}

export interface HeroModel {
  kick: string
  alert: boolean
  title: string
  desc: string
  cdLabel: string
  cd: string
  primary: HeroAction
  secondary?: { label: string; run: () => void }
  next: { time: string; title: string; cat: TaskCategory }[]
}

export interface DialModel {
  kicker: string
  cd: string
  sub: string
  /** avancement 0..1 */
  p: number
  badge: string
  dot: string
  halo: string
  aria: string
}
