'use client'

import { useEffect, useState, type MouseEvent } from 'react'
import { adminPagePath, type AdminPage } from '@/lib/nav/admin-pages'
import { HOME_TZ } from '@/lib/productivity/time'
import { demoContent } from '@/lib/content/demo'
import type { WatchSort } from '@/lib/content/content'
import type { ContentData, Funnel, Niche } from '@/lib/content/types'
import { useContentStore } from './useContentStore'
import Veille from './Veille'
import Studio from './Studio'
import { Icon } from './icons'
import c from './content.module.css'

/**
 * Page « Contenu RS » de l'admin (maquette-contenu-rs.html) : la veille des
 * meilleurs réels (/admin/dashboard/contenu-rs) et le studio
 * (/admin/dashboard/contenu-rs/studio). Les deux vues partagent l'état.
 *
 * En base (./useContentStore) : les idées du studio et les comptes suivis.
 * En démo jusqu'à la connexion Instagram, chaque bloc avec son badge
 * « Démo » : les réels de la veille, mes réels du mois par étape, les
 * constats, mes derniers réels.
 */

export type ContentView = 'veille' | 'studio'

export interface VeilleFilters {
  niche: Niche | 'Tout'
  funnel: Funnel | 'Tout'
  sort: WatchSort
}

const TZ = HOME_TZ

export default function ContentRS({ view, onNavigate }: { view: ContentView; onNavigate: (p: AdminPage) => void }) {
  const store = useContentStore()
  const [demo] = useState<ContentData>(() => demoContent(new Date(), TZ))
  const [now, setNow] = useState(() => new Date())
  const [filters, setFilters] = useState<VeilleFilters>({ niche: 'Tout', funnel: 'Tout', sort: 'alpha' })
  const [sel, setSel] = useState('')

  // Libellés relatifs (« il y a 3 j », jours restants) : rafraîchis chaque minute.
  useEffect(() => {
    const iv = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(iv)
  }, [])

  const studioCount = store.ideas.filter(x => x.column !== 'posted').length

  const go = (v: ContentView) => onNavigate(v === 'studio' ? 'content-studio' : 'content')
  const tab = (v: ContentView) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    go(v)
  }

  return (
    <div className={c.page}>
      <header className={c.header}>
        <div className={c.headText}>
          <span className={c.kicker}>ACQUISITION / CONTENU RS</span>
          <h1 className={c.h1}>{view === 'studio' ? 'Le studio' : 'La veille des réels'}</h1>
          <p className={c.lead}>
            {view === 'studio'
              ? 'Chaque idée part d’un réel qui a marché ailleurs, ou de toi. L’IA la réécrit dans ta méthode et avec tes mots, tu la tournes, tu suis ce qu’elle rapporte.'
              : 'Les réels qui cartonnent chez les comptes que tu suis, classés par alpha : leurs vues divisées par leurs vues habituelles. Un ×5, c’est un réel qui a fait 5 fois mieux que d’habitude.'}
          </p>
        </div>
        <nav aria-label="Vues du contenu" className={c.tabs}>
          <a href={adminPagePath('content')} aria-current={view === 'veille' ? 'page' : undefined} className={c.tab} onClick={tab('veille')}>Veille</a>
          <a href={adminPagePath('content-studio')} aria-current={view === 'studio' ? 'page' : undefined} className={c.tab} onClick={tab('studio')}>
            Studio
            {store.status === 'ready' && <><span className={c.tabCount}>{studioCount}</span><span className={c.srOnly}> idées en préparation</span></>}
          </a>
        </nav>
      </header>

      {view === 'veille' ? (
        <Veille demo={demo} store={store} now={now} tz={TZ} filters={filters} setFilters={setFilters} />
      ) : (
        <Studio demo={demo} store={store} now={now} tz={TZ} sel={sel} setSel={setSel} />
      )}

      {store.saveError && (
        <div role="alert" className={c.saveErr}>
          <Icon name="warn" size={17} stroke="var(--rs-warn)" style={{ flex: '0 0 auto', marginTop: 2 }} />
          <span className={c.saveErrText}>
            Pas enregistré : {store.saveError.what}. L’écran est revenu en arrière ; vérifie ta connexion.
          </span>
          <span className={c.saveErrBtns}>
            <button type="button" className={c.btnGold} onClick={store.retry}>Réessayer</button>
            <button type="button" className={c.iconBtn} aria-label="Fermer le message" onClick={store.dismissError}>
              <Icon name="close" size={13} width={2.2} />
            </button>
          </span>
        </div>
      )}
    </div>
  )
}
