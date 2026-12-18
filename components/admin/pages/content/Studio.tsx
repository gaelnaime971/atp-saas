'use client'

import { useEffect, useRef, useState, type DragEvent } from 'react'
import {
  COLUMN_LABEL, currentScript, formatAlpha, formatViews, lineChanged, neighborColumn, riskParts, scriptChecks,
  scriptTiming, shortDate, weekGoal, WEEK_GOAL,
} from '@/lib/content/content'
import { dayKeyAt } from '@/lib/productivity/store'
import { BOARD_COLUMNS, type BoardColumn, type ContentData, type StudioIdea } from '@/lib/content/types'
import { Icon } from './icons'
import Prompter from './Prompter'
import c from './content.module.css'

interface Props {
  data: ContentData
  now: Date
  tz: string
  sel: string
  setSel: (id: string) => void
  moved: { id: string; to: BoardColumn } | null
  onMove: (id: string, to: BoardColumn) => void
  onShot: (id: string) => void
  onPatch: (id: string, f: (x: StudioIdea) => StudioIdea) => void
  onOpenVeille: () => void
}

const NEXT_LABEL: Partial<Record<BoardColumn, string>> = { idea: 'Écrire le script', script: 'Tourné', shot: 'Posté' }
const NEXT_ARIA: Partial<Record<BoardColumn, string>> = { idea: 'Écrire le script de', script: 'Marquer comme tourné :', shot: 'Marquer comme posté :' }

