'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { normalizeHandle } from '@/lib/content/content'
import { starterIdeas } from '@/lib/content/starters'
import {
  deleteAccount, deleteIdea, insertAccount, insertIdea, insertStarterIdeas, loadContent, sameIdeaRow, updateIdea,
} from '@/lib/content/sync'
import type { FollowedAccount, Niche, StudioIdea } from '@/lib/content/types'

/**
 * État de la page Contenu RS enregistré en base : les idées du studio et
 * les comptes suivis.
 *
 * - L'écran change tout de suite ; l'écriture part ensuite. Un clic écrit
 *   immédiatement, une saisie après une pause (comme la page Productivité).
 * - Les écritures d'une même idée (ou d'un même compte) partent l'une
 *   après l'autre, dans l'ordre.
 * - Chaque écriture vérifie son erreur. En cas d'échec, l'écran revient à
 *   ce qui est en base et un message propose « Réessayer ». Rien d'échoué
 *   ne passe sous silence.
 * - Supprimer une idée ou un compte propose « Annuler » : la ligne est
 *   recréée à l'identique (même id, même date).
 */

export const TYPING_DELAY = 700

export type LoadStatus = 'loading' | 'ready' | 'failed'
export type How = 'click' | 'typing'

export interface SaveError {
  /** Ce qui n'a pas été enregistré (« le déplacement de la carte »…), ou « N modifications ». */
  what: string
}

export interface RemovedIdea { idea: StudioIdea }
export interface RemovedAccount { account: FollowedAccount }

const byCreated = (a: StudioIdea, b: StudioIdea) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id)
const byAdded = (a: FollowedAccount, b: FollowedAccount) => a.added_at.localeCompare(b.added_at) || a.id.localeCompare(b.id)
const newId = () => crypto.randomUUID()

interface Patch { seq: number; f: (x: StudioIdea) => StudioIdea; what: string }

