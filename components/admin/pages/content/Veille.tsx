'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import gsap from 'gsap'
import { prefersReducedMotion, MOTION, EASE } from '@/lib/motion'
import { dayKeyAt } from '@/lib/productivity/store'
import {
  agoLabel, formatAlpha, formatDuration, formatViews, funnelMix, priorityPick, watchList, FUNNEL_VERB,
} from '@/lib/content/content'
import { NICHES, type ContentData, type Funnel, type Niche } from '@/lib/content/types'
import type { VeilleFilters } from './ContentRS'
import type { ContentStore } from './useContentStore'
import DemoBadge from './DemoBadge'
import { Icon, ThumbArt } from './icons'
import c from './content.module.css'

const NICHE_FILTERS: (Niche | 'Tout')[] = ['Tout', ...NICHES]
/** « M'en inspirer » sur les réels de démo. */
const INSPIRE_OFF = 'Disponible quand Instagram sera connecté'
const STAGES: (Funnel | 'Tout')[] = ['Tout', 'TOFU', 'MOFU', 'BOFU']
const SORTS: [VeilleFilters['sort'], string][] = [['alpha', 'Alpha'], ['views', 'Vues'], ['recent', 'Récents']]
const SORT_WORD: Record<VeilleFilters['sort'], string> = { alpha: 'alpha', views: 'vues', recent: 'date' }

interface Props {
  /** Réels de la veille, mes réels, constats : démo jusqu'à la connexion d'Instagram. */
  demo: ContentData
  /** Comptes suivis : en base. */
  store: ContentStore
  now: Date
  tz: string
  filters: VeilleFilters
  setFilters: (f: VeilleFilters) => void
}

type AddMsg = { ok: true; handle: string } | { ok: false; error: string }

