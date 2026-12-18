'use client'

import { useEffect, useState, type MouseEvent } from 'react'
import { adminPagePath, type AdminPage } from '@/lib/nav/admin-pages'
import { HOME_TZ } from '@/lib/productivity/time'
import { demoContent } from '@/lib/content/demo'
import { moveIdea, markShot, normalizeHandle, type WatchSort } from '@/lib/content/content'
import type { BoardColumn, ContentData, Funnel, Niche, StudioIdea } from '@/lib/content/types'
import Veille from './Veille'
import Studio from './Studio'
import c from './content.module.css'

/**
 * Page « Contenu RS » de l'admin (maquette-contenu-rs.html) : la veille des
 * meilleurs réels (/admin/dashboard/contenu-rs) et le studio
 * (/admin/dashboard/contenu-rs/studio). Les deux vues partagent l'état :
 * une idée créée par « M'en inspirer » arrive dans la colonne Idées.
 * Données de démo pour l'instant (badge « Démo ») ; l'état se perd au
 * rechargement.
 */

export type ContentView = 'veille' | 'studio'

export interface VeilleFilters {
  niche: Niche | 'Tout'
  funnel: Funnel | 'Tout'
  sort: WatchSort
}

const TZ = HOME_TZ

export default function ContentRS({ view, onNavigate }: { view: ContentView; onNavigate: (p: AdminPage) => void }) {
  const [data, setData] = useState<ContentData>(() => demoContent(new Date(), TZ))
  const [now, setNow] = useState(() => new Date())
  const [filters, setFilters] = useState<VeilleFilters>({ niche: 'Tout', funnel: 'Tout', sort: 'alpha' })
  const [sel, setSel] = useState('i-etat')
  const [moved, setMoved] = useState<{ id: string; to: BoardColumn } | null>(null)

  // Libellés relatifs (« il y a 3 j », jours restants) : rafraîchis chaque minute.
  useEffect(() => {
    const iv = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(iv)
  }, [])

  const studioCount = data.ideas.filter(x => x.column !== 'posted').length

  const go = (v: ContentView, ideaId?: string) => {
    if (ideaId) setSel(ideaId)
    onNavigate(v === 'studio' ? 'content-studio' : 'content')
  }
  const tab = (v: ContentView) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    go(v)
  }

  /** « M'en inspirer » : nouvelle idée dans la colonne Idées, script vide jusqu'à l'IA. */
  const inspire = (reelId: string): string => {
    const existing = data.ideas.find(x => x.source_reel_id === reelId)
    if (existing) return existing.id
    const reel = data.reels.find(r => r.id === reelId)
    const acc = reel && data.accounts.find(a => a.id === reel.account_id)
    if (!reel || !acc) return ''
    const id = `i-${reelId}`
    const created: StudioIdea = {
      id, source_reel_id: reel.id, source_handle: acc.handle, source_alpha: acc.usual_views ? reel.views / acc.usual_views : 0,
      source_hook: reel.hook, funnel: reel.funnel, keyword: reel.keyword ?? '', goal: '', plan: '',
      column: 'idea', script_versions: [], version_index: 0, edits: {}, posted_at: null, result: null,
      created_at: new Date().toISOString(),
    }
    setData(d => ({ ...d, ideas: [...d.ideas, created] }))
    return id
  }

  const addAccount = (input: string): { ok: true; text: string } | { ok: false; text: string } => {
    const r = normalizeHandle(input)
    if (!r.ok) return { ok: false, text: r.error }
    if (data.accounts.some(a => a.handle === r.handle)) return { ok: false, text: `${r.handle} est déjà suivi.` }
    setData(d => ({ ...d, accounts: [...d.accounts, { id: `a-${r.handle.slice(1)}`, handle: r.handle, niche: null, usual_views: null, added_at: new Date().toISOString() }] }))
    return { ok: true, text: `${r.handle} est suivi. Ses réels arrivent au relevé de cette nuit.` }
  }

  const move = (id: string, to: BoardColumn) => {
    setData(d => ({ ...d, ideas: moveIdea(d.ideas, id, to, new Date()) }))
    setSel(id)
    setMoved({ id, to })
  }
  const shot = (id: string) => {
    const cur = data.ideas.find(x => x.id === id)
    const next = markShot(data.ideas, id, new Date())
    if (next === data.ideas || !cur) return
    setData(d => ({ ...d, ideas: next }))
    setMoved({ id, to: 'shot' })
  }
  const patchIdea = (id: string, f: (x: StudioIdea) => StudioIdea) =>
    setData(d => ({ ...d, ideas: d.ideas.map(x => (x.id === id ? f(x) : x)) }))

  return (
    <div className={c.page}>
      <header className={c.header}>
        <div className={c.headText}>
          <span className={c.kicker}>
            ACQUISITION / CONTENU RS
            <span className={c.demo} title="Données de démo : les comptes, chiffres, réels et scripts sont fictifs. Instagram et l’IA arrivent aux prochaines étapes.">Démo</span>
          </span>
          <h1 className={c.h1}>{view === 'studio' ? 'Le studio' : 'La veille des réels'}</h1>
          <p className={c.lead}>
            {view === 'studio'
              ? 'Chaque idée part d’un réel qui a marché ailleurs. L’IA la réécrit dans ta méthode et avec tes mots, tu la tournes, tu suis ce qu’elle rapporte.'
              : 'Les réels qui cartonnent chez les comptes que tu suis, classés par alpha : leurs vues divisées par leurs vues habituelles. Un ×5, c’est un réel qui a fait 5 fois mieux que d’habitude.'}
          </p>
        </div>
        <nav aria-label="Vues du contenu" className={c.tabs}>
          <a href={adminPagePath('content')} aria-current={view === 'veille' ? 'page' : undefined} className={c.tab} onClick={tab('veille')}>Veille</a>
          <a href={adminPagePath('content-studio')} aria-current={view === 'studio' ? 'page' : undefined} className={c.tab} onClick={tab('studio')}>
            Studio<span className={c.tabCount}>{studioCount}</span><span className={c.srOnly}> idées en préparation</span>
          </a>
        </nav>
      </header>

      {view === 'veille' ? (
        <Veille
          data={data} now={now} tz={TZ} filters={filters} setFilters={setFilters}
          onInspire={inspire} onOpenStudio={id => go('studio', id)} onAddAccount={addAccount}
        />
      ) : (
        <Studio
          data={data} now={now} tz={TZ} sel={sel} setSel={setSel} moved={moved}
          onMove={move} onShot={shot} onPatch={patchIdea} onOpenVeille={() => go('veille')}
        />
      )}
    </div>
  )
}
