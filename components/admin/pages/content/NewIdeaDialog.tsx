'use client'

import { useRef, useState, type FormEvent } from 'react'
import {
  checkNewIdea, newIdea, normalizeKeyword, FUNNELS, FUNNEL_VERB, HOOK_MAX_CHARS, HOOK_MAX_WORDS, KEYWORD_MAX_CHARS, NOTE_MAX_CHARS,
  type NewIdeaForm,
} from '@/lib/content/content'
import type { StudioIdea } from '@/lib/content/types'
import Dialog from './Dialog'
import c from './content.module.css'

/**
 * « Nouvelle idée » : hook (compteur de mots, alerte au-delà de 10), étape,
 * mot-clé en majuscules, plan et objectif de l'appel facultatifs. L'idée
 * arrive dans « Idées » avec un script vide de 5 phrases (le hook remplit
 * la première).
 */
export default function NewIdeaDialog({ newId, onClose, onCreate, returnFocus }: {
  newId: () => string
  onClose: () => void
  onCreate: (idea: StudioIdea) => void
  /** Focus à la fermeture : la carte créée (id), ou le bouton « Nouvelle idée » (sans id). */
  returnFocus: (createdId: string | null) => HTMLElement | null
}) {
  const [f, setF] = useState<NewIdeaForm>({ hook: '', funnel: null, keyword: '', plan: '', goal: '' })
  const [tried, setTried] = useState(false)
  const created = useRef<string | null>(null)
  const chk = checkNewIdea(f)
  const err = tried ? chk.errors : {}
  const set = (o: Partial<NewIdeaForm>) => setF(x => ({ ...x, ...o }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (!chk.ok) {
      const first = (['hook', 'funnel', 'keyword', 'plan', 'goal'] as const).find(k => chk.errors[k])
      document.querySelector<HTMLElement>(first === 'funnel' ? '[name="ni-funnel"]' : `#ni-${first}`)?.focus()
      return
    }
    const idea = newIdea(f, newId(), new Date())
    created.current = idea.id
    onCreate(idea)
  }
  const desc = (k: string, extra?: string) => [extra, err[k as keyof typeof err] ? `ni-${k}-err` : null].filter(Boolean).join(' ') || undefined

  return (
    <Dialog title="Nouvelle idée" onClose={onClose} returnFocus={() => returnFocus(created.current)} wide>
      <form onSubmit={submit} noValidate className={c.form}>
        <div className={c.field}>
          <label htmlFor="ni-hook" className={c.fieldLabel}>Le hook</label>
          <textarea
            id="ni-hook" data-autofocus rows={2} className={c.textarea} value={f.hook} maxLength={HOOK_MAX_CHARS}
            placeholder="Ex. : Ta stratégie n’est pas le problème. Ton état, si."
            aria-invalid={err.hook ? true : undefined} aria-describedby={desc('hook', 'ni-hook-count')}
            onChange={e => set({ hook: e.target.value })}
          />
          <span id="ni-hook-count" className={chk.hookLong ? c.fieldWarn : c.fieldHint} aria-live="polite">
            {chk.hookWords} mot{chk.hookWords > 1 ? 's' : ''}
            {chk.hookLong ? ` : plus de ${HOOK_MAX_WORDS}, il ne tiendra pas en 3 secondes. Raccourcis-le si tu peux.` : ` · ${HOOK_MAX_WORDS} au plus pour tenir en 3 secondes`}
          </span>
          {err.hook && <span id="ni-hook-err" className={c.err}>{err.hook}</span>}
        </div>

        <fieldset className={c.fieldset} aria-describedby={err.funnel ? 'ni-funnel-err' : undefined}>
          <legend className={c.fieldLabel}>L’étape</legend>
          <div className={c.funnelPick}>
            {FUNNELS.map(x => (
              <label key={x} className={`${c.funnelOpt} ${f.funnel === x ? c.funnelOptOn : ''}`}>
                <input type="radio" name="ni-funnel" value={x} checked={f.funnel === x} className={c.srOnly} onChange={() => set({ funnel: x })} />
                <span className={`${c.stage} ${c[`stage${x}`]}`}>{x}</span>
                <span>{FUNNEL_VERB[x]}</span>
              </label>
            ))}
          </div>
          {err.funnel && <span id="ni-funnel-err" className={c.err}>{err.funnel}</span>}
        </fieldset>

        <div className={c.field}>
          <label htmlFor="ni-keyword" className={c.fieldLabel}>Le mot-clé</label>
          <input
            id="ni-keyword" type="text" className={`${c.input} ${c.mono}`} value={f.keyword} maxLength={KEYWORD_MAX_CHARS}
            placeholder="MENTAL" autoComplete="off" spellCheck={false} autoCapitalize="characters"
            aria-invalid={err.keyword ? true : undefined} aria-describedby={desc('keyword', 'ni-keyword-hint')}
            onChange={e => set({ keyword: normalizeKeyword(e.target.value) })}
          />
          <span id="ni-keyword-hint" className={c.fieldHint}>En majuscules, sans espace : on le commente pour recevoir ton DM.</span>
          {err.keyword && <span id="ni-keyword-err" className={c.err}>{err.keyword}</span>}
        </div>

        <div className={c.field}>
          <label htmlFor="ni-plan" className={c.fieldLabel}>Le plan de tournage <span className={c.optional}>(facultatif)</span></label>
          <input
            id="ni-plan" type="text" className={c.input} value={f.plan} maxLength={NOTE_MAX_CHARS} placeholder="Ex. : face caméra, plan serré"
            aria-invalid={err.plan ? true : undefined} aria-describedby={desc('plan')}
            onChange={e => set({ plan: e.target.value })}
          />
          {err.plan && <span id="ni-plan-err" className={c.err}>{err.plan}</span>}
        </div>

        <div className={c.field}>
          <label htmlFor="ni-goal" className={c.fieldLabel}>Ce que déclenche l’appel <span className={c.optional}>(facultatif)</span></label>
          <input
            id="ni-goal" type="text" className={c.input} value={f.goal} maxLength={NOTE_MAX_CHARS} placeholder="Ex. : commentaire → DM avec ta checklist → appel coaching"
            aria-invalid={err.goal ? true : undefined} aria-describedby={desc('goal')}
            onChange={e => set({ goal: e.target.value })}
          />
          {err.goal && <span id="ni-goal-err" className={c.err}>{err.goal}</span>}
        </div>

        <p className={c.small} style={{ margin: 0 }}>
          L’idée arrive dans « Idées » avec un script de 5 phrases à écrire : ton hook, 3 phrases et l’appel.
        </p>
        <div className={c.row8}>
          <button type="submit" className={c.btnGold}>Créer l’idée</button>
          <button type="button" className={c.btnLine} onClick={onClose}>Annuler</button>
        </div>
      </form>
    </Dialog>
  )
}
