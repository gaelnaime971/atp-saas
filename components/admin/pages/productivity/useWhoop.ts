'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { WhoopPayload } from '@/lib/productivity/whoop'

const REFRESH_MS = 10 * 60_000

export type WhoopState = WhoopPayload | { status: 'loading' }

/**
 * Résumé WHOOP du jour (/api/admin/whoop/data). Relu au retour sur
 * l'onglet et toutes les 10 minutes (le serveur garde 10 min en cache).
 * Ne lève jamais d'erreur : un échec donne « unavailable ».
 * `since` : début de la journée de l'admin (ISO), null tant qu'inconnu.
 */
export function useWhoop(since: string | null): { state: WhoopState; reload: () => void; disconnect: () => Promise<boolean> } {
  const [state, setState] = useState<WhoopState>({ status: 'loading' })
  const busy = useRef(false)
  const last = useRef(0)

  const load = useCallback(async (from: string | null) => {
    if (busy.current || !from) return
    busy.current = true
    last.current = Date.now()
    try {
      const res = await fetch(`/api/admin/whoop/data?since=${encodeURIComponent(from)}`, { cache: 'no-store' })
      if (!res.ok) throw new Error(String(res.status))
      setState((await res.json()) as WhoopPayload)
    } catch {
      setState({ status: 'unavailable' })
    } finally {
      busy.current = false
    }
  }, [])

  useEffect(() => {
    if (!since) return
    const t = setTimeout(() => { void load(since) }, 0)
    const iv = setInterval(() => { if (document.visibilityState === 'visible') void load(since) }, REFRESH_MS)
    const wake = () => {
      if (document.visibilityState === 'visible' && Date.now() - last.current > 2000) void load(since)
    }
    window.addEventListener('focus', wake)
    document.addEventListener('visibilitychange', wake)
    return () => {
      clearTimeout(t)
      clearInterval(iv)
      window.removeEventListener('focus', wake)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [since, load])

  const disconnect = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/whoop/disconnect', { method: 'POST', cache: 'no-store' })
      if (!res.ok) return false
      setState({ status: 'not-connected' })
      return true
    } catch {
      return false
    }
  }, [])

  return { state, reload: () => { void load(since) }, disconnect }
}