export function useContentStore() {
  const [sb] = useState(() => createClient())
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [ideas, setIdeas] = useState<StudioIdea[]>([])
  const [accounts, setAccounts] = useState<FollowedAccount[]>([])
  const [saveError, setSaveError] = useState<SaveError | null>(null)
  const [removedIdea, setRemovedIdea] = useState<RemovedIdea | null>(null)
  const [removedAccount, setRemovedAccount] = useState<RemovedAccount | null>(null)
  const [starting, setStarting] = useState(false)

  // Les refs sont la vérité de l'écran ; l'état React les suit (rendu).
  const ideasRef = useRef<StudioIdea[]>([])
  const accountsRef = useRef<FollowedAccount[]>([])
  const userId = useRef<string | null>(null)
  /** Dernière version enregistrée de chaque idée (ce qui est en base). */
  const savedIdeas = useRef(new Map<string, StudioIdea>())
  const savedAccounts = useRef(new Set<string>())
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  /** Modifications d'une idée pas encore confirmées par la base, dans l'ordre. */
  const patches = useRef(new Map<string, Patch[]>())
  /** Modifications annulées après un échec : « Réessayer » les rejoue, dans l'ordre. */
  const lost = useRef(new Map<string, Patch[]>())
  const seq = useRef(0)
  const chains = useRef(new Map<string, Promise<void>>())
  const pending = useRef(0)
  /** Écritures échouées : « Réessayer » les relance toutes. */
  const failed = useRef(new Map<string, { what: string; count: number; retry: () => void }>())
  const startingRef = useRef(false)
  /** « Annuler » demandé : si la suppression échoue, la ligne est restée, c'est ce qu'on voulait. */
  const restoreWanted = useRef(new Set<string>())

  const commitIdeas = useCallback((f: (l: StudioIdea[]) => StudioIdea[]) => {
    ideasRef.current = f(ideasRef.current)
    setIdeas(ideasRef.current)
  }, [])
  const commitAccounts = useCallback((f: (l: FollowedAccount[]) => FollowedAccount[]) => {
    accountsRef.current = f(accountsRef.current)
    setAccounts(accountsRef.current)
  }, [])

  const showFailures = useCallback(() => {
    const list = [...failed.current.values()]
    const n = list.reduce((a, x) => a + x.count, 0)
    setSaveError(n === 0 ? null : { what: n === 1 ? list[0].what : `${n} modifications` })
  }, [])
  const fail = useCallback((key: string, what: string, retry: () => void, count = 1) => {
    failed.current.set(key, { what, count, retry })
    showFailures()
  }, [showFailures])
  const ok = useCallback((key: string) => {
    if (failed.current.delete(key)) showFailures()
  }, [showFailures])

  const uid = () => {
    if (!userId.current) throw new Error('session absente')
    return userId.current
  }

  /** File d'écriture d'une ligne : chaque tâche attend la précédente. */
  const enqueue = useCallback((key: string, task: () => Promise<void>) => {
    pending.current++
    const p = (chains.current.get(key) ?? Promise.resolve())
      .then(task)
      .catch(() => { /* chaque tâche gère son échec */ })
      .finally(() => { pending.current-- })
    chains.current.set(key, p)
  }, [])

  // ─── Lecture ──────────────────────────────────────────────────────
  const load = useCallback(async () => {
    try {
      const r = await loadContent(sb)
      // Une écriture partie pendant la lecture : on garde l'écran tel quel.
      if (pending.current > 0 || timers.current.size > 0) return
      userId.current = r.userId
      savedIdeas.current = new Map(r.ideas.map(x => [x.id, x]))
      savedAccounts.current = new Set(r.accounts.map(a => a.id))
      commitIdeas(() => r.ideas)
      commitAccounts(() => r.accounts)
      setStatus('ready')
    } catch {
      setStatus(s => (s === 'ready' ? s : 'failed'))
    }
  }, [sb, commitIdeas, commitAccounts])

  useEffect(() => {
    const t = setTimeout(() => { void load() }, 0)
    return () => clearTimeout(t)
  }, [load])

  const reload = useCallback(() => {
    setStatus(s => (s === 'failed' ? 'loading' : s))
    void load()
  }, [load])

  // ─── Idées : modification ─────────────────────────────────────────
  const writeIdea = useCallback((id: string) => {
    const t = timers.current.get(id)
    if (t) { clearTimeout(t); timers.current.delete(id) }
    const key = `idea:${id}`
    enqueue(key, async () => {
      const cur = ideasRef.current.find(x => x.id === id)
      const base = savedIdeas.current.get(id)
      // Supprimée, ou pas encore créée (sa création a échoué).
      if (!cur || !base) return
      const sent = patches.current.get(id) ?? []
      const upto = sent.length ? sent[sent.length - 1].seq : 0
      const confirm = () => patches.current.set(id, (patches.current.get(id) ?? []).filter(p => p.seq > upto))
      if (sameIdeaRow(cur, base)) { confirm(); return }
      try {
        await updateIdea(sb, cur)
        savedIdeas.current.set(id, cur)
        confirm()
        if (!lost.current.get(id)?.length) ok(key)
      } catch {
        // L'écran revient à ce qui est en base ; les modifications annulées attendent « Réessayer ».
        const back = savedIdeas.current.get(id)
        if (back) commitIdeas(l => l.map(x => (x.id === id ? back : x)))
        const all = [...(lost.current.get(id) ?? []), ...(patches.current.get(id) ?? [])]
        patches.current.set(id, [])
        lost.current.set(id, all)
        const whats = [...new Set(all.map(p => p.what))]
        fail(key, whats[0] ?? 'la modification de l’idée', () => replayRef.current(id), Math.max(1, whats.length))
      }
    })
  }, [sb, enqueue, commitIdeas, fail, ok])
  const writeIdeaRef = useRef(writeIdea)
  useEffect(() => { writeIdeaRef.current = writeIdea })

  /** « Réessayer » : rejoue les modifications annulées sur l'écran actuel, puis écrit. */
  const replay = useCallback((id: string) => {
    const list = lost.current.get(id) ?? []
    lost.current.delete(id)
    let cur = ideasRef.current.find(x => x.id === id)
    if (!cur || !list.length) return
    for (const p of list) cur = p.f(cur)
    const next = cur
    commitIdeas(l => l.map(x => (x.id === id ? next : x)))
    patches.current.set(id, [...(patches.current.get(id) ?? []), ...list.map(p => ({ ...p, seq: ++seq.current }))])
    writeIdea(id)
  }, [commitIdeas, writeIdea])
  const replayRef = useRef(replay)
  useEffect(() => { replayRef.current = replay })

  /**
   * Modifie une idée. `f` doit pouvoir être rejouée (« Réessayer »). `how` :
   * « click » enregistre tout de suite, « typing » après TYPING_DELAY sans
   * frappe. `what` nomme la modification dans le message d'échec.
   */
  const changeIdea = useCallback((id: string, f: (x: StudioIdea) => StudioIdea, how: How, what: string) => {
    const cur = ideasRef.current.find(x => x.id === id)
    if (!cur) return
    const next = f(cur)
    if (next === cur) return
    commitIdeas(l => l.map(x => (x.id === id ? next : x)))
    patches.current.set(id, [...(patches.current.get(id) ?? []), { seq: ++seq.current, f, what }])
    const t = timers.current.get(id)
    if (t) clearTimeout(t)
    if (how === 'typing') timers.current.set(id, setTimeout(() => writeIdeaRef.current(id), TYPING_DELAY))
    else writeIdea(id)
  }, [commitIdeas, writeIdea])

  /** Saisie terminée (« Terminé », champ quitté) : on n'attend pas la pause. */
  const flushIdea = useCallback((id: string) => {
    if (timers.current.has(id)) writeIdea(id)
  }, [writeIdea])

  // Page quittée ou onglet masqué pendant une saisie : on enregistre tout de suite.
  useEffect(() => {
    const flushAll = () => { for (const id of [...timers.current.keys()]) writeIdeaRef.current(id) }
    const hide = () => { if (document.visibilityState === 'hidden') flushAll() }
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', flushAll)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('pagehide', flushAll)
      flushAll()
    }
  }, [])

  // ─── Idées : création ─────────────────────────────────────────────
  const createIdea = useCallback((idea: StudioIdea, what = 'la nouvelle idée') => {
    commitIdeas(l => [...l.filter(x => x.id !== idea.id), idea].sort(byCreated))
    const key = `idea:${idea.id}`
    enqueue(key, async () => {
      try {
        await insertIdea(sb, uid(), idea)
        savedIdeas.current.set(idea.id, idea)
        ok(key)
        // Modifiée pendant la création : on enregistre la suite.
        const cur = ideasRef.current.find(x => x.id === idea.id)
        if (cur && !sameIdeaRow(cur, idea) && !timers.current.has(idea.id)) writeIdeaRef.current(idea.id)
      } catch {
        commitIdeas(l => l.filter(x => x.id !== idea.id))
        patches.current.delete(idea.id)
        lost.current.delete(idea.id)
        fail(key, what, () => createIdeaRef.current(idea, what))
      }
    })
  }, [sb, enqueue, commitIdeas, fail, ok])
  const createIdeaRef = useRef(createIdea)
  useEffect(() => { createIdeaRef.current = createIdea })

  // ─── Idées : suppression et « Annuler » ───────────────────────────
  const removeIdea = useCallback((id: string) => {
    const cur = ideasRef.current.find(x => x.id === id)
    if (!cur) return
    const t = timers.current.get(id)
    if (t) { clearTimeout(t); timers.current.delete(id) }
    commitIdeas(l => l.filter(x => x.id !== id))
    setRemovedIdea({ idea: cur })
    restoreWanted.current.delete(id)
    const key = `idea:${id}`
    // Modifications en échec d'une idée supprimée : plus rien à rejouer.
    lost.current.delete(id)
    if (failed.current.delete(key)) showFailures()
    enqueue(key, async () => {
      // Jamais créée en base (création échouée) : rien à supprimer.
      if (!savedIdeas.current.has(id)) return
      try {
        await deleteIdea(sb, id)
        savedIdeas.current.delete(id)
        ok(key)
      } catch {
        const back = savedIdeas.current.get(id) ?? cur
        if (!ideasRef.current.some(x => x.id === id)) commitIdeas(l => [...l, back].sort(byCreated))
        setRemovedIdea(r => (r?.idea.id === id ? null : r))
        if (!restoreWanted.current.has(id)) fail(key, 'la suppression de l’idée', () => removeIdeaRef.current(id))
      }
    })
  }, [sb, enqueue, commitIdeas, fail, ok, showFailures])
  const removeIdeaRef = useRef(removeIdea)
  useEffect(() => { removeIdeaRef.current = removeIdea })

  const restoreIdea = useCallback((idea: StudioIdea) => {
    if (!ideasRef.current.some(x => x.id === idea.id)) commitIdeas(l => [...l, idea].sort(byCreated))
    restoreWanted.current.add(idea.id)
    const key = `idea:${idea.id}`
    enqueue(key, async () => {
      restoreWanted.current.delete(idea.id)
      // La suppression n'a pas eu lieu (échec) : la ligne est encore en base.
      if (savedIdeas.current.has(idea.id)) {
        if (!sameIdeaRow(idea, savedIdeas.current.get(idea.id)!)) writeIdeaRef.current(idea.id)
        return
      }
      try {
        await insertIdea(sb, uid(), idea)
        savedIdeas.current.set(idea.id, idea)
        ok(key)
      } catch {
        commitIdeas(l => l.filter(x => x.id !== idea.id))
        fail(key, 'l’annulation de la suppression', () => restoreIdeaRef.current(idea))
      }
    })
  }, [sb, enqueue, commitIdeas, fail, ok])
  const restoreIdeaRef = useRef(restoreIdea)
  useEffect(() => { restoreIdeaRef.current = restoreIdea })

  const undoRemoveIdea = useCallback(() => {
    if (!removedIdea) return
    setRemovedIdea(null)
    restoreIdea(removedIdea.idea)
  }, [removedIdea, restoreIdea])

  // ─── « Démarrer avec 3 idées prêtes » ─────────────────────────────
  /**
   * Crée les idées de départ qui manquent. Pas d'affichage avant la réponse
   * de la base : un second clic (ou un autre onglet) ne crée rien de plus,
   * la base ignore une clé déjà présente.
   */
  const startWithStarters = useCallback(async () => {
    if (startingRef.current) return
    startingRef.current = true
    setStarting(true)
    const key = 'starters'
    try {
      const list = starterIdeas(ideasRef.current, new Date(), newId)
      const created = await insertStarterIdeas(sb, uid(), list)
      const made = list.filter(x => created.includes(x.id))
      for (const x of made) savedIdeas.current.set(x.id, x)
      commitIdeas(l => [...l, ...made].sort(byCreated))
      ok(key)
      // Déjà créées ailleurs (autre onglet) : on relit pour les afficher.
      if (made.length < list.length) void load()
    } catch {
      fail(key, 'les idées de départ', () => { void startRef.current() })
    } finally {
      startingRef.current = false
      setStarting(false)
    }
  }, [sb, commitIdeas, fail, ok, load])
  const startRef = useRef(startWithStarters)
  useEffect(() => { startRef.current = startWithStarters })

  // ─── Comptes suivis ───────────────────────────────────────────────
  const insertAcc = useCallback((a: FollowedAccount, what: string) => {
    if (!accountsRef.current.some(x => x.id === a.id)) commitAccounts(l => [...l, a].sort(byAdded))
    restoreWanted.current.add(a.id)
    const key = `acc:${a.id}`
    enqueue(key, async () => {
      restoreWanted.current.delete(a.id)
      if (savedAccounts.current.has(a.id)) return
      try {
        await insertAccount(sb, uid(), a)
        savedAccounts.current.add(a.id)
        ok(key)
      } catch {
        commitAccounts(l => l.filter(x => x.id !== a.id))
        fail(key, what, () => insertAccRef.current(a, what))
      }
    })
  }, [sb, enqueue, commitAccounts, fail, ok])
  const insertAccRef = useRef(insertAcc)
  useEffect(() => { insertAccRef.current = insertAcc })

  /** Suit un compte : mêmes contrôles qu'à l'étape 1 (format @nom, pas de doublon), plus la niche. */
  const addAccount = useCallback((input: string, niche: Niche | null): { ok: true; handle: string } | { ok: false; error: string } => {
    const r = normalizeHandle(input)
    if (!r.ok) return { ok: false, error: r.error }
    if (accountsRef.current.some(a => a.handle === r.handle)) return { ok: false, error: `${r.handle} est déjà suivi.` }
    if (!niche) return { ok: false, error: 'Choisis la niche du compte.' }
    insertAcc({ id: newId(), handle: r.handle, niche, usual_views: null, added_at: new Date().toISOString() }, `le suivi de ${r.handle}`)
    return { ok: true, handle: r.handle }
  }, [insertAcc])

  const removeAccount = useCallback((id: string) => {
    const cur = accountsRef.current.find(a => a.id === id)
    if (!cur) return
    commitAccounts(l => l.filter(a => a.id !== id))
    setRemovedAccount({ account: cur })
    restoreWanted.current.delete(id)
    const key = `acc:${id}`
    enqueue(key, async () => {
      if (!savedAccounts.current.has(id)) return
      try {
        await deleteAccount(sb, id)
        savedAccounts.current.delete(id)
        ok(key)
      } catch {
        if (!accountsRef.current.some(a => a.id === id)) commitAccounts(l => [...l, cur].sort(byAdded))
        setRemovedAccount(r => (r?.account.id === id ? null : r))
        if (!restoreWanted.current.has(id)) fail(key, `l’arrêt du suivi de ${cur.handle}`, () => removeAccountRef.current(id))
      }
    })
  }, [sb, enqueue, commitAccounts, fail, ok])
  const removeAccountRef = useRef(removeAccount)
  useEffect(() => { removeAccountRef.current = removeAccount })

  const undoRemoveAccount = useCallback(() => {
    if (!removedAccount) return
    const a = removedAccount.account
    setRemovedAccount(null)
    insertAcc(a, `le retour de ${a.handle}`)
  }, [removedAccount, insertAcc])

  // ─── Échecs ───────────────────────────────────────────────────────
  const retry = useCallback(() => {
    const list = [...failed.current.values()]
    failed.current.clear()
    setSaveError(null)
    for (const f of list) f.retry()
  }, [])
  const dismissError = useCallback(() => {
    failed.current.clear()
    lost.current.clear()
    setSaveError(null)
  }, [])

  return {
    status, ideas, accounts, reload,
    changeIdea, flushIdea, createIdea, removeIdea, removedIdea, undoRemoveIdea, dismissRemovedIdea: () => setRemovedIdea(null),
    startWithStarters, starting,
    addAccount, removeAccount, removedAccount, undoRemoveAccount, dismissRemovedAccount: () => setRemovedAccount(null),
    saveError, retry, dismissError,
    newId,
  }
}

export type ContentStore = ReturnType<typeof useContentStore>
