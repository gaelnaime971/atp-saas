'use client'

import { useEffect, useRef, useState } from 'react'
import {
  RITUAL_ICONS, RITUAL_MAX, NAME_MAX, NOTE_MAX, URL_MAX, DURATION_STEPS, BUFFER_OPTIONS, DEFAULT_ROUTINE_URL, URL_REFUSED,
  ritualTimes, sortByTime, placedForSession, stepWarnings, addStep, removeStep, restoreStep, moveInChain,
  nextDuration, nextBuffer, ritualProblem, cleanStep, isSafePageUrl, iconCategory, actSummary, JOURNAL_AFTER,
  type RitualDef, type RitualStepDef, type RemovedStep, type StepWarning,
} from '@/lib/productivity/ritual'
import { hm, durTxt } from '@/lib/productivity/format'
import { Icon, catColor, catTint } from './parts'
import e from './ritual-editor.module.css'

/**
 * Panneau « Modifier mon rituel » (maquette-productivite-rituel.html).
 * Enregistrement automatique : tout de suite pour un clic, après une courte
 * pause pour la saisie. Un rituel invalide (nom vide, adresse refusée) n'est
 * pas enregistré : le panneau le dit. Échec d'écriture : le panneau le dit
 * et propose de réessayer.
 */

interface Props {
  /** Rituel du jour (celui qui s'affiche sur la page). */
  def: RitualDef
  /** Rituel par défaut (durées réglées), pour « Rétablir ». */
  defaultDef: RitualDef
  /** Ouverture US et fin de session servant aux horaires (aujourd'hui, ou la prochaine séance). */
  open: number
  sessionEnd: number
  /** Enregistre à partir d'aujourd'hui. steps null = rituel par défaut. true si l'écriture a réussi. */
  onSave: (steps: RitualStepDef[] | null, buffer: number) => Promise<boolean>
}

type Status = { kind: 'idle' | 'saving' | 'saved' | 'error' | 'invalid'; text?: string }

const TYPING_DELAY = 700
const newId = () => `e${Date.now().toString(36)}`

