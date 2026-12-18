'use client'

import { useState, type FormEvent } from 'react'
import { normalizeInstagramUrl } from '@/lib/content/content'
import type { StudioIdea } from '@/lib/content/types'
import Dialog from './Dialog'
import c from './content.module.css'

/**
 * Au passage dans « Posté » (ou depuis la fiche) : le lien du réel publié
 * sur Instagram, facultatif. La carte est déjà dans « Posté » : « Plus tard »
 * ne change rien d'autre.
 */
export default function PostedDialog({ idea, hook, onClose, onSave, returnFocus }: {
  idea: StudioIdea
  hook: string
  onClose: () => void
  /** null : pas de lien (ou lien retiré). */
  onSave: (url: string | null) => void
  returnFocus: () => HTMLElement | null
}) {
  const [draft, setDraft] = useState(idea.instagram_url ?? '')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const r = normalizeInstagramUrl(draft)
    if (!r.ok) { setError(r.error); return }
    onSave(r.url)
  }

  return (
    <Dialog title={idea.instagram_url ? 'Lien du réel' : 'Réel posté'} onClose={onClose} returnFocus={returnFocus}>
      <form onSubmit={submit} noValidate className={c.form}>
        <p className={c.dialogText}>
          « {hook} » est dans « Posté ». Le lien servira à relever ses vues quand Instagram sera connecté.
        </p>
        <div className={c.field}>
          <label htmlFor="pd-url" className={c.fieldLabel}>Lien du réel Instagram <span className={c.optional}>(facultatif)</span></label>
          <input
            id="pd-url" data-autofocus type="url" inputMode="url" className={c.input} value={draft} maxLength={300}
            placeholder="https://www.instagram.com/reel/…" autoComplete="off" spellCheck={false}
            aria-invalid={error ? true : undefined} aria-describedby={error ? 'pd-url-err' : undefined}
            onChange={e => { setDraft(e.target.value); setError(null) }}
          />
          {error && <span id="pd-url-err" className={c.err}>{error}</span>}
        </div>
        <div className={c.row8}>
          <button type="submit" className={c.btnGold}>Enregistrer</button>
          <button type="button" className={c.btnLine} onClick={onClose}>{idea.instagram_url ? 'Annuler' : 'Plus tard'}</button>
        </div>
      </form>
    </Dialog>
  )
}
