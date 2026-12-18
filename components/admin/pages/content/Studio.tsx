'use client'

import { useEffect, useRef, useState, type DragEvent } from 'react'
import {
  COLUMN_LABEL, LINE_MAX_CHARS, SCRIPT_MAX_LINES, SCRIPT_MIN_LINES, addLine, currentScript, formatAlpha, formatViews,
  isPersonal, lineChanged, lineKey, markShot, moveIdea, neighborColumn, removeLine, revertLine, riskParts, scriptChecks,
  scriptTiming, setLineText, shortDate, versionOf, weekGoal, WEEK_GOAL,
} from '@/lib/content/content'
import { dayKeyAt } from '@/lib/productivity/store'
import { BOARD_COLUMNS, type BoardColumn, type ContentData, type StudioIdea } from '@/lib/content/types'
import type { ContentStore } from './useContentStore'
import DemoBadge from './DemoBadge'
import NewIdeaDialog from './NewIdeaDialog'
import PostedDialog from './PostedDialog'
import { Icon } from './icons'
import Prompter from './Prompter'
import c from './content.module.css'

interface Props {
  /** Mes derniers réels : démo jusqu'à la connexion d'Instagram. */
  demo: ContentData
  /** Idées du studio : en base. */
  store: ContentStore
  now: Date
  tz: string
  sel: string
  setSel: (id: string) => void
}

const NEXT_LABEL: Partial<Record<BoardColumn, string>> = { idea: 'Écrire le script', script: 'Tourné', shot: 'Posté' }
const NEXT_ARIA: Partial<Record<BoardColumn, string>> = { idea: 'Écrire le script de', script: 'Marquer comme tourné :', shot: 'Marquer comme posté :' }

type DialogState = null | { kind: 'new' } | { kind: 'posted'; id: string; from: 'move' | 'panel' }

const hookOf = (x: StudioIdea) => currentScript(x)[0]?.trim() || x.hook

/** Sous le hook d'une carte : d'où vient l'idée. */
function sourceLine(x: StudioIdea): string {
  if (isPersonal(x)) return 'Ton idée'
  const s = x.source!
  if (s.handle) return `D’après ${s.handle}${s.alpha != null ? ` · ${formatAlpha(s.alpha)}` : ''}`
  return x.starter_key ? 'Idée de départ' : 'D’après un réel de la veille'
}

/** Nom lisible d'une phrase pour les lecteurs d'écran. */
const lineName = (i: number, n: number) => (i === 0 ? 'le hook' : i === n - 1 ? 'l’appel' : `la phrase ${i}`)