export default function RitualEditor({ def, defaultDef, open, sessionEnd, onSave }: Props) {
  const [draft, setDraft] = useState<RitualDef>(() => ({ steps: sortByTime(def.steps, open, def.buffer), buffer: def.buffer }))
  // Version vérifiée (après la pause de saisie) : les messages d'erreur des champs la suivent.
  const [checked, setChecked] = useState<RitualDef>(draft)
  const [openId, setOpenId] = useState('')
  const [undo, setUndo] = useState<RemovedStep | null>(null)
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const focusAfter = useRef<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inflight = useRef(false)
  const queued = useRef<{ steps: RitualStepDef[] | null; buffer: number; note?: string } | null>(null)
  const latest = useRef<{ steps: RitualStepDef[] | null; buffer: number; note?: string }>({ steps: draft.steps, buffer: draft.buffer })
  const saveRef = useRef(onSave)
  useEffect(() => { saveRef.current = onSave })

  // Une écriture à la fois ; la dernière version demandée part ensuite.
  const send = (req: { steps: RitualStepDef[] | null; buffer: number; note?: string }) => {
    latest.current = req
    if (inflight.current) { queued.current = req; return }
    inflight.current = true
    setStatus({ kind: 'saving' })
    void saveRef.current(req.steps, req.buffer).then(ok => {
      inflight.current = false
      const next = queued.current
      queued.current = null
      if (next) { send(next); return }
      setStatus(ok ? { kind: 'saved', text: req.note } : { kind: 'error' })
    })
  }
  const sendRef = useRef(send)
  useEffect(() => { sendRef.current = send })

  // Panneau fermé pendant une saisie : on enregistre tout de suite ce qui attendait.
  useEffect(() => () => {
    if (!timer.current) return
    clearTimeout(timer.current)
    timer.current = null
    sendRef.current(latest.current)
  }, [])

  // Focus après un ajout (champ « Nom ») ou une suppression (« Annuler »).
  useEffect(() => {
    if (!focusAfter.current) return
    rootRef.current?.querySelector<HTMLElement>(focusAfter.current)?.focus()
    focusAfter.current = null
  })

  /** Applique une modification. Clic : enregistrée tout de suite ; saisie : après une pause. */
  const commit = (next: RitualDef, how: 'click' | 'typing', note?: string) => {
    setDraft(next)
    if (timer.current) { clearTimeout(timer.current); timer.current = null }
    const run = () => {
      timer.current = null
      setChecked(next)
      // Réglages d'une autre action (WHOOP d'une étape devenue « Mode focus »…) :
      // gardés dans le brouillon pour un retour en arrière, jamais enregistrés.
      const steps = next.steps.map(cleanStep)
      const problem = ritualProblem({ steps, buffer: next.buffer })
      if (problem) {
        setStatus({ kind: 'invalid', text: problem })
        return
      }
      send({ steps, buffer: next.buffer, note })
    }
    if (how === 'click') run()
    else timer.current = setTimeout(run, TYPING_DELAY)
  }
  const steps = draft.steps
  const B = draft.buffer
  const setSteps = (list: RitualStepDef[], how: 'click' | 'typing' = 'click') => {
    setUndo(null)
    commit({ steps: list, buffer: B }, how)
  }
  const patch = (id: string, o: Partial<RitualStepDef>, how: 'click' | 'typing' = 'click') =>
    setSteps(steps.map(x => (x.id === id ? { ...x, ...o } : x)), how)
  const patchSorted = (id: string, o: Partial<RitualStepDef>) =>
    setSteps(sortByTime(steps.map(x => (x.id === id ? { ...x, ...o } : x)), open, B))

  const T = ritualTimes(steps, open, B)
  const placed = placedForSession(steps, open, B)
  const warns = stepWarnings(steps, open, B)
  const chain = steps.filter(x => !x.fixed).map(x => x.id)
  const byId = Object.fromEntries(placed.map(p => [p.step.id, p])) as Record<string, (typeof placed)[number]>
  const addOff = steps.length >= RITUAL_MAX
  const name = (x: { name: string }) => x.name.trim() || 'Sans nom'

  const warnText = (w: StepWarning | null) => !w ? ''
    : w.kind === 'after-open' ? `Finit après l’ouverture US de ${hm(open)} : avance-la ou raccourcis-la.`
      : w.kind === 'overlap' ? `Chevauche « ${name(w.other.step)} » (${hm(w.other.s)} – ${hm(w.other.e)}).`
        : 'Commence avant 05:00 : raccourcis une étape.'

  const add = () => {
    const id = newId()
    const list = addStep(steps, id, open, B)
    if (!list) return
    setOpenId(id)
    setSteps(list)
    focusAfter.current = `#pv-re-n-${id}`
  }
  const del = (x: RitualStepDef) => {
    const r = removeStep(steps, x.id)
    setOpenId('')
    commit({ steps: r.steps, buffer: B }, 'click')
    setUndo(r.removed)
    focusAfter.current = '[data-undo]'
  }
  const restore = () => {
    if (!undo) return
    setOpenId(undo.step.id)
    setSteps(restoreStep(steps, undo, open, B))
  }
  const setBuffer = (v: number) => {
    setUndo(null)
    commit({ steps: sortByTime(steps, open, v), buffer: v }, 'click')
  }
  const reset = () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null }
    const d = { steps: sortByTime(defaultDef.steps, open, defaultDef.buffer), buffer: defaultDef.buffer }
    setDraft(d)
    setChecked(d)
    setUndo(null)
    setOpenId('')
    send({ steps: null, buffer: defaultDef.buffer, note: 'Rituel par défaut rétabli.' })
  }
  const retry = () => send(latest.current)

  // Aperçu de la frise : étapes, puis session et journal.
  const pv = [
    ...placed.map(p => ({ k: p.step.id, ico: p.step.ico as string, short: name(p.step), t: hm(p.s), mine: true })),
    { k: 'session', ico: 'session', short: 'Session', t: hm(open), mine: false },
    { k: 'journal', ico: 'journal', short: 'Journal', t: hm(sessionEnd + JOURNAL_AFTER), mine: false },
  ]

  const statusTxt = status.kind === 'saving' ? 'Enregistrement…'
    : status.kind === 'error' ? 'Pas enregistré : vérifie ta connexion.'
      : status.kind === 'invalid' ? `Pas enregistré : ${status.text}`
        : status.text ?? 'Enregistré automatiquement'
  const bad = status.kind === 'error' || status.kind === 'invalid'

  return (
    <div ref={rootRef} className={e.editor}>
      <p className={e.intro}>
        Tes étapes avant l’ouverture US. Celles « avant la session » s’enchaînent toutes seules pour finir à l’heure. Tes changements comptent dès aujourd’hui, ton historique ne bouge pas.
      </p>

      <div className={e.preview}>
        <span className={e.kick}>APERÇU · TA FRISE</span>
        <ol aria-label="Aperçu de la frise du rituel" className={e.pvList} style={{ gridTemplateColumns: `repeat(${pv.length}, minmax(0, 1fr))` }}>
          {pv.map((x, i) => (
            <li key={x.k} className={e.pvItem}>
              {i < pv.length - 1 && <span aria-hidden="true" className={e.pvLine} />}
              <span aria-hidden="true" className={`${e.pvNode} ${x.mine ? e.pvNodeOn : ''}`}><Icon name={x.ico} size={15} /></span>
              <span className={e.pvName}>{x.short}</span>
              <span className={e.pvTime}>{x.t}</span>
            </li>
          ))}
        </ol>
      </div>

      {undo && (
        <div role="status" className={e.undo}>
          <span>« {name(undo.step)} » supprimée.</span>
          <button type="button" data-undo className={e.undoBtn} onClick={restore}>Annuler</button>
        </div>
      )}

      <div className={e.steps}>
        {steps.map(x => {
          const t = T[x.id]
          const isOpen = openId === x.id
          const ci = chain.indexOf(x.id)
          const label = name(x)
          const warn = warnText(warns[x.id] ?? null)
          const cat = iconCategory(x.ico)
          const nextChain = ci >= 0 && ci < chain.length - 1 ? byId[chain[ci + 1]] : null
          const ck = checked.steps.find(y => y.id === x.id)
          const nameErr = ck && !ck.name.trim() ? 'Donne un nom à l’étape : sans nom, elle n’est pas enregistrée.' : null
          const urlErr = ck && ck.act === 'page' && !isSafePageUrl(ck.url) ? URL_REFUSED : null
          const meta = `${hm(t.s)} – ${hm(t.e)} · ${durTxt(x.d)} · ${x.fixed ? 'heure fixe · ' : ''}${actSummary(x)}`
          const canDec = DURATION_STEPS.some(n => n < x.d)
          const canInc = DURATION_STEPS.some(n => n > x.d)
          return (
            <div key={x.id} className={`${e.step} ${isOpen ? e.stepOpen : warn ? e.stepWarn : ''}`}>
              <button type="button" className={e.head} aria-expanded={isOpen} aria-controls={`pv-re-b-${x.id}`} onClick={() => setOpenId(isOpen ? '' : x.id)}>
                <span aria-hidden="true" className={e.headIco} style={{ background: catTint(cat, 0.12), color: catColor(cat) }}><Icon name={x.ico} size={18} /></span>
                <span className={e.headText}>
                  <span className={e.headName}>{label}</span>
                  <span className={e.headMeta} style={warn ? { color: 'var(--pv-warn-light)' } : undefined}>{meta}</span>
                </span>
                <span aria-hidden="true" className={e.chev} style={{ transform: isOpen ? 'rotate(180deg)' : 'none', display: 'inline-flex' }}><Icon name="chevD" size={18} stroke="var(--pv-muted)" width={2} /></span>
              </button>
              {isOpen && (
                <div id={`pv-re-b-${x.id}`} className={e.body}>
                  <div className={e.field}>
                    <label htmlFor={`pv-re-n-${x.id}`} className={e.kick}>NOM</label>
                    <input
                      id={`pv-re-n-${x.id}`} type="text" className={`${e.input} ${nameErr ? e.inputBad : ''}`} value={x.name} maxLength={NAME_MAX}
                      placeholder="Ex. Lecture du plan" aria-invalid={!!nameErr || undefined} aria-describedby={nameErr ? `pv-re-ne-${x.id}` : undefined}
                      onChange={ev => patch(x.id, { name: ev.target.value.slice(0, NAME_MAX) }, 'typing')}
                    />
                    {nameErr && <p id={`pv-re-ne-${x.id}`} className={e.err}>{nameErr}</p>}
                  </div>
                  <div className={e.field}>
                    <label htmlFor={`pv-re-d-${x.id}`} className={e.kick}>DÉTAIL · FACULTATIF</label>
                    <input
                      id={`pv-re-d-${x.id}`} type="text" className={e.input} value={x.note ?? ''} maxLength={NOTE_MAX}
                      placeholder="Ex. check-in, biais, niveaux, plan" aria-describedby={`pv-re-dh-${x.id}`}
                      onChange={ev => patch(x.id, { note: ev.target.value.slice(0, NOTE_MAX) }, 'typing')}
                    />
                    <span id={`pv-re-dh-${x.id}`} className={e.hint}>S’affiche sous l’étape dans ta journée.</span>
                  </div>

                  <div className={e.field8}>
                    <span id={`pv-re-i-${x.id}`} className={e.kick}>ICÔNE</span>
                    <div role="group" aria-labelledby={`pv-re-i-${x.id}`} className={e.icons}>
                      {RITUAL_ICONS.map(ic => (
                        <button key={ic.k} type="button" className={e.icon} aria-pressed={x.ico === ic.k} aria-label={ic.label} title={ic.label} onClick={() => patch(x.id, { ico: ic.k })}>
                          <Icon name={ic.k} size={18} />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={e.field8}>
                    <span id={`pv-re-q-${x.id}`} className={e.kick}>QUAND</span>
                    <div role="group" aria-labelledby={`pv-re-q-${x.id}`} className={e.segs}>
                      <button type="button" className={e.seg} aria-pressed={!x.fixed} onClick={() => patchSorted(x.id, { fixed: false })}>Avant la session</button>
                      <button type="button" className={e.seg} aria-pressed={x.fixed} onClick={() => patchSorted(x.id, { fixed: true, at: x.at ?? Math.max(0, t.s) })}>À heure fixe</button>
                    </div>
                    {x.fixed ? (
                      <div className={e.row}>
                        <label htmlFor={`pv-re-h-${x.id}`} style={{ fontSize: 13, color: '#a1a1aa' }}>Début</label>
                        <input
                          id={`pv-re-h-${x.id}`} type="time" step={300} className={`${e.input} ${e.time}`} value={hm(t.s)}
                          onChange={ev => {
                            const m = /^(\d{1,2}):(\d{2})/.exec(ev.target.value || '')
                            if (m) patch(x.id, { at: Math.min(1439, Number(m[1]) * 60 + Number(m[2])) }, 'typing')
                          }}
                        />
                      </div>
                    ) : (
                      <div className={e.rowWrap}>
                        <span className={e.chainHint}>
                          Calée toute seule : {hm(t.s)} – {hm(t.e)}{nextChain ? `, juste avant « ${name(nextChain.step)} ».` : `, puis ${B ? `${B} min de marge avant l’ouverture.` : 'l’ouverture US.'}`}
                        </span>
                        <button type="button" className={e.move} disabled={ci <= 0} aria-label={`Plus tôt dans l’enchaînement : ${label}`} onClick={() => setSteps(moveInChain(steps, x.id, -1, open, B))}>
                          <Icon name="up" size={14} width={2} />Plus tôt
                        </button>
                        <button type="button" className={e.move} disabled={ci < 0 || ci >= chain.length - 1} aria-label={`Plus tard dans l’enchaînement : ${label}`} onClick={() => setSteps(moveInChain(steps, x.id, 1, open, B))}>
                          <Icon name="down" size={14} width={2} />Plus tard
                        </button>
                      </div>
                    )}
                  </div>

                  <div role="group" aria-label="Durée" className={e.dur}>
                    <span className={e.kick}>DURÉE</span>
                    <div className={e.stepperRow}>
                      <button type="button" className={e.stepper} disabled={!canDec} aria-label={`Raccourcir : ${label}`} onClick={() => patchSorted(x.id, { d: nextDuration(x.d, -1) })}>−</button>
                      <span className={e.val}>{durTxt(x.d)}</span>
                      <button type="button" className={e.stepper} disabled={!canInc} aria-label={`Allonger : ${label}`} onClick={() => patchSorted(x.id, { d: nextDuration(x.d, 1) })}>+</button>
                    </div>
                  </div>

                  <div className={e.field8}>
                    <span id={`pv-re-a-${x.id}`} className={e.kick}>QUAND TU CLIQUES DESSUS</span>
                    <div role="group" aria-labelledby={`pv-re-a-${x.id}`} className={e.segs}>
                      <button type="button" className={e.seg} aria-pressed={x.act === 'check'} onClick={() => patch(x.id, { act: 'check' })}>À cocher</button>
                      <button type="button" className={e.seg} aria-pressed={x.act === 'focus'} onClick={() => patch(x.id, { act: 'focus', breath: x.breath ?? 'carre' })}>Mode focus</button>
                      <button type="button" className={e.seg} aria-pressed={x.act === 'page'} onClick={() => patch(x.id, { act: 'page', url: x.url || DEFAULT_ROUTINE_URL })}>Ouvrir une page</button>
                    </div>
                    {x.act === 'focus' && (
                      <div role="group" aria-label="Exercice de respiration" className={e.segs}>
                        <button type="button" className={e.seg} aria-pressed={(x.breath ?? 'carre') === 'carre'} onClick={() => patch(x.id, { breath: 'carre' })}>Respiration carrée · 4-4-4-4</button>
                        <button type="button" className={e.seg} aria-pressed={x.breath === 'coherence'} onClick={() => patch(x.id, { breath: 'coherence' })}>Cohérence cardiaque · 5-5</button>
                      </div>
                    )}
                    {x.act === 'page' && (
                      <div className={e.field}>
                        <label htmlFor={`pv-re-u-${x.id}`} style={{ fontSize: 13, color: '#a1a1aa' }}>Adresse de la page</label>
                        <input
                          id={`pv-re-u-${x.id}`} type="text" inputMode="url" autoComplete="off" spellCheck={false} maxLength={URL_MAX}
                          className={`${e.input} ${urlErr ? e.inputBad : ''}`} value={x.url ?? ''} placeholder="/admin/… ou https://…"
                          aria-invalid={!!urlErr || undefined} aria-describedby={urlErr ? `pv-re-ue-${x.id}` : undefined}
                          onChange={ev => patch(x.id, { url: ev.target.value.slice(0, URL_MAX) }, 'typing')}
                        />
                        {urlErr && <p id={`pv-re-ue-${x.id}`} role="alert" className={e.err}>{urlErr}</p>}
                      </div>
                    )}
                    {x.act === 'check' && (
                      <button type="button" role="switch" aria-checked={!!x.wh} className={e.switch} onClick={() => patch(x.id, { wh: !x.wh })}>
                        <span>WHOOP la coche tout seul quand il voit ta séance</span>
                        <span aria-hidden="true" className={e.track} data-on={!!x.wh}><span className={e.knob} /></span>
                      </button>
                    )}
                  </div>

                  {warn && (
                    <p className={e.warn}><Icon name="flag" size={15} style={{ flex: '0 0 auto', marginTop: 2 }} />{warn}</p>
                  )}
                  <button type="button" className={e.del} aria-label={`Supprimer l’étape : ${label}`} onClick={() => del(x)}>
                    <Icon name="trash" size={15} />Supprimer l’étape
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      <button type="button" className={e.add} disabled={addOff} onClick={add}>
        <Icon name="plus" size={16} width={2} />{addOff ? `${RITUAL_MAX} étapes maximum : ta frise reste lisible sur le cockpit` : 'Ajouter une étape'}
      </button>

      <div role="group" aria-label="Marge avant l’ouverture" className={e.buffer}>
        <span className={e.bufferText}>
          <span className={e.bufferTitle}>Marge avant l’ouverture</span>
          <span className={e.bufferHint}>Tes étapes « avant la session » finissent à {hm(open - B)}, ouverture US à {hm(open)}.</span>
        </span>
        <button type="button" className={e.stepper} disabled={!BUFFER_OPTIONS.some(n => n < B)} aria-label="Réduire la marge avant l’ouverture" onClick={() => setBuffer(nextBuffer(B, -1))}>−</button>
        <span className={`${e.val} ${e.bufferVal}`}>{B ? `${B} min` : 'aucune'}</span>
        <button type="button" className={e.stepper} disabled={!BUFFER_OPTIONS.some(n => n > B)} aria-label="Augmenter la marge avant l’ouverture" onClick={() => setBuffer(nextBuffer(B, 1))}>+</button>
      </div>

      <div className={e.field8}>
        <span className={e.kick}>ENSUITE · SUIVENT TA SESSION</span>
        {[
          { name: 'Session US · NQ / YM', meta: `${hm(open)} – ${hm(sessionEnd)} · suit tes horaires de marché`, ico: 'session' },
          { name: 'Journal de session', meta: `${hm(sessionEnd + JOURNAL_AFTER)} · juste après la session`, ico: 'journal' },
        ].map(f => (
          <div key={f.name} className={e.locked}>
            <span aria-hidden="true" className={e.lockedIco}><Icon name={f.ico} size={15} /></span>
            <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span className={e.lockedName}>{f.name}</span>
              <span className={e.lockedMeta}>{f.meta}</span>
            </span>
            <Icon name="lock" size={15} stroke="var(--pv-muted)" />
          </div>
        ))}
      </div>

      <div className={e.foot}>
        <button type="button" className={e.reset} onClick={reset}>Rétablir le rituel par défaut</button>
        <span role="status" className={`${e.status} ${bad ? e.statusBad : ''}`}>
          <Icon name={bad ? 'flag' : 'check'} size={14} stroke={bad ? 'var(--pv-warn-light)' : 'var(--pv-gold)'} width={2} style={{ flex: '0 0 auto' }} />
          <span style={{ minWidth: 0 }}>{statusTxt}</span>
          {status.kind === 'error' && <button type="button" className={e.retry} onClick={retry}>Réessayer</button>}
        </span>
      </div>
    </div>
  )
}