export default function Studio({ data, now, tz, sel, setSel, moved, onMove, onShot, onPatch, onOpenVeille }: Props) {
  const ideas = data.ideas
  const cur = ideas.find(x => x.id === sel) ?? ideas[0]
  const [dragging, setDragging] = useState<string | null>(null)
  const [over, setOver] = useState<BoardColumn | null>(null)
  const [edit, setEdit] = useState<number | null>(null)
  const [prompter, setPrompter] = useState(false)
  const dragId = useRef<string | null>(null)
  const focusAfterMove = useRef<{ id: string; dir: 'next' | 'back' } | null>(null)
  const playBtn = useRef<HTMLButtonElement>(null)
  const editRef = useRef<HTMLTextAreaElement>(null)
  const editReturn = useRef<number | null>(null)

  const hookOf = (x: StudioIdea) => currentScript(x)[0] ?? x.source_hook
  const goal = weekGoal(ideas, now, tz)

  // Déplacée au clavier : le focus suit la carte dans sa nouvelle colonne.
  useEffect(() => {
    const f = focusAfterMove.current
    if (!f) return
    focusAfterMove.current = null
    const card = document.querySelector<HTMLElement>(`[data-card="${f.id}"]`)
    const btn = card?.querySelector<HTMLElement>(`[data-move="${f.dir}"]`) ?? card?.querySelector<HTMLElement>('[data-move]') ?? card?.querySelector<HTMLElement>('[data-pick]')
    btn?.focus()
  })

  // Édition d'une phrase : focus dans le champ ; à la fin, retour sur la phrase.
  useEffect(() => {
    if (edit !== null) { editRef.current?.focus(); return }
    if (editReturn.current === null) return
    document.querySelector<HTMLElement>(`[data-line-btn="${editReturn.current}"]`)?.focus()
    editReturn.current = null
  }, [edit])

  const pick = (id: string) => { setSel(id); setEdit(null) }
  const moveKb = (id: string, to: BoardColumn, dir: 'next' | 'back') => {
    focusAfterMove.current = { id, dir }
    setEdit(null)
    onMove(id, to)
  }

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
    const x = id && ideas.find(i => i.id === id)
    if (!x || x.column === col) return
    setEdit(null)
    onMove(x.id, col)
  }

  const movedIdea = moved && ideas.find(x => x.id === moved.id)
  const moveMsg = movedIdea ? `Déplacé dans ${COLUMN_LABEL[moved.to]} : « ${hookOf(movedIdea)} »` : ''

  // ─── Script de l'idée choisie ───
  const script = cur ? currentScript(cur) : []
  const timing = scriptTiming(script)
  const checks = cur && script.length ? scriptChecks(script, cur.keyword) : []
  const nOk = checks.filter(x => x.ok).length
  const nVersions = cur?.script_versions.length ?? 0
  const vIdx = nVersions ? ((cur!.version_index % nVersions) + nVersions) % nVersions : 0
  const lastLine = script.length - 1
  const setLine = (i: number, text: string | undefined) => cur && onPatch(cur.id, x => {
    const ov = { ...(x.edits[vIdx] ?? {}) }
    if (text === undefined) delete ov[i]
    else ov[i] = text
    return { ...x, edits: { ...x.edits, [vIdx]: ov } }
  })
  const doneEdit = () => { editReturn.current = edit; setEdit(null) }
  const goalLine = cur && cur.column === 'posted' && cur.posted_at
    ? `Posté le ${shortDate(dayKeyAt(new Date(cur.posted_at), tz))}${cur.result ? ` · ${cur.result.calls} appel${cur.result.calls > 1 ? 's' : ''} coaching` : ''}`
    : cur?.goal ?? ''

  // ─── Mes derniers réels ───
  const mine = [...data.myReels].sort((a, b) => b.posted_at.localeCompare(a.posted_at)).slice(0, 3)
  const bestId = mine.reduce<{ id: string; a: number } | null>((b, r) => {
    const a = r.views / data.myUsualViews
    return !b || a > b.a ? { id: r.id, a } : b
  }, null)

  return (
    <>
      <section aria-labelledby="st-week" className={`${c.card} ${c.week}`}>
        <div className={c.weekHead}>
          <h2 id="st-week" className={c.h2sm}>Objectif : {WEEK_GOAL} réels cette semaine</h2>
          <span className={c.note}>{goal.rangeLabel} · {goal.leftLabel}</span>
          <span className={c.weekNext}>{goal.next}</span>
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
          {goal.slots.length === 0 && <li className={c.weekEmpty}>Aucun réel en préparation.</li>}
        </ol>
        <div className={c.weekN}>
          <span className={c.weekBig} style={{ color: goal.posted >= WEEK_GOAL ? 'var(--rs-gold-light)' : 'var(--rs-text)' }}>{goal.posted}</span>
          <span className={c.note} style={{ color: 'var(--rs-soft)' }}>/ {WEEK_GOAL} postés</span>
        </div>
      </section>

      <div className={c.split}>
        <div className={c.studioLeft}>
          <section aria-labelledby="st-board" style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className={c.boardHead}>
              <h2 id="st-board" className={c.h2}>Tes réels en préparation</h2>
              <span className={c.note}>Glisse une carte vers une autre colonne, ou utilise ses flèches</span>
            </div>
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
                              <span className={c.cardSrc}>D’après {x.source_handle} · {formatAlpha(x.source_alpha)}</span>
                            </button>
                            {x.column === 'posted' && (
                              <span className={c.cardStats}>
                                {x.result ? `${formatViews(x.result.views)} vues · ${x.result.dms} DM · ${x.result.calls} appel${x.result.calls > 1 ? 's' : ''}` : 'Chiffres au prochain relevé'}
                              </span>
                            )}
                            <div className={c.cardMoves}>
                              {prevCol && (
                                <button type="button" data-move="back" className={c.iconBtn} aria-label={`Remettre « ${hook} » dans ${COLUMN_LABEL[prevCol]}`} onClick={() => moveKb(x.id, prevCol, 'back')}>
                                  <Icon name="back" size={12} width={2.2} />
                                </button>
                              )}
                              {nextCol && (
                                <button type="button" data-move="next" className={c.moveBtn} aria-label={`${NEXT_ARIA[x.column]} « ${hook} »`} onClick={() => moveKb(x.id, nextCol, 'next')}>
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
            <p role="status" className={c.moveMsg}>{moveMsg}</p>
          </section>

          <section aria-labelledby="st-perf" className={c.card} style={{ gap: 12 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
              <h2 id="st-perf" className={c.h2}>Tes derniers réels</h2>
              <span className={c.note}>Ton habituel : {formatViews(data.myUsualViews)} vues · lu sur ton compte chaque nuit</span>
            </div>
            <div className={c.perfGrid}>
              {mine.map(r => {
                const a = r.views / data.myUsualViews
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

        {cur && (
          <section aria-labelledby="st-script" className={`${c.card} ${c.script}`}>
            <div className={c.origin}>
              <span className={c.label} style={{ letterSpacing: '0.12em' }}>LE RÉEL D’ORIGINE · {formatAlpha(cur.source_alpha)}</span>
              <span className={c.originText}>{cur.source_handle} : « {cur.source_hook} »</span>
            </div>
            <h2 id="st-script" className={c.scriptHook}>« {script[0] ?? cur.source_hook} »</h2>

            {script.length === 0 ? (
              <p className={c.noScript}>
                Pas encore de script : l’IA l’écrira à partir de ce réel, dans ta méthode et avec tes mots. Elle arrive à l’étape suivante.
              </p>
            ) : (
              <>
                <div className={c.scriptHead}>
                  <span className={c.label} style={{ letterSpacing: '0.12em' }}>LE SCRIPT · VERSION {vIdx + 1}/{nVersions} · ≈ {timing.total} s</span>
                  <span className={c.note} style={{ fontSize: 12.5 }}>Clique sur une phrase pour la modifier</span>
                </div>
                <ol className={c.lines}>
                  {script.map((s, i) => {
                    const editing = edit === i
                    const key = i === 0 ? 'HOOK' : i === lastLine ? 'APPEL' : String(i)
                    return (
                      <li key={`${cur.id}-${vIdx}-${i}`} className={`${c.line} ${editing ? c.lineEditing : ''}`}>
                        <span className={c.lineMeta}>
                          <span className={`${c.lineKey} ${i === 0 || i === lastLine ? c.lineKeyGold : ''}`}>{key}</span>
                          <span className={c.lineTime}>{timing.labels[i]}</span>
                        </span>
                        {editing ? (
                          <span className={c.editBox}>
                            <textarea
                              ref={editRef} rows={3} className={c.textarea} aria-label={`Texte de la phrase ${i + 1}`} value={s}
                              onChange={e => setLine(i, e.target.value)}
                              onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); doneEdit() } }}
                            />
                            <span className={c.editBtns}>
                              <button type="button" className={c.btnGold} onClick={doneEdit}>Terminé</button>
                              {lineChanged(cur, i) && (
                                <button type="button" className={c.btnLine} onClick={() => setLine(i, undefined)}>Revenir au texte de l’IA</button>
                              )}
                            </span>
                          </span>
                        ) : (
                          <button type="button" data-line-btn={i} className={c.lineBtn} aria-label={`Modifier la phrase ${i + 1} : ${s}`} onClick={() => setEdit(i)}>
                            <span>
                              {riskParts(s).map((p, j) => <span key={j} className={p.risky ? c.risky : undefined}>{p.text}</span>)}
                            </span>
                            <Icon name="pen" size={14} stroke="var(--rs-soft)" width={1.8} className={c.pen} />
                          </button>
                        )}
                      </li>
                    )
                  })}
                </ol>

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
            {goalLine && <span className={c.meta}><Icon name="goal" size={15} stroke="var(--rs-muted)" width={1.8} />{goalLine}</span>}
            <div className={c.row8}>
              <button ref={playBtn} type="button" className={`${c.btnGold} ${c.bigBtn}`} style={{ gap: 8 }} disabled={!script.length} onClick={() => { setEdit(null); setPrompter(true) }}>
                <Icon name="play" size={16} />Mode tournage
              </button>
              <button
                type="button" className={c.bigLine} disabled={nVersions < 2}
                title={nVersions < 2 ? 'Une seule version pour ce script' : undefined}
                onClick={() => { setEdit(null); onPatch(cur.id, x => ({ ...x, version_index: (vIdx + 1) % nVersions })) }}
              >
                Autre version
              </button>
              {script.length === 0 && <button type="button" className={c.btnLine} style={{ height: 44, borderRadius: 12 }} onClick={onOpenVeille}>Retour à la veille</button>}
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
          onDone={() => { setPrompter(false); onShot(cur.id) }}
        />
      )}
    </>
  )
}