export default function Studio({ demo, store, now, tz, sel, setSel }: Props) {
  const ideas = store.ideas
  const ready = store.status === 'ready'
  const cur = ideas.find(x => x.id === sel) ?? ideas[0]
  const [dragging, setDragging] = useState<string | null>(null)
  const [over, setOver] = useState<BoardColumn | null>(null)
  const [edit, setEdit] = useState<number | null>(null)
  const [prompter, setPrompter] = useState(false)
  const [dialog, setDialog] = useState<DialogState>(null)
  const [notice, setNotice] = useState('')
  const dragId = useRef<string | null>(null)
  const focusAfterMove = useRef<{ id: string; dir: 'next' | 'back' } | null>(null)
  const focusAfter = useRef<string | null>(null)
  const playBtn = useRef<HTMLButtonElement>(null)
  const editRef = useRef<HTMLTextAreaElement>(null)
  const editReturn = useRef<number | null>(null)

  const goal = weekGoal(ideas, now, tz)

  // Déplacée au clavier : le focus suit la carte dans sa nouvelle colonne.
  // Après une suppression ou « Annuler » : sur « Annuler », ou sur la carte revenue.
  useEffect(() => {
    const f = focusAfterMove.current
    if (f) {
      focusAfterMove.current = null
      const card = document.querySelector<HTMLElement>(`[data-card="${f.id}"]`)
      const btn = card?.querySelector<HTMLElement>(`[data-move="${f.dir}"]`) ?? card?.querySelector<HTMLElement>('[data-move]') ?? card?.querySelector<HTMLElement>('[data-pick]')
      btn?.focus()
    }
    if (focusAfter.current) {
      document.querySelector<HTMLElement>(focusAfter.current)?.focus()
      focusAfter.current = null
    }
  })

  // Édition d'une phrase : focus dans le champ ; à la fin, retour sur la phrase.
  useEffect(() => {
    if (edit !== null) { editRef.current?.focus(); return }
    if (editReturn.current === null) return
    document.querySelector<HTMLElement>(`[data-line-btn="${editReturn.current}"]`)?.focus()
    editReturn.current = null
  }, [edit])

  const stopEdit = () => {
    if (cur) store.flushIdea(cur.id)
    setEdit(null)
  }
  const pick = (id: string) => { stopEdit(); setSel(id) }

  /** Déplace une carte (glisser ou flèches). Entrer dans « Posté » propose le lien du réel. */
  const move = (id: string, to: BoardColumn, kb?: 'next' | 'back') => {
    const x = ideas.find(i => i.id === id)
    if (!x || x.column === to) return
    stopEdit()
    store.changeIdea(id, i => moveIdea([i], id, to, new Date())[0], 'click', 'le déplacement de la carte')
    setSel(id)
    setNotice(`Déplacé dans ${COLUMN_LABEL[to]} : « ${hookOf(x)} »`)
    if (to === 'posted') setDialog({ kind: 'posted', id, from: 'move' })
    else if (kb) focusAfterMove.current = { id, dir: kb }
  }
  const cardButton = (id: string) =>
    document.querySelector<HTMLElement>(`[data-card="${id}"] [data-move="back"]`) ?? document.querySelector<HTMLElement>(`[data-card="${id}"] [data-pick]`)

  // ─── Glisser-déposer (HTML5 natif) ───
  const dragStart = (id: string) => (e: DragEvent) => {
    try { e.dataTransfer.setData('text/plain', id); e.dataTransfer.effectAllowed = 'move' } catch { /* navigateur sans dataTransfer */ }
    dragId.current = id
    setDragging(id)
  }
  const dragEnd = () => { dragId.current = null; setDragging(null); setOver(null) }
  const dragOver = (col: BoardColumn) => (e: DragEvent) => {
    if (!dragId.current) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (over !== col) setOver(col)
  }
  const drop = (col: BoardColumn) => (e: DragEvent) => {
    e.preventDefault()
    const id = dragId.current
    dragEnd()
    if (id) move(id, col)
  }

  // ─── Script de l'idée choisie ───
  const script = cur ? currentScript(cur) : []
  const timing = scriptTiming(script)
  const checks = cur && script.length ? scriptChecks(script, cur.keyword) : []
  const nOk = checks.filter(x => x.ok).length
  const nVersions = cur?.script_versions.length ?? 0
  const vIdx = cur ? Math.max(0, versionOf(cur)) : 0
  const personal = cur ? isPersonal(cur) : false
  const hasEmpty = script.some(s => !s.trim())
  const change = (f: (x: StudioIdea) => StudioIdea | null, what: string, how: 'click' | 'typing' = 'click') => {
    if (cur) store.changeIdea(cur.id, x => f(x) ?? x, how, what)
  }
  const setLine = (i: number, text: string) => change(x => setLineText(x, i, text), 'la modification du script', 'typing')
  const doneEdit = () => { editReturn.current = edit; stopEdit() }
  const add = () => {
    if (!cur || script.length >= SCRIPT_MAX_LINES) return
    const at = script.length - 1
    change(addLine, 'l’ajout d’une phrase')
    setEdit(at)
  }
  const remove = (i: number) => {
    change(x => removeLine(x, i), 'le retrait d’une phrase')
    editReturn.current = Math.min(i, script.length - 2)
    setEdit(null)
  }
  const del = () => {
    if (!cur) return
    stopEdit()
    store.removeIdea(cur.id)
    setNotice('')
    focusAfter.current = '[data-idea-undo]'
  }
  const undoDel = () => {
    const r = store.removedIdea
    if (!r) return
    store.undoRemoveIdea()
    setSel(r.idea.id)
    focusAfter.current = `[data-card="${r.idea.id}"] [data-pick]`
  }
  const posted = cur && cur.column === 'posted' && cur.posted_at ? shortDate(dayKeyAt(new Date(cur.posted_at), tz)) : null

  // ─── Mes derniers réels (démo) ───
  const mine = [...demo.myReels].sort((a, b) => b.posted_at.localeCompare(a.posted_at)).slice(0, 3)
  const bestId = mine.reduce<{ id: string; a: number } | null>((b, r) => {
    const a = r.views / demo.myUsualViews
    return !b || a > b.a ? { id: r.id, a } : b
  }, null)

  const empty = ready && ideas.length === 0
  const postedIdea = dialog?.kind === 'posted' ? ideas.find(x => x.id === dialog.id) : undefined

  return (
    <>
      <section aria-labelledby="st-week" className={`${c.card} ${c.week}`}>
        <div className={c.weekHead}>
          <h2 id="st-week" className={c.h2sm}>Objectif : {WEEK_GOAL} réels cette semaine</h2>
          <span className={c.note}>{goal.rangeLabel} · {goal.leftLabel}</span>
          {ready && <span className={c.weekNext}>{goal.next}</span>}
        </div>
        <ol aria-label="Où en sont tes réels de la semaine" className={c.weekList}>
          {goal.slots.map(w => {
            const x = ideas.find(i => i.id === w.id)!
            return (
              <li key={w.id} className={c.weekItem}>
                <span aria-hidden="true" className={c.weekSteps}>
                  {[1, 2, 3, 4].map(i => <span key={i} className={`${c.weekStep} ${i <= w.filled ? c.weekStepOn : ''}`} />)}
                </span>
                <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                  <span className={c.weekSt} style={{ color: w.column === 'posted' ? 'var(--rs-gold-light)' : 'var(--rs-text)' }}>{w.status}</span>
                  <span className={c.weekHook}>{hookOf(x)}</span>
                </span>
              </li>
            )
          })}
          {ready && goal.slots.length === 0 && <li className={c.weekEmpty}>Aucun réel en préparation.</li>}
        </ol>
        <div className={c.weekN}>
          <span className={c.weekBig} data-week-posted style={{ color: goal.posted >= WEEK_GOAL ? 'var(--rs-gold-light)' : 'var(--rs-text)' }}>{ready ? goal.posted : '–'}</span>
          <span className={c.note} style={{ color: 'var(--rs-soft)' }}>/ {WEEK_GOAL} postés<span className={c.srOnly}> cette semaine</span></span>
        </div>
      </section>

      <div className={c.split}>
        <div className={c.studioLeft}>
          <section aria-labelledby="st-board" aria-busy={store.status === 'loading' || undefined} style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className={c.boardHead}>
              <div className={c.boardTitle}>
                <h2 id="st-board" className={c.h2}>Tes réels en préparation</h2>
                {ready && !empty && <span className={c.note}>Glisse une carte vers une autre colonne, ou utilise ses flèches</span>}
              </div>
              {ready && !empty && (
                <button type="button" data-new-idea className={c.btnGoldLine} onClick={() => { stopEdit(); setDialog({ kind: 'new' }) }}>
                  <Icon name="plus" size={14} width={2.2} />Nouvelle idée
                </button>
              )}
            </div>

            {store.status === 'loading' && <div className={c.boardWait}>Lecture du studio…</div>}
            {store.status === 'failed' && (
              <div className={c.loadFail}>
                <p role="alert" style={{ margin: 0 }}>Impossible de lire ton studio pour l’instant.</p>
                <button type="button" className={c.btnLine} onClick={store.reload}>Réessayer</button>
              </div>
            )}

            {empty && (
              <div className={c.studioEmpty}>
                <h3 className={c.h2sm}>Ton studio est vide</h3>
                <p className={c.studioEmptyText}>
                  Note une idée de réel avec son hook, ou démarre avec 3 idées prêtes à tourner : une par étape, chacune avec son script en 2 versions.
                </p>
                <div className={c.row8}>
                  <button type="button" data-new-idea className={c.btnGold} onClick={() => setDialog({ kind: 'new' })}>
                    <Icon name="plus" size={14} width={2.2} />Nouvelle idée
                  </button>
                  <button type="button" data-starters className={c.btnLine} disabled={store.starting} aria-busy={store.starting || undefined} onClick={() => { void store.startWithStarters() }}>
                    {store.starting ? 'Création…' : 'Démarrer avec 3 idées prêtes'}
                  </button>
                </div>
              </div>
            )}

            {ready && !empty && (
              <div className={c.boardScroll}>
                <div className={c.board}>
                  {BOARD_COLUMNS.map(col => {
                    const cards = ideas.filter(x => x.column === col)
                    const isOver = !!dragging && over === col
                    return (
                      <div
                        key={col} role="group" aria-labelledby={`st-col-${col}`} data-col={col}
                        className={`${c.col} ${isOver ? c.colOver : dragging ? c.colDragging : ''}`}
                        onDragOver={dragOver(col)} onDrop={drop(col)}
                      >
                        <h3 id={`st-col-${col}`} className={c.colHead}>
                          <span>{COLUMN_LABEL[col].toUpperCase()}</span><span className={c.colCount}>{cards.length}</span>
                        </h3>
                        {cards.map(x => {
                          const hook = hookOf(x)
                          const nextCol = neighborColumn(x.column, 1)
                          const prevCol = neighborColumn(x.column, -1)
                          return (
                            <article
                              key={x.id} data-card={x.id} draggable onDragStart={dragStart(x.id)} onDragEnd={dragEnd}
                              className={`${c.bcard} ${x.id === cur?.id ? c.bcardSel : ''} ${dragging === x.id ? c.bcardDrag : ''}`}
                            >
                              <button type="button" data-pick className={c.cardPick} aria-pressed={x.id === cur?.id} onClick={() => pick(x.id)}>
                                <span className={c.cardTags}>
                                  <span className={`${c.stage} ${c[`stage${x.funnel}`]}`}>{x.funnel}</span>
                                  {x.keyword && <span className={c.tag}>{x.keyword}</span>}
                                </span>
                                <span className={c.cardHook}>{hook}</span>
                                <span className={c.cardSrc}>{sourceLine(x)}</span>
                              </button>
                              {x.column === 'posted' && (
                                <span className={c.cardStats}>
                                  {x.posted_at ? `Posté le ${shortDate(dayKeyAt(new Date(x.posted_at), tz))}` : 'Posté'}
                                  {x.instagram_url ? ' · lien ajouté' : ''}
                                </span>
                              )}
                              <div className={c.cardMoves}>
                                {prevCol && (
                                  <button type="button" data-move="back" className={c.iconBtn} aria-label={`Remettre « ${hook} » dans ${COLUMN_LABEL[prevCol]}`} onClick={() => move(x.id, prevCol, 'back')}>
                                    <Icon name="back" size={12} width={2.2} />
                                  </button>
                                )}
                                {nextCol && (
                                  <button type="button" data-move="next" className={c.moveBtn} aria-label={`${NEXT_ARIA[x.column]} « ${hook} »`} onClick={() => move(x.id, nextCol, 'next')}>
                                    {NEXT_LABEL[x.column]}<Icon name="arrow" size={12} width={2.2} />
                                  </button>
                                )}
                              </div>
                            </article>
                          )
                        })}
                        {cards.length === 0 && <div className={c.colEmpty}>{dragging ? 'Dépose la carte ici' : 'Rien ici pour l’instant'}</div>}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
            <p role="status" className={c.moveMsg}>{notice}</p>
            {store.removedIdea && (
              <p role="status" className={c.undo}>
                <span className={c.undoText}>Idée supprimée : « {hookOf(store.removedIdea.idea)} ».</span>
                <button type="button" data-idea-undo className={c.undoBtn} onClick={undoDel}>Annuler</button>
              </p>
            )}
          </section>

          <section aria-labelledby="st-perf" className={c.card} style={{ gap: 12 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
              <div className={c.labelRow}>
                <h2 id="st-perf" className={c.h2}>Tes derniers réels</h2>
                <DemoBadge />
              </div>
              <span className={c.note}>Ton habituel : {formatViews(demo.myUsualViews)} vues · lu sur ton compte chaque nuit</span>
            </div>
            <div className={c.perfGrid}>
              {mine.map(r => {
                const a = r.views / demo.myUsualViews
                const chain = r.keyword
                  ? [`${formatViews(r.views)} vues`, `${r.comments} commentaires`, ...(r.dms ? [`${r.dms} DM`] : []), ...(r.calls ? [`${r.calls} appel${r.calls > 1 ? 's' : ''}`] : [])].join(' → ')
                  : `${formatViews(r.views)} vues · pas d’appel à l’action`
                return (
                  <div key={r.id} className={`${c.perf} ${bestId?.id === r.id && a >= 1.5 ? c.perfBest : ''}`}>
                    <span className={c.perfTop}>
                      <span>{shortDate(dayKeyAt(new Date(r.posted_at), tz))} · {r.keyword ? `Mot-clé ${r.keyword}` : 'Sans mot-clé'}</span>
                      <span className={c.mono} style={{ color: a >= 1.5 ? 'var(--rs-gold-light)' : a >= 1 ? 'var(--rs-text-2)' : 'var(--rs-soft)' }}>{formatAlpha(a)}</span>
                    </span>
                    <span className={c.perfTitle}>{r.title}</span>
                    <span className={c.perfLine}>{chain}</span>
                  </div>
                )
              })}
            </div>
          </section>
        </div>

        {ready && cur && (
          <section aria-labelledby="st-script" className={`${c.card} ${c.script}`}>
            <div className={c.origin}>
              {personal ? (
                <>
                  <span className={c.label} style={{ letterSpacing: '0.12em' }}>TON IDÉE</span>
                  <span className={c.originText}>Notée le {shortDate(dayKeyAt(new Date(cur.created_at), tz))} · tout le texte est de toi</span>
                </>
              ) : (
                <>
                  <span className={c.label} style={{ letterSpacing: '0.12em' }}>
                    LE RÉEL D’ORIGINE{cur.source?.alpha != null ? ` · ${formatAlpha(cur.source.alpha)}` : ''}
                  </span>
                  <span className={c.originText}>
                    {cur.source?.handle ? `${cur.source.handle} : ` : ''}{cur.source?.hook ? `« ${cur.source.hook} »` : 'Réel de la veille'}
                  </span>
                </>
              )}
            </div>
            <h2 id="st-script" className={c.scriptHook}>« {hookOf(cur)} »</h2>

            {script.length === 0 ? (
              <p className={c.noScript}>
                Pas encore de script : l’IA l’écrira à partir du réel d’origine, dans ta méthode et avec tes mots. Elle arrive à une prochaine étape.
              </p>
            ) : (
              <>
                <div className={c.scriptHead}>
                  <span className={c.label} style={{ letterSpacing: '0.12em' }}>
                    LE SCRIPT{nVersions > 1 ? ` · VERSION ${vIdx + 1}/${nVersions}` : ''} · ≈ {timing.total} s
                  </span>
                  <span className={c.note} style={{ fontSize: 12.5 }}>Clique sur une phrase pour la modifier</span>
                </div>
                <ol className={c.lines}>
                  {script.map((s, i) => {
                    const editing = edit === i
                    const key = lineKey(i, script.length)
                    const middle = i > 0 && i < script.length - 1
                    const name = lineName(i, script.length)
                    return (
                      <li key={`${cur.id}-${vIdx}-${i}`} className={`${c.line} ${editing ? c.lineEditing : ''}`}>
                        <span className={c.lineMeta}>
                          <span className={`${c.lineKey} ${i === 0 || i === script.length - 1 ? c.lineKeyGold : ''}`}>{key}</span>
                          <span className={c.lineTime}>{timing.labels[i]}</span>
                        </span>
                        {editing ? (
                          <span className={c.editBox}>
                            <textarea
                              ref={editRef} rows={3} className={c.textarea} aria-label={`Texte de ${name}`}
                              value={s} maxLength={LINE_MAX_CHARS}
                              onChange={e => setLine(i, e.target.value)}
                              onBlur={() => store.flushIdea(cur.id)}
                              onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); doneEdit() } }}
                            />
                            <span className={c.editBtns}>
                              <button type="button" className={c.btnGold} onClick={doneEdit}>Terminé</button>
                              {!personal && lineChanged(cur, i) && (
                                <button type="button" className={c.btnLine} onClick={() => change(x => revertLine(x, i), 'le retour au texte de l’IA')}>Revenir au texte de l’IA</button>
                              )}
                              {middle && script.length > SCRIPT_MIN_LINES && (
                                <button type="button" className={c.btnLine} onClick={() => remove(i)}>
                                  <Icon name="minus" size={13} width={2.2} />Retirer la phrase
                                </button>
                              )}
                            </span>
                          </span>
                        ) : (
                          <button type="button" data-line-btn={i} className={c.lineBtn} aria-label={`Modifier ${name} : ${s.trim() || 'vide'}`} onClick={() => setEdit(i)}>
                            <span>
                              {s.trim()
                                ? riskParts(s).map((p, j) => <span key={j} className={p.risky ? c.risky : undefined}>{p.text}</span>)
                                : <span className={c.lineEmpty}>{i === script.length - 1 ? 'L’appel : « Commente … »' : 'Phrase à écrire'}</span>}
                            </span>
                            <Icon name="pen" size={14} stroke="var(--rs-soft)" width={1.8} className={c.pen} />
                          </button>
                        )}
                      </li>
                    )
                  })}
                </ol>
                <div className={c.lineTools}>
                  <button type="button" data-add-line className={c.btnLine} disabled={script.length >= SCRIPT_MAX_LINES} onClick={add}>
                    <Icon name="plus" size={13} width={2.2} />Ajouter une phrase
                  </button>
                  <span className={c.note} style={{ fontSize: 12.5 }}>
                    {script.length} phrases · de {SCRIPT_MIN_LINES} à {SCRIPT_MAX_LINES}
                  </span>
                </div>

                <section aria-labelledby="st-check" className={c.checks}>
                  <div className={c.checksHead}>
                    <h3 id="st-check" className={c.h2sm} style={{ fontSize: 15 }}>Avant de tourner</h3>
                    <span className={c.mono} aria-live="polite" style={{ fontSize: 13, color: nOk === checks.length ? 'var(--rs-gold-light)' : 'var(--rs-warn)' }}>
                      {nOk} / {checks.length}<span className={c.srOnly}> vérifications passées</span>
                    </span>
                  </div>
                  <ul className={c.checkList}>
                    {checks.map(k => (
                      <li key={k.key} className={c.check}>
                        <Icon name={k.ok ? 'check' : 'warn'} size={17} stroke={k.ok ? 'var(--rs-gold)' : 'var(--rs-warn)'} style={{ marginTop: 2 }} />
                        <span className={c.checkText}>
                          <span className={c.checkLabel}>{k.label}</span>
                          {k.hint && <span className={c.checkHint}>{k.hint}</span>}
                        </span>
                        <span className={c.checkVal}>{k.value}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              </>
            )}

            {cur.plan && <span className={c.meta}><Icon name="camera" size={15} stroke="var(--rs-muted)" width={1.8} />{cur.plan}</span>}
            {cur.goal && <span className={c.meta}><Icon name="goal" size={15} stroke="var(--rs-muted)" width={1.8} />{cur.goal}</span>}
            {posted && (
              <div className={c.postedRow}>
                <span className={c.meta} style={{ color: 'var(--rs-gold-light)' }}><Icon name="check" size={15} stroke="var(--rs-gold)" />Posté le {posted}</span>
                {cur.instagram_url ? (
                  <>
                    <a href={cur.instagram_url} target="_blank" rel="noopener noreferrer" className={c.btnGhost}>
                      <Icon name="ext" size={14} width={1.8} />Voir le réel sur Instagram
                    </a>
                    <button type="button" data-link-btn className={c.btnGhost} onClick={() => setDialog({ kind: 'posted', id: cur.id, from: 'panel' })}>Modifier le lien</button>
                  </>
                ) : (
                  <button type="button" data-link-btn className={c.btnGhost} onClick={() => setDialog({ kind: 'posted', id: cur.id, from: 'panel' })}>
                    <Icon name="plus" size={13} width={2.2} />Lien du réel Instagram
                  </button>
                )}
              </div>
            )}
            <div className={c.row8}>
              <button
                ref={playBtn} type="button" className={`${c.btnGold} ${c.bigBtn}`} style={{ gap: 8 }}
                disabled={!script.length || hasEmpty} title={hasEmpty ? 'Écris toutes les phrases avant de tourner' : undefined}
                onClick={() => { stopEdit(); setPrompter(true) }}
              >
                <Icon name="play" size={16} />Mode tournage
              </button>
              <button
                type="button" className={c.bigLine} disabled={nVersions < 2}
                title={nVersions < 2 ? (personal ? 'Ton idée : une seule version, la tienne' : 'Une seule version pour ce script') : undefined}
                onClick={() => { stopEdit(); change(x => ({ ...x, version_index: (vIdx + 1) % nVersions }), 'le changement de version') }}
              >
                Autre version
              </button>
              <button type="button" data-delete-idea className={c.btnDanger} onClick={del}>
                <Icon name="trash" size={14} width={1.9} />Supprimer l’idée
              </button>
            </div>
            <p className={c.small} style={{ margin: 0 }}>
              Jamais de promesse de gains dans les scripts : l’IA garde l’angle méthode et mental, et la vérification repère les mots à risque si tu modifies une phrase.
            </p>
          </section>
        )}
      </div>

      {prompter && cur && script.length > 0 && (
        <Prompter
          lines={script} durations={timing.durations} returnFocus={playBtn}
          onClose={() => setPrompter(false)}
          onDone={() => {
            setPrompter(false)
            const before = cur.column
            store.changeIdea(cur.id, x => markShot([x], x.id, new Date())[0], 'click', 'le passage dans Tourné')
            if (before !== 'shot' && before !== 'posted') setNotice(`Déplacé dans ${COLUMN_LABEL.shot} : « ${hookOf(cur)} »`)
          }}
        />
      )}

      {dialog?.kind === 'new' && (
        <NewIdeaDialog
          newId={store.newId}
          onClose={() => setDialog(null)}
          onCreate={idea => {
            store.createIdea(idea)
            setSel(idea.id)
            setDialog(null)
            setNotice(`Ajoutée dans ${COLUMN_LABEL.idea} : « ${idea.hook} »`)
          }}
          returnFocus={id => (id ? document.querySelector<HTMLElement>(`[data-card="${id}"] [data-pick]`) : document.querySelector<HTMLElement>('[data-new-idea]'))}
        />
      )}
      {postedIdea && (
        <PostedDialog
          idea={postedIdea}
          hook={hookOf(postedIdea)}
          onClose={() => setDialog(null)}
          onSave={url => {
            setDialog(null)
            if (url !== postedIdea.instagram_url) store.changeIdea(postedIdea.id, x => ({ ...x, instagram_url: url }), 'click', 'le lien du réel Instagram')
          }}
          returnFocus={() => (dialog?.kind === 'posted' && dialog.from === 'panel' ? document.querySelector<HTMLElement>('[data-link-btn]') : null) ?? cardButton(postedIdea.id)}
        />
      )}
    </>
  )
}
