'use client'

import { useEffect } from 'react'
import { NEWS_FILTER_COOKIE } from '@/lib/market/news/news'

/**
 * Garde le dernier filtre choisi dans les Actus (cookie lu côté serveur
 * par la page). Rendu seulement quand l'URL porte un choix du membre.
 */
export default function RememberNewsFilter({ query }: { query: string }) {
  useEffect(() => {
    try {
      document.cookie = `${NEWS_FILTER_COOKIE}=${encodeURIComponent(query)}; path=/dashboard/marches; max-age=31536000; samesite=lax`
    } catch {
      // Cookies bloqués : le filtre reste celui de l'URL.
    }
  }, [query])
  return null
}
