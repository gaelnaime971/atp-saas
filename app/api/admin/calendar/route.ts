/**
 * /api/admin/calendar — Google Agenda de la page Productivité, en lecture seule.
 *
 * GET : rendez-vous d'hier à après-demain (le navigateur garde aujourd'hui
 *       et demain dans son fuseau de référence).
 *
 * Source : GOOGLE_CALENDAR_ICS_URLS, adresses secrètes iCal séparées par des
 * virgules (une par agenda). Elles valent un mot de passe : lues ici
 * seulement, jamais renvoyées au navigateur, jamais écrites dans un log ou
 * une erreur.
 *
 * Admin uniquement (403 sinon). Cache serveur de 5 minutes.
 */
import { NextResponse } from 'next/server'
import { createHash } from 'node:crypto'
import { createClient as createSsrClient } from '@/lib/supabase/server'
import { parseIcs } from '@/lib/productivity/calendar-ics'
import type { CalEvent, CalendarPayload } from '@/lib/productivity/calendar'

export const runtime = 'nodejs'

const TTL_MS = 5 * 60_000
const FETCH_TIMEOUT_MS = 10_000
const MAX_BYTES = 5 * 1024 * 1024
const HOUR = 3600_000

let cache: { key: string; at: number; body: CalendarPayload } | null = null

async function isAdmin(): Promise<boolean> {
  const supabase = await createSsrClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false
  const { data } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  return (data as { role?: string } | null)?.role === 'admin'
}

const noStore = { 'Cache-Control': 'private, no-store' }
const json = (body: CalendarPayload) => NextResponse.json(body, { headers: noStore })

/** Texte du flux. En cas d'échec : une erreur SANS l'adresse. */
async function readFeed(url: string): Promise<string> {
  let res: Response
  try {
    res = await fetch(url, { cache: 'no-store', redirect: 'follow', signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), headers: { Accept: 'text/calendar' } })
  } catch {
    throw new Error('réseau')
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const text = await res.text()
  if (text.length > MAX_BYTES) throw new Error('flux trop gros')
  return text
}

export async function GET() {
  if (!(await isAdmin())) return new NextResponse(null, { status: 403, headers: noStore })

  const raw = process.env.GOOGLE_CALENDAR_ICS_URLS ?? ''
  const urls = raw.split(',').map(u => u.trim()).filter(Boolean)
  if (!urls.length) return json({ status: 'not-configured' })

  // Clé du cache : une empreinte, jamais l'adresse elle-même.
  const key = createHash('sha256').update(urls.join(',')).digest('hex')
  if (cache && cache.key === key && Date.now() - cache.at < TTL_MS) return json(cache.body)

  const now = Date.now()
  const window = { from: new Date(now - 36 * HOUR), to: new Date(now + 60 * HOUR) }
  const results = await Promise.all(urls.map(async (url, cal) => {
    try {
      const parsed = parseIcs(await readFeed(url), { ...window, cal })
      return { name: parsed.name, ok: true, events: parsed.events }
    } catch (e) {
      // Numéro de l'agenda et cause courte seulement : ni adresse, ni contenu.
      const why = e instanceof Error && /^(réseau|HTTP \d+|flux trop gros)$/.test(e.message) ? e.message : 'flux illisible'
      console.warn(`[agenda] agenda n°${cal + 1} : lecture en échec (${why})`)
      return { name: null, ok: false, events: [] as CalEvent[] }
    }
  }))

  if (!results.some(r => r.ok)) return json({ status: 'unavailable' })
  const body: CalendarPayload = {
    status: 'ok',
    fetchedAt: new Date(now).toISOString(),
    calendars: results.map(r => ({ name: r.name, ok: r.ok })),
    events: results.flatMap(r => r.events).slice(0, 1000),
  }
  // Une lecture partielle n'est pas gardée : on réessaie à la prochaine demande.
  if (results.every(r => r.ok)) cache = { key, at: now, body }
  return json(body)
}
