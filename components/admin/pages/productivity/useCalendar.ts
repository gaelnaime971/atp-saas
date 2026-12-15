'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { CalendarPayload, CalEvent } from '@/lib/productivity/calendar'

const REFRESH_MS = 5 * 60_000

export interface CalendarState {
  status: 'loading' | 'ok' | 'not-configured' | 'unavailable'
  events: CalEvent[]
  calendars: { name: string | null; ok: boolean }[]
  /** Heure de la dernière lecture réussie. */
  fetchedAt: Date | null
}

const INITIAL: CalendarState = { status: 'loading', events: [], calendars: [], fetchedAt: null }

/**
 * Google Agenda (lecture seule) via /api/admin/calendar. Relu au retour sur
 * l'onglet et toutes les 5 minutes. Un échec garde les derniers rendez-vous
 * lus et passe le statut à « indisponible ». Ne lève jamais d'erreur.
 */
export function useCalendar(): CalendarState {
  const [state, setState] = useState<CalendarState>(INITIAL)
  const busy = useRef(false)
  const last = useRef(0)

  const load = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    last.current = Date.now()
    try {
      const res = await fetch('/api/admin/calendar', { cache: 'no-store' })
      if (!res.ok) throw new Error(String(res.status))
      const body = (await res.json()) as CalendarPayload
      if (body.status === 'ok') {
        setState({ status: 'ok', events: body.events, calendars: body.calendars, fetchedAt: new Date(body.fetchedAt) })
      } else {
        setState(s => ({ ...s, status: body.status, ...(body.status === 'not-configured' ? { events: [], calendars: [], fetchedAt: null } : {}) }))
      }
    } catch {
      setState(s => ({ ...s, status: 'unavailable' }))
    } finally {
      busy.current = false
    }
  }, [])

  useEffect(() => {
    const t = setTimeout(() => { void load() }, 0)
    const iv = setInterval(() => { if (document.visibilityState === 'visible') void load() }, REFRESH_MS)
    const wake = () => {
      if (document.visibilityState === 'visible' && Date.now() - last.current > 2000) void load()
    }
    window.addEventListener('focus', wake)
    document.addEventListener('visibilitychange', wake)
    return () => {
      clearTimeout(t)
      clearInterval(iv)
      window.removeEventListener('focus', wake)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [load])

  return state
}