export default function Veille({ demo: data, store, now, tz, filters, setFilters }: Props) {
  const [draft, setDraft] = useState('')
  const [niche, setNiche] = useState<Niche | ''>('')
  const [added, setAdded] = useState<AddMsg | null>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const focusAfter = useRef<string | null>(null)
  const accounts = store.accounts
  const removed = store.removedAccount

  // Les réels de démo viennent de comptes fictifs : jamais mêlés aux comptes suivis.
  const all = watchList(data.reels, data.accounts, { niche: 'Tout', funnel: 'Tout', sort: 'alpha' }, now, tz)
  const items = watchList(data.reels, data.accounts, filters, now, tz)
  const mix = funnelMix(data.myReels, now, tz)
  const prio = priorityPick(mix, all)
  const listKey = `${filters.niche}|${filters.funnel}|${filters.sort}`

  // Entrée douce des réels quand le filtre change (rien avec « réduire les animations »).
  useEffect(() => {
    const grid = gridRef.current
    if (!grid || prefersReducedMotion()) return
    const t = gsap.fromTo(grid.children, { opacity: 0, y: 4 }, { opacity: 1, y: 0, duration: MOTION.slow, ease: EASE.out, stagger: 0.02 })
    return () => { t.kill() }
  }, [listKey])

  // Après une suppression : focus sur « Annuler » ; après « Annuler » : sur le champ.
  useEffect(() => {
    if (!focusAfter.current) return
    document.querySelector<HTMLElement>(focusAfter.current)?.focus()
    focusAfter.current = null
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const r = store.addAccount(draft, niche || null)
    setAdded(r)
    if (r.ok) { setDraft(''); setNiche('') }
  }
  const unfollow = (id: string) => {
    setAdded(null)
    store.removeAccount(id)
    focusAfter.current = '[data-acc-undo]'
  }
  const undo = () => {
    store.undoRemoveAccount()
    focusAfter.current = '#rs-new'
  }
  // Message « suivi » : seulement tant que le compte est bien là (une écriture échouée le retire).
  const addedOk = added?.ok ? accounts.some(a => a.handle === added.handle) : false

  const scan = new Date(data.lastScanAt)
  const scanDay = dayKeyAt(scan, 'Europe/Paris') === dayKeyAt(now, 'Europe/Paris') ? 'aujourd’hui' : 'hier'
  const scanTime = scan.toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' })
  const since = new Date(`${mix.since}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(/^1 /, '1er ')

  return (
    <>
      <section aria-labelledby="rs-ins" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className={c.labelRow}>
          <h2 id="rs-ins" className={c.label}>CE QUE LA VEILLE TE DIT CETTE SEMAINE</h2>
          <DemoBadge />
        </div>
        <div className={c.insights}>
          {data.insights.map(x => (
            <div key={x.value} className={c.insight}>
              <span className={c.insightVal}>{x.value}</span>
              <span className={c.insightText}>{x.text}</span>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="rs-mix" className={`${c.card} ${c.mix}`}>
        <div className={c.mixLeft}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div className={c.labelRow}>
              <h2 id="rs-mix" className={c.h2}>Tes réels ce mois-ci, par étape</h2>
              <DemoBadge />
            </div>
            <span className={c.note}>Lu sur ton compte · {mix.total} réel{mix.total > 1 ? 's' : ''} publié{mix.total > 1 ? 's' : ''} depuis le {since}</span>
          </div>
          {mix.rows.map(r => (
            <div key={r.funnel} className={c.mixRow}>
              <span className={c.mixKey}>
                <span className={c.mono} style={{ fontSize: 12, color: `var(--color-funnel-${r.funnel === 'TOFU' ? 'attract' : r.funnel === 'MOFU' ? 'convince' : 'sell'})` }}>{r.funnel}</span>
                <span className={c.mixVerb}>{FUNNEL_VERB[r.funnel]}</span>
              </span>
              <span aria-hidden="true" className={c.bar}><span className={c.barFill} style={{ width: `${Math.round(r.share * 1000) / 10}%` }} /></span>
              <span className={c.mixN} style={r.count === 0 ? { color: 'var(--rs-warn)' } : undefined}>
                {r.count}<span className={c.srOnly}> réel{r.count > 1 ? 's' : ''} {r.funnel}</span>
              </span>
            </div>
          ))}
        </div>
        <div className={c.prio}>
          <span className={c.labelGold}>À TOURNER EN PRIORITÉ</span>
          <span className={c.prioText}>{prio.text}</span>
          <div className={c.row8}>
            {prio.pick && (
              <button type="button" className={c.btnGold} disabled title={INSPIRE_OFF} aria-describedby="rs-inspire-off">M’en inspirer</button>
            )}
            <button type="button" className={c.btnLine} onClick={() => setFilters({ ...filters, funnel: prio.funnel, niche: 'Tout' })}>Voir les réels {prio.funnel}</button>
          </div>
        </div>
      </section>

      <div className={c.split}>
        <div className={c.mainCol}>
          <div className={c.filters}>
            <div role="group" aria-label="Niche" className={c.group}>
              {NICHE_FILTERS.map(n => (
                <button key={n} type="button" className={c.chip} aria-pressed={filters.niche === n} onClick={() => setFilters({ ...filters, niche: n })}>{n}</button>
              ))}
            </div>
            <div role="group" aria-label="Étape du funnel" className={c.group}>
              {STAGES.map(n => (
                <button key={n} type="button" className={`${c.chip} ${c.chipSq} ${c.chipMono}`} aria-pressed={filters.funnel === n} onClick={() => setFilters({ ...filters, funnel: n })}>{n}</button>
              ))}
            </div>
            <div role="group" aria-label="Trier par" className={`${c.group} ${c.groupEnd}`}>
              {SORTS.map(([k, l]) => (
                <button key={k} type="button" className={`${c.chip} ${c.chipSq} ${c.chip13}`} aria-pressed={filters.sort === k} onClick={() => setFilters({ ...filters, sort: k })}>{l}</button>
              ))}
            </div>
          </div>
          <div className={c.labelRow}>
            <p className={c.count} role="status">
              {items.length} réel{items.length > 1 ? 's' : ''} sur les 7 derniers jours · classés par {SORT_WORD[filters.sort]}
            </p>
            <DemoBadge />
          </div>
          <p id="rs-inspire-off" className={c.small} style={{ margin: 0 }}>
            Réels de démo, chez des comptes fictifs. « M’en inspirer » : {INSPIRE_OFF.charAt(0).toLowerCase() + INSPIRE_OFF.slice(1)}.
          </p>

          {items.length === 0 && <div className={c.empty}>Aucun réel pour ce filtre cette semaine. Élargis la niche ou l’étape.</div>}

          <div ref={gridRef} className={c.reels}>
            {items.map(({ reel: r, account: a, alpha }) => {
              return (
                <article key={r.id} className={c.reel} aria-label={`Réel de ${a.handle} : ${r.hook}`}>
                  <div aria-hidden="true" className={c.thumb}>
                    <ThumbArt visual={r.visual} className={c.thumbSvg} />
                    <span className={c.thumbHook}>{r.hook}</span>
                    <span className={c.thumbViews}><Icon name="play" size={10} />{formatViews(r.views)}</span>
                    <span className={c.thumbDur}>{formatDuration(r.duration_sec)}</span>
                  </div>
                  <div className={c.reelBody}>
                    <div className={c.reelTop}>
                      <span className={c.reelWho}>{a.handle} · {agoLabel(r.posted_at, now, tz)}</span>
                      <span className={c.alpha} title="Vues de ce réel divisées par les vues habituelles du compte">
                        {formatAlpha(alpha)}<span className={c.srOnly}> (vues divisées par les vues habituelles du compte)</span>
                      </span>
                    </div>
                    <h3 className={c.reelHook}>« {r.hook} »</h3>
                    <p className={c.why}><Icon name="bulb" size={14} stroke="var(--rs-gold)" width={1.9} style={{ marginTop: 2 }} /><span>{r.why}</span></p>
                    <span className={c.views}>{formatViews(r.views)} vues · habituel {formatViews(a.usual_views ?? 0)}</span>
                    <div className={c.tags}>
                      <span className={`${c.stage} ${c[`stage${r.funnel}`]}`}>{r.funnel}</span>
                      <span className={c.tag}>{r.hook_structure}</span>
                      <span className={c.tag}>{r.format_label}</span>
                      {r.keyword && <span className={c.tag}>Mot-clé : {r.keyword}</span>}
                    </div>
                    <div className={c.reelActions}>
                      <button type="button" className={c.btnGold} disabled title={INSPIRE_OFF} aria-describedby="rs-inspire-off">
                        <Icon name="spark" size={14} />M’en inspirer
                      </button>
                      {r.permalink ? (
                        <a href={r.permalink} target="_blank" rel="noopener noreferrer" className={c.btnGhost} aria-label={`Voir le réel de ${a.handle} sur Instagram`}>
                          <Icon name="ext" size={14} width={1.8} />Voir
                        </a>
                      ) : (
                        <span className={c.seeOff} aria-disabled="true" title="Démo : le lien s’ouvrira sur Instagram une fois le compte connecté.">
                          <Icon name="ext" size={14} width={1.8} />Voir
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </div>

        <aside aria-label="Comptes suivis et source" className={c.sideCol}>
          <section aria-labelledby="rs-comptes" className={c.card} style={{ gap: 10 }} aria-busy={store.status === 'loading' || undefined}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
              <h2 id="rs-comptes" className={c.h2}>Comptes suivis</h2>
              {store.status === 'ready' && <span className={c.mono} style={{ fontSize: 14, color: 'var(--rs-gold-light)' }}>{accounts.length}</span>}
            </div>
            {store.status === 'failed' ? (
              <div className={c.loadFail}>
                <p role="alert" style={{ margin: 0 }}>Impossible de lire tes comptes suivis pour l’instant.</p>
                <button type="button" className={c.btnLine} onClick={store.reload}>Réessayer</button>
              </div>
            ) : store.status === 'loading' ? (
              <p className={c.note} style={{ margin: 0 }}>Lecture…</p>
            ) : accounts.length === 0 ? (
              <p className={c.accEmpty}>
                Aucun compte suivi. Ajoute les comptes Instagram de ta niche dont tu veux voir les meilleurs réels : leurs vues habituelles seront relevées quand Instagram sera connecté.
              </p>
            ) : (
              <ul className={c.accList}>
                {accounts.map(a => (
                  <li key={a.id} className={`${c.acc} ${c.accRm}`}>
                    <span aria-hidden="true" className={c.accIni}>{a.handle.replace('@', '').slice(0, 1).toUpperCase()}</span>
                    <span className={c.accText}>
                      <span className={c.accHandle}>{a.handle}</span>
                      <span className={c.accMeta}>{a.niche} · {a.usual_views ? `habituel ${formatViews(a.usual_views)}` : 'relevé à venir'}</span>
                    </span>
                    <button type="button" className={c.iconBtn} aria-label={`Ne plus suivre ${a.handle}`} title="Ne plus suivre" onClick={() => unfollow(a.id)}>
                      <Icon name="close" size={13} width={2.2} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {removed && (
              <p role="status" className={c.undo}>
                <span>{removed.account.handle} n’est plus suivi.</span>
                <button type="button" data-acc-undo className={c.undoBtn} onClick={undo}>Annuler</button>
              </p>
            )}
            {store.status === 'ready' && (
              <form onSubmit={submit} className={c.addForm} noValidate>
                <label htmlFor="rs-new" className={c.srOnly}>Ajouter un compte Instagram à suivre</label>
                <input
                  id="rs-new" type="text" className={c.input} value={draft} placeholder="@compte à suivre" autoComplete="off" spellCheck={false} maxLength={40}
                  aria-invalid={added && !added.ok ? true : undefined} aria-describedby={added ? 'rs-new-msg' : undefined}
                  onChange={e => { setDraft(e.target.value); if (added && !added.ok) setAdded(null) }}
                />
                <div className={c.addRow}>
                  <label htmlFor="rs-niche" className={c.srOnly}>Niche du compte</label>
                  <select
                    id="rs-niche" className={c.select} value={niche}
                    onChange={e => { setNiche(e.target.value as Niche | ''); if (added && !added.ok) setAdded(null) }}
                  >
                    <option value="">Niche…</option>
                    {NICHES.map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                  <button type="submit" className={c.btnFollow}>Suivre</button>
                </div>
              </form>
            )}
            {added && (!added.ok || addedOk) && (
              <p id="rs-new-msg" role="status" className={added.ok ? c.ok : c.err}>
                {added.ok ? `${added.handle} est suivi. Ses réels arriveront dans la veille quand Instagram sera connecté.` : added.error}
              </p>
            )}
            <p className={c.small}>Seuls les comptes pros (créateur ou entreprise) se lisent. Les comptes perso restent invisibles.</p>
          </section>

          <section aria-labelledby="rs-src" className={c.card} style={{ gap: 8 }}>
            <h2 id="rs-src" className={c.h2}>D’où viennent les chiffres</h2>
            <ul className={c.srcList}>
              {[
                'L’API officielle d’Instagram, avec ton compte pro. Gratuit, rien de récupéré à la main.',
                'Un relevé chaque nuit à 04:00 (Paris) : vues, likes, commentaires, légende.',
                'Le hook affiché est la première phrase de la légende. L’IA la corrige d’après la vidéo quand tu cliques « M’en inspirer ».',
              ].map(t => (
                <li key={t} className={c.srcItem}><Icon name="check" size={16} stroke="var(--rs-gold)" style={{ marginTop: 3 }} /><span>{t}</span></li>
              ))}
            </ul>
            <span className={c.labelRow}>
              <span className={c.scan}>Dernier relevé : {scanDay} {scanTime} · {data.lastScanCount} réels</span>
              <DemoBadge />
            </span>
          </section>
        </aside>
      </div>
    </>
  )
}
