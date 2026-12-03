'use client'

import { createContext, useContext } from 'react'
import type { DailyCheckinRow } from '@/lib/checkin/verdict'

export interface DailyCheckinContextValue {
  /** Jour chargé (YYYY-MM-DD) ; null tant que la lecture n'a pas abouti. */
  day: string | null
  /** Ligne du jour, ou null s'il n'y a pas encore de check-in aujourd'hui. */
  row: DailyCheckinRow | null
  loadError: boolean
  reload: () => void
  /** Ouvre la fenêtre : résultat si le check-in est fait, sinon questions. */
  openDialog: () => void
}

export const DailyCheckinContext = createContext<DailyCheckinContextValue | null>(null)

/** null hors du dashboard trader (aucune pastille, aucun résumé). */
export function useDailyCheckin(): DailyCheckinContextValue | null {
  return useContext(DailyCheckinContext)
}
