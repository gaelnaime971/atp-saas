'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { AdminPage } from '@/lib/nav/admin-nav'
import { adminPageFromPath } from '@/lib/nav/admin-pages'
import {
  HOME_TZ, PARIS_TZ, MARKET_TZ, zonedParts, usMarketTimes, isTradingDay, isWeekday, nextTradingDay, addDays, weekdayOf, zonedToInstant, dayKey,
} from '@/lib/productivity/time'
import { usHoliday } from '@/lib/productivity/us-market-calendar'
import { pickFocusKind, type FocusKind } from '@/lib/productivity/focus'
import { hm, clock, human, durTxt, dateLabel, DAYS_FR, MONTHS_FR, capitalize } from '@/lib/productivity/format'
import { dayScore, scoreTier, streakAtLeast } from '@/lib/productivity/score'
import {
  dayRitualSteps, stateByKey, placedForSession, defaultRitual, isSafePageUrl, pageLabel, iconCategory, BREATH_LABEL, URL_REFUSED,
  type RitualStepDef, type RitualStepKey,
} from '@/lib/productivity/ritual'
import { nextOpenBlock, nextUpcomingBlock, firstFreeSlot } from '@/lib/productivity/timeline'
import { parseQuickAdd } from '@/lib/productivity/quick-add'
import { heartAlert, nextThreshold } from '@/lib/productivity/body'
import { toDaySamples, heartSeries, heartAt, heartSummary } from '@/lib/productivity/heart-rate'
import { whoopSportHit, shouldMarkSportViaWhoop } from '@/lib/productivity/whoop'
import type { BreathKind } from '@/lib/productivity/breath'
import type { DiffusionState } from '@/lib/productivity/score'
import { DAY_ROUTINE_BLOCKS } from '@/lib/productivity/demo'
import {
  dayKeyAt, dayDiff, shiftDay, parseDayKey, mondayOf, tasksOfDay, upcomingTasks, postStates, slotState, pastWeekBars, pastScoresNewestFirst,
  average, isClosed, putRow, restoreRow, sameMark, sameVersion, samePost, sameSlot, sameDay, INBOX_CHANNELS, POST_CHANNELS,
  ritualDefFor, marksOf, ritualDayKind, dayRitualCounts,
  type DayRow, type DayTask, type PostChannel, type ProdData, type RitualMarkRow, type RitualVersionRow, type SettingsRow, type SlotRow, type TaskRow,
} from '@/lib/productivity/store'
import {
  loadProductivity, saveMark, saveRitualVersion, savePost, saveSlot, saveDay, saveSettings, insertTask, updateTasks, doneTaskPatch,
  type NewTask, type TaskPatch,
} from '@/lib/productivity/sync'
import type { DayBlock, DialModel, HeroModel, Task, ToastState, ToastWhere } from './types'
import NowCard from './NowCard'
import ScoreCard from './ScoreCard'
import BodyCard, { bodyTitle, type BodyHeart } from './BodyCard'
import DayCard from './DayCard'
import RitualCard, { ritualStepList, type RitualAction, type RitualStepItem } from './RitualCard'
import RitualEditor from './RitualEditor'
import TasksCard from './TasksCard'
import DiffusionCard from './DiffusionCard'
import MessagesCard from './MessagesCard'
import TradingCard from './TradingCard'
import FocusOverlay from './FocusOverlay'
import ClosingSheet from './ClosingSheet'
import Cockpit, { CockpitToast, type PanelKey } from './Cockpit'
import CockpitPanel from './CockpitPanel'
import { useCockpitMode } from './useCockpit'
import { cockpitHighlight, closingDue } from '@/lib/productivity/cockpit'
import Reveal from '@/components/ui/Reveal'
import { eventsOfDay } from '@/lib/productivity/calendar'
import { useCalendar } from './useCalendar'
import { useWhoop } from './useWhoop'
import { useHeartRate } from './useHeartRate'
import { Icon, CAT } from './parts'
import s from './productivity.module.css'

/**
 * Page admin « Productivité » : le cockpit de la journée.
 * Tâches, rituel, diffusion, messages, clôture et réglages sont enregistrés
 * dans Supabase (lib/productivity/sync.ts) : l'écran change tout de suite,
 * l'écriture part en arrière-plan et s'annule si elle échoue.
 * Rendez-vous : Google Agenda en lecture seule (/api/admin/calendar).
 * Corps : WHOOP (/api/admin/whoop/data, jetons côté serveur seulement) et
 * cœur en direct en Bluetooth (rien n'est enregistré).
 * Restent en démo (lib/productivity/demo.ts, carte marquée « Démo ») :
 * le trading du jour, les prospects et le cap du mois.
 */

const COMPACT_QUERY = '(max-width: 640px)'
function subscribeCompact(cb: () => void) {
  const m = window.matchMedia(COMPACT_QUERY)
  m.addEventListener('change', cb)
  return () => m.removeEventListener('change', cb)
}
function useCompact(): boolean {
  return useSyncExternalStore(subscribeCompact, () => window.matchMedia(COMPACT_QUERY).matches, () => false)
}

const INBOX_KEYS = INBOX_CHANNELS
const SAVE_ERROR = 'Pas enregistré : la modification est annulée. Vérifie ta connexion.'
const round3 = (x: number) => Math.round(x * 1000) / 1000
type ListKey = 'tasks' | 'marks' | 'versions' | 'posts' | 'slots' | 'days'
type RowOf<K extends ListKey> = ProdData[K][number]
const isTyping = (t: EventTarget | null) => {
  const el = t as HTMLElement | null
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
}

interface Props {
  firstName: string
  onNavigate: (page: AdminPage) => void
}

export default function Productivity({ firstName, onNavigate }: Props) {
  const compact = useCompact()
  const [now, setNow] = useState<Date | null>(null)
  const [mounted, setMounted] = useState(false)

  const [supabase] = useState(() => createClient())
  const calendar = useCalendar()
  const [data, setData] = useState<ProdData | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [saveErr, setSaveErr] = useState(false)
  const [dismissAt, setDismissAt] = useState<number | null>(null)
  /** Instant (ms) d'ouverture du mode focus : FC de départ de la séance. */
  const [calmAt, setCalmAt] = useState<number | null>(null)
  const [focus, setFocus] = useState<null | { kind: FocusKind; stepId?: string }>(null)
  // Respiration imposée par le mode « 60 s » (cohérence), sans toucher au réglage.
  const [breathOverride, setBreathOverride] = useState<BreathKind | null>(null)
  const [closing, setClosing] = useState<null | 'form' | 'done'>(null)
  const [toast, setToast] = useState<ToastState | null>(null)
  const [draft, setDraft] = useState('')
  const [tab, setTab] = useState<'jour' | 'avenir' | 'faites'>('jour')
  const [fresh, setFresh] = useState<string | null>(null)
  const qaRef = useRef<HTMLInputElement>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const saveErrTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const userId = useRef<string | null>(null)
  /** Jour (fuseau de référence) pour lequel les données ont été lues. */
  const loadedDay = useRef<string | null>(null)
  /** Écritures en cours : une relecture attend qu'elles soient finies. */
  const pending = useRef(0)
  /** Change à chaque modification : une relecture partie avant est ignorée. */
  const version = useRef(0)
  const loading = useRef(false)
  const lastLoad = useRef(0)
  /** Pour la touche F : 1re étape « Mode focus » encore à faire, et la respiration de chaque étape. */
  const focusCtx = useRef<{ tz: string; focusStepId: string | null; breaths: Record<string, BreathKind | undefined> }>({ tz: HOME_TZ, focusStepId: null, breaths: {} })

  // Cockpit (grand écran) : panneau à droite et champ d'ajout rapide du cockpit.
  const cockpit = useCockpitMode()
  const [panelState, setPanel] = useState<PanelKey | null>(null)
  // Sortie du cockpit (fenêtre réduite) : le panneau se ferme de lui-même.
  // Le panneau « Modifier mon rituel » s'ouvre aussi dans la page empilée.
  const panel = cockpit || panelState === 'rituel' ? panelState : null
  const ckQaRef = useRef<HTMLInputElement>(null)
  const panelQaRef = useRef<HTMLInputElement>(null)
  /** Mode focus ou clôture ouvert par-dessus le panneau : Échap et Tab sont pour eux. */
  const blockedRef = useRef(false)
  const keysCtx = useRef({ cockpit: false, panel: false })

  // Vraie heure, une fois par seconde. Rien au rendu serveur (pas d'écart d'hydratation).
  useEffect(() => {
    const tick = () => setNow(new Date())
    const t0 = setTimeout(tick, 0)
    const iv = setInterval(tick, 1000)
    const tm = setTimeout(() => setMounted(true), 80)
    return () => { clearTimeout(t0); clearInterval(iv); clearTimeout(tm) }
  }, [])
  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    if (saveErrTimer.current) clearTimeout(saveErrTimer.current)
  }, [])

  // ─── Lecture (au chargement, au retour sur l'onglet, au changement de jour) ──
  const load = useCallback(async () => {
    if (loading.current || pending.current > 0) return
    loading.current = true
    lastLoad.current = Date.now()
    const v = version.current
    try {
      const r = await loadProductivity(supabase, dayKeyAt(new Date(), HOME_TZ))
      userId.current = r.userId
      // Une modification faite pendant la lecture gagne : on relira plus tard.
      if (v === version.current && pending.current === 0) {
        loadedDay.current = dayKeyAt(new Date(), r.data.settings.home_tz)
        setData(r.data)
        setLoadFailed(false)
      }
    } catch {
      setLoadFailed(true)
    } finally {
      loading.current = false
    }
  }, [supabase])

  useEffect(() => {
    const t = setTimeout(() => { void load() }, 0)
    // Le téléphone et l'ordinateur écrivent dans les mêmes tables : on relit au retour sur l'onglet.
    const wake = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastLoad.current > 2000) void load()
    }
    window.addEventListener('focus', wake)
    document.addEventListener('visibilitychange', wake)
    return () => {
      clearTimeout(t)
      window.removeEventListener('focus', wake)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [load])

  // Minuit passé, page ouverte : on relit pour le nouveau jour.
  const tzNow = data?.settings.home_tz ?? HOME_TZ
  const dayNow = now ? dayKeyAt(now, tzNow) : null
  useEffect(() => {
    if (dayNow && loadedDay.current && dayNow !== loadedDay.current) void load()
  }, [dayNow, load])

  // ─── WHOOP et cœur en direct ──────────────────────────────────────
  // WHOOP lit la journée depuis minuit (fuseau de la page), une fois les réglages lus.
  const whoopSince = data && dayNow ? zonedToInstant(parseDayKey(dayNow), 0, tzNow).toISOString() : null
  const whoop = useWhoop(whoopSince)
  const heart = useHeartRate()
  const whoopWorkouts = whoop.state.status === 'ok' ? whoop.state.workouts : null

  const showToast = useCallback((where: ToastWhere, text: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast({ where, text })
    toastTimer.current = setTimeout(() => setToast(null), 3200)
  }, [])

  // Retour de WHOOP (?whoop=ok|refus|erreur|config) : un message, puis l'adresse est nettoyée.
  const [whoopReturn] = useState(() => (typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('whoop')))
  const whoopToastDone = useRef(false)
  useEffect(() => {
    if (!whoopReturn) return
    const url = new URL(window.location.href)
    if (url.searchParams.has('whoop')) {
      url.searchParams.delete('whoop')
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
    }
    if (!data || whoopToastDone.current) return
    const msg = WHOOP_RETURN[whoopReturn]
    if (!msg) return
    const t = setTimeout(() => {
      whoopToastDone.current = true
      showToast('hero', msg)
    }, 0)
    return () => clearTimeout(t)
  }, [whoopReturn, data, showToast])


  /**
   * Écriture optimiste : l'écran a déjà changé ; si l'écriture échoue,
   * `rollback` remet l'état d'avant et un message discret s'affiche.
   */
  const persist = useCallback((write: () => Promise<unknown>, rollback: () => void) => {
    version.current++
    pending.current++
    Promise.resolve().then(write)
      .catch(() => {
        rollback()
        if (saveErrTimer.current) clearTimeout(saveErrTimer.current)
        setSaveErr(true)
        saveErrTimer.current = setTimeout(() => setSaveErr(false), 5000)
      })
      .finally(() => { pending.current-- })
  }, [])

  // Étape du rituel cochée par WHOOP (« À cocher » avec l'option WHOOP, la 1re
  // s'il y en a plusieurs) : activité d'au moins 20 min aujourd'hui avant
  // l'ouverture US, et seulement si l'étape n'a pas encore de ligne ce jour-là
  // (un choix manuel, coché ou décoché, gagne toujours).
  const whoopMarked = useRef<string | null>(null)
  useEffect(() => {
    if (!data || !dayNow || !whoopWorkouts || whoopMarked.current === dayNow) return
    const kind = ritualDayKind(dayNow)
    if (kind === 'off') return
    const tz = data.settings.home_tz
    const def = ritualDefFor(data.versions, dayNow, data.settings)
    // Un jour férié, seules les étapes à heure fixe existent.
    const step = def.steps.find(x => x.act === 'check' && x.wh && (kind === 'trading' || x.fixed))
    if (!step) return
    const hit = whoopSportHit(whoopWorkouts, dayNow, tz, usMarketTimes(parseDayKey(dayNow), tz).open)
    if (!hit || !shouldMarkSportViaWhoop(marksOf(data, dayNow)[step.id], hit)) return
    const row: RitualMarkRow = { day: dayNow, step_id: step.id, done: true, done_at: hit, skipped: false, source: 'whoop' }
    const t = setTimeout(() => {
      if (!userId.current) return
      const uidNow = userId.current
      whoopMarked.current = dayNow
      setData(d => (d ? { ...d, marks: putRow(d.marks, row, sameMark) } : d))
      persist(() => saveMark(supabase, uidNow, row), () => {
        setData(d => (d ? { ...d, marks: restoreRow(d.marks, row, undefined, sameMark) } : d))
      })
    }, 0)
    return () => clearTimeout(t)
  }, [data, dayNow, whoopWorkouts, persist, supabase])

  const overlayOpen = !!focus || !!closing
  useLayoutEffect(() => {
    blockedRef.current = overlayOpen
    keysCtx.current = { cockpit, panel: !!panel }
  })
  // Sans type précisé (bouton « Mode focus », touche F), le moment décide :
  // avant la session, la 1re étape « Mode focus » du rituel pas encore faite ;
  // respiration 60 s pendant la session ; méditation libre sinon.
  const openFocus = useCallback((kind?: FocusKind, stepId?: string) => {
    if (!now) return
    const ctx = focusCtx.current
    const p = zonedParts(now, ctx.tz)
    const day = { y: p.y, m: p.m, d: p.d }
    const mt = usMarketTimes(day, ctx.tz)
    const k = kind ?? pickFocusKind({ trading: isTradingDay(day), nowMin: p.h * 60 + p.mi + p.s / 60, open: mt.open, sessionEnd: mt.sessionEnd, focusPending: !!ctx.focusStepId })
    const sid = k === 'ritual' ? (stepId ?? ctx.focusStepId ?? undefined) : undefined
    setCalmAt(Date.now())
    setBreathOverride(k === 'quick' ? 'coherence' : sid ? ctx.breaths[sid] ?? null : null)
    setFocus({ kind: k, stepId: sid })
  }, [now])

  // Raccourcis : N = ajout rapide, F = mode focus. Jamais pendant une saisie.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || isTyping(e.target) || overlayOpen) return
      const k = e.key.toLowerCase()
      if (k === 'n') {
        // Rien quand un panneau est ouvert ; cockpit : le champ du cockpit.
        if (keysCtx.current.panel) return
        if (keysCtx.current.cockpit) {
          e.preventDefault()
          ckQaRef.current?.focus()
          return
        }
        e.preventDefault()
        setTab('jour')
        qaRef.current?.focus()
        qaRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      } else if (k === 'f') {
        e.preventDefault()
        openFocus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [overlayOpen, openFocus])

  if (!data) {
    if (loadFailed) {
      return (
        <div className={s.page} style={{ minHeight: '60vh', alignItems: 'center', justifyContent: 'center' }}>
          <p role="alert" style={{ margin: 0, maxWidth: 420, fontSize: 14.5, lineHeight: 1.6, color: 'var(--pv-soft)', textAlign: 'center' }}>
            Impossible de lire tes données Productivité pour l’instant.
          </p>
          <button type="button" className={s.btnGhost} onClick={() => { void load() }}>Réessayer</button>
        </div>
      )
    }
    return <div className={s.page} style={{ minHeight: '60vh' }} aria-busy="true" />
  }
  if (!now) return <div className={s.page} style={{ minHeight: '60vh' }} aria-busy="true" />

  // ─── Données enregistrées ─────────────────────────────────────────
  const S = data.settings
  const tz = S.home_tz
  const patchData = (fn: (d: ProdData) => ProdData) => setData(d => (d ? fn(d) : d))
  const uid = () => {
    if (!userId.current) throw new Error('session absente')
    return userId.current
  }
  /** Remplace (ou ajoute) une ligne d'un jour, puis l'écrit en upsert. */
  const saveRow = <K extends ListKey>(key: K, row: RowOf<K>, same: (a: RowOf<K>, b: RowOf<K>) => boolean, write: () => Promise<unknown>) => {
    const list = data[key] as RowOf<K>[]
    const old = list.find(r => same(r, row))
    patchData(d => ({ ...d, [key]: putRow(d[key] as RowOf<K>[], row, same) }))
    persist(write, () => patchData(d => ({ ...d, [key]: restoreRow(d[key] as RowOf<K>[], row, old, same) })))
  }
  const saveSet = (patch: Partial<SettingsRow>) => {
    const old = data.settings
    const back = Object.fromEntries(Object.keys(patch).map(k => [k, old[k as keyof SettingsRow]])) as Partial<SettingsRow>
    const next = { ...old, ...patch }
    patchData(d => ({ ...d, settings: { ...d.settings, ...patch } }))
    persist(() => saveSettings(supabase, uid(), next), () => patchData(d => ({ ...d, settings: { ...d.settings, ...back } })))
  }
  const patchTasks = (ids: readonly string[], patch: TaskPatch) => {
    if (ids.some(id => id.startsWith('tmp-'))) { showToast('tasks', 'Un instant : la tâche s’enregistre.'); return }
    const olds = data.tasks.filter(t => ids.includes(t.id))
    if (!olds.length) return
    const local: Partial<TaskRow> = { ...patch }
    delete (local as TaskPatch).status
    patchData(d => ({ ...d, tasks: d.tasks.map(t => (ids.includes(t.id) ? { ...t, ...local } : t)) }))
    persist(() => updateTasks(supabase, ids, patch), () => patchData(d => ({ ...d, tasks: d.tasks.map(t => olds.find(o => o.id === t.id) ?? t) })))
  }
  const thr = S.stress_threshold
  const breath = breathOverride ?? S.breath
  // Pendant une étape du rituel, le choix vaut pour cette séance (l'étape garde le sien).
  const setBreath = (b: BreathKind) => {
    if (focus?.kind === 'ritual') { setBreathOverride(b); return }
    setBreathOverride(null)
    if (b !== S.breath) saveSet({ breath: b })
  }
  const minutesOf = (d: Date) => {
    const q = zonedParts(d, tz)
    return q.h * 60 + q.mi
  }
  const hmAt = (iso: string) => {
    const q = zonedParts(new Date(iso), tz)
    return hm(q.h * 60 + q.mi)
  }

  // ─── Heure et marché ──────────────────────────────────────────────
  const p = zonedParts(now, tz)
  const today = { y: p.y, m: p.m, d: p.d }
  const todayK = dayKey(today)
  const nowSec = p.h * 3600 + p.mi * 60 + p.s
  const nowMin = nowSec / 60
  const trading = isTradingDay(today)
  // Férié NYSE un jour de semaine : pas de session ni de journal, le sport reste.
  const holiday = isWeekday(today) ? usHoliday(today) : null
  const mt = usMarketTimes(today, tz)
  const OPEN = mt.open
  const SEND = mt.sessionEnd
  const MCLOSE = mt.close
  const early = trading && mt.earlyClose
  const nextDay = nextTradingDay(today)
  const nextMt = usMarketTimes(nextDay, tz)
  const nextIsTomorrow = dayKey(addDays(today, 1)) === dayKey(nextDay)
  const nextOpenLabel = nextIsTomorrow ? 'demain' : DAYS_FR[weekdayOf(nextDay)]
  const nextOpenAt = `${nextOpenLabel} à ${hm(nextMt.open)}`
  const nextOpenSec = (zonedToInstant(nextDay, 9 * 60 + 30, MARKET_TZ).getTime() - now.getTime()) / 1000
  // Rituel du jour (sa version, ou le rituel par défaut) et celui de la prochaine séance.
  const def = ritualDefFor(data.versions, todayK, S)
  const dayKind = ritualDayKind(todayK)
  const defNext = ritualDefFor(data.versions, dayKey(nextDay), S)
  const tomorrowSteps = placedForSession(defNext.steps, nextMt.open, defNext.buffer)
  const inSession = trading && nowMin >= OPEN && nowMin < SEND
  const sessionDone = trading && nowMin >= SEND
  const dateTxt = dateLabel(p.weekday, p.d, p.m)

  // ─── Corps ────────────────────────────────────────────────────────
  const whoopOk = whoop.state.status === 'ok' ? whoop.state : null
  const zone = whoopOk?.recovery.state === 'scored' ? whoopOk.recovery.zone : null
  // Base de l'alerte stress : FC au repos WHOOP du jour, sinon 52.
  const restWhoop = whoopOk?.recovery.restingHr ?? null
  const rest = restWhoop ?? 52
  const hrOn = heart.status === 'on'
  const nowMs = now.getTime()
  const hr = heart.bpm ?? rest
  const alert = heartAlert({ samples: toDaySamples(heart.samples, nowMs, nowSec), now: nowSec, rest, delta: thr, inSession, connected: hrOn, dismissedAt: dismissAt })
  const atLeast2 = (xs: number[]) => (xs.length > 1 ? xs : [hr, hr])
  const hrSeries = atLeast2(heartSeries(heart.samples, nowMs, 90, 2))
  // Mesure en direct pendant la session du jour (seulement si le bracelet était connecté).
  const sessionHeart = trading
    ? heartSummary(heart.samples, zonedToInstant(today, OPEN, tz).getTime(), zonedToInstant(today, SEND, tz).getTime())
    : null
  const sessionHeartTxt = sessionHeart ? `moyenne ${sessionHeart.avg} bpm, pic à ${sessionHeart.peak} à ${hmAt(new Date(sessionHeart.peakMs).toISOString())}` : null
  // Plus grosse activité WHOOP du jour, sous « Effort du jour ».
  const topWorkout = (whoopOk?.workouts ?? [])
    .filter(w => dayKeyAt(new Date(w.start), tz) === todayK)
    .reduce<NonNullable<typeof whoopOk>['workouts'][number] | null>((a, w) => (!a || (w.strain ?? 0) > (a.strain ?? 0) ? w : a), null)
  const strainSub = topWorkout
    ? `dont ${topWorkout.sport}${topWorkout.strain != null ? ` ${topWorkout.strain.toFixed(1).replace('.', ',')}` : ''} à ${hmAt(topWorkout.start)}`
    : 'aucune activité enregistrée'

  // ─── Tâches et blocs ──────────────────────────────────────────────
  const prioOf = (n: number): 0 | 1 | 2 => (n >= 2 ? 2 : n >= 1 ? 1 : 0)
  const fromDay = (dt: DayTask): Task => ({
    id: dt.row.id, title: dt.row.title, cat: dt.row.category ?? 'business', top: dt.row.top3, prio: prioOf(dt.row.priority),
    // Une tâche reportée perd son heure d'hier : on la replanifie avec l'horloge.
    at: dt.carried ? undefined : dt.row.planned_min ?? undefined, d: dt.row.duration_min ?? 30,
    day: 0, dayLabel: '', done: dt.done, carried: dt.carried,
  })
  const fromLater = (t: TaskRow): Task => {
    const n = dayDiff(todayK, t.planned_date!)
    const cd = parseDayKey(t.planned_date!)
    return {
      id: t.id, title: t.title, cat: t.category ?? 'business', top: t.top3, prio: prioOf(t.priority),
      at: t.planned_min ?? undefined, d: t.duration_min ?? 30, done: t.done, day: n,
      dayLabel: n < 7 ? capitalize(DAYS_FR[weekdayOf(cd)]) : `${cd.d} ${MONTHS_FR[cd.m - 1]}`,
    }
  }
  const todayTasks = tasksOfDay(data.tasks, todayK, tz, todayK).map(fromDay)
  const tasks = [...todayTasks, ...upcomingTasks(data.tasks, todayK).map(fromLater)]
  const tById = new Map(tasks.map(t => [t.id, t]))

  // ─── Rituel du jour : une seule séquence pour toute la page ───────
  const marks = marksOf(data, todayK)
  const ritDone = (k: string) => !!marks[k]?.done
  const ritDoneAt: Record<string, string> = Object.fromEntries(Object.entries(marks)
    .filter(([, m]) => m.done && m.done_at)
    .map(([k, m]) => [k, `${hmAt(m.done_at!)}${m.source === 'whoop' ? ' · via WHOOP' : ''}`]))
  // États (en cours, « À rattraper », « Pas fait »…) lus par la frise, la carte
  // Rituel, la carte Maintenant, le cockpit et le mode focus.
  const rsteps = dayRitualSteps({ def, dayKind, open: OPEN, sessionEnd: SEND, marks, now: nowMin })
  const ritState = stateByKey(rsteps)
  const ritItems = ritualStepList(rsteps, ritDoneAt)
  const defById: Record<string, RitualStepDef | undefined> = Object.fromEntries(def.steps.map(x => [x.id, x]))
  const focusStep = rsteps.find(x => x.step?.act === 'focus' && (x.state === 'current' || x.state === 'pending' || x.state === 'late'))
  focusCtx.current = { tz, focusStepId: focusStep?.k ?? null, breaths: Object.fromEntries(def.steps.map(x => [x.id, x.breath])) }
  const whoopStep = def.steps.find(x => x.act === 'check' && x.wh)

  const BL: DayBlock[] = []
  for (const r of rsteps) {
    if (r.kind !== 'pre' || !r.step) continue
    const x = r.step
    const viaWhoop = !!marks[x.id]?.done && marks[x.id]?.source === 'whoop'
    const detail = x.note || (x.act === 'focus' ? BREATH_LABEL[x.breath ?? 'carre'] : '')
    BL.push({
      id: `rit-${x.id}`, cat: iconCategory(x.ico), icon: x.ico, title: stepName(x),
      note: [viaWhoop ? 'via WHOOP' : '', detail].filter(Boolean).join(' · ') || undefined,
      s: r.s, e: r.e, ritual: x.id, whoop: viaWhoop,
    })
  }
  if (trading) {
    BL.push({ id: 'session', cat: 'trading', icon: 'session', title: 'Session US · NQ / YM', note: hrOn && inSession ? `live Discord · FC ${hr} bpm` : 'live Discord', s: OPEN, e: SEND, session: true })
    BL.push({ id: 'journal', cat: 'trading', icon: 'journal', title: 'Journal : noter la session', note: 'dashboard trading', s: SEND + 10, e: SEND + 25, ritual: 'journal' })
  }
  for (const ev of DAY_ROUTINE_BLOCKS) BL.push({ ...ev })
  // Google Agenda : rendez-vous d'aujourd'hui (et de demain pour la clôture), dans le fuseau de la page.
  const calNames = calendar.calendars.map(c => c.name ?? 'Google Agenda')
  const multiCal = calendar.calendars.length > 1
  const calToday = eventsOfDay(calendar.events, todayK, tz)
  const calTomorrow = eventsOfDay(calendar.events, shiftDay(todayK, 1), tz)
  for (const ev of calToday.timed) {
    const note = [
      multiCal ? calNames[ev.cal] : null,
      ev.link ? 'visio' : null,
      ev.clipped ? (ev.s === 0 ? 'depuis la veille' : 'jusqu’au lendemain') : null,
    ].filter(Boolean).join(' · ')
    BL.push({ id: `g${ev.id}`, cat: 'business', icon: ev.link ? 'video' : 'calendar', title: ev.title, note: note || undefined, s: ev.s, e: ev.e, meet: true, link: ev.link })
  }
  const allDayToday = calToday.allDay.map(a => ({ id: a.id, title: a.title, note: multiCal ? calNames[a.cal] : null }))
  for (const t of todayTasks) {
    if (t.at != null) BL.push({ id: `k${t.id}`, cat: t.cat, icon: CAT[t.cat].icon, title: t.short ?? t.title, note: t.top ? 'Top 3' : 'tâche', s: t.at, e: t.at + (t.d ?? 30), taskId: t.id, top: !!t.top })
  }
  BL.sort((a, b) => a.s - b.s)
  const journalDone = ritDone('journal')
  const dayRow = data.days.find(d => d.day === todayK)
  const closedRow = isClosed(dayRow) ? dayRow : null
  const closed = closedRow
    ? { score: closedRow.score, moved: closedRow.moved_count ?? 0, aside: closedRow.abandoned_count ?? 0, at: hmAt(closedRow.closed_at) }
    : null
  const slots = slotState(data.slots, todayK)
  const slot = slots.slot
  const zeroed = Object.fromEntries(slots.zeroed.map(k => [k, true])) as Partial<Record<(typeof INBOX_KEYS)[number], boolean>>
  const diff = postStates(data.posts, todayK)
  const pubAt: Partial<Record<PostChannel, string>> = Object.fromEntries(
    data.posts.filter(r => r.day === todayK && r.state === 'pub' && r.at_min != null).map(r => [r.channel, hm(r.at_min!)]))

  const isDone = (b: DayBlock) =>
    b.ritual ? ritDone(b.ritual)
      : b.taskId ? !!tById.get(b.taskId)?.done
        : b.slot !== undefined ? slot > b.slot
          : b.closing ? !!closed
            : b.e <= nowMin

  // État du jour d'une étape (productivity_ritual_marks) : la même ligne pour toutes les vues.
  const setRit = (k: RitualStepKey, v: boolean) => {
    const old = marks[k]
    const row: RitualMarkRow = { day: todayK, step_id: k, done: v, done_at: v ? new Date().toISOString() : null, skipped: v ? false : old?.skipped ?? false, source: 'manuel' }
    saveRow('marks', row, sameMark, () => saveMark(supabase, uid(), row))
  }
  const skipRit = (k: RitualStepKey) => {
    const old = marks[k]
    const row: RitualMarkRow = { day: todayK, step_id: k, done: old?.done ?? false, done_at: old?.done_at ?? null, skipped: true, source: 'manuel' }
    saveRow('marks', row, sameMark, () => saveMark(supabase, uid(), row))
  }
  // « Ouvrir une page » : l'étape est cochée et l'adresse s'ouvre (vérifiée encore ici).
  const openStepPage = (x: RitualStepDef) => {
    const url = x.url
    if (!isSafePageUrl(url)) { showToast('hero', URL_REFUSED); return }
    setRit(x.id, true)
    if (url.startsWith('/')) {
      const page = adminPageFromPath(url)
      if (page) onNavigate(page)
      else window.location.assign(url)
      return
    }
    openLink(url)
    showToast('hero', `« ${stepName(x)} » cochée. Ouverture de ${pageLabel(url)}…`)
  }
  const runStep = (x: RitualStepDef) => {
    if (x.act === 'focus') openFocus('ritual', x.id)
    else if (x.act === 'page') openStepPage(x)
    else setRit(x.id, true)
  }
  /** Enregistre le rituel à partir d'aujourd'hui (les jours passés gardent le leur). */
  const saveDef = (steps: RitualStepDef[] | null, buffer: number): Promise<boolean> => {
    const row: RitualVersionRow = { valid_from: todayK, steps, buffer_min: buffer }
    patchData(d => ({ ...d, versions: putRow(d.versions, row, sameVersion) }))
    version.current++
    pending.current++
    return Promise.resolve()
      .then(() => saveRitualVersion(supabase, uid(), row))
      .then(() => true, () => false)
      .finally(() => { pending.current-- })
  }
  const markTask = (id: string, v: boolean) => patchTasks([id], doneTaskPatch(v, new Date()))
  const noteSession = () => {
    setRit('journal', true)
    showToast('hero', 'Journal coché.')
  }
  const openTrading = () => onNavigate('trading-perso')

  // ─── Score ────────────────────────────────────────────────────────
  // Étapes faites sur étapes pas passées, journal compris (férié : étapes à heure fixe).
  const { done: ritCount, total: ritTotal } = dayRitualCounts(data, todayK)
  const zN = INBOX_KEYS.filter(k => zeroed[k]).length
  const live = dayScore({ ritualsDone: ritCount, ritualsTotal: ritTotal, tasks: todayTasks, diffusion: [diff.ig, diff.x, diff.dc], slotsDone: slot, channelsZeroed: zN })
  // Journée clôturée : score et piliers figés. Rouverte : de nouveau en direct.
  const score = closedRow ? closedRow.score : live.score
  const pillars: [number, number, number, number] = closedRow
    ? [closedRow.pillar_rituals ?? live.pillars[0], closedRow.pillar_tasks ?? live.pillars[1], closedRow.pillar_diffusion ?? live.pillars[2], closedRow.pillar_messages ?? live.pillars[3]]
    : live.pillars
  const tier = scoreTier(score)
  const weekIdx = (p.weekday + 6) % 7 // lundi = 0
  const pastBars = pastWeekBars(data, todayK, tz)
  const streak = streakAtLeast([score, ...pastScoresNewestFirst(data, todayK, tz)])
  const weekAvg = average([...pastBars.map(b => b.value), score])
  const pastAvg = average(pastBars.map(b => b.value))
  // Diffusion des jours passés de la semaine (points sous chaque canal).
  const monday = mondayOf(todayK)
  const pastPub = Object.fromEntries(POST_CHANNELS.map(k => [k, pastBars.map((_, i) => {
    const d = shiftDay(monday, i)
    return data.posts.some(r => r.day === d && r.channel === k && r.state === 'pub')
  })])) as Record<PostChannel, boolean[]>

  // ─── Carte Maintenant ─────────────────────────────────────────────
  const openN = todayTasks.filter(t => !t.done).length
  let hb: DayBlock | undefined
  if (sessionDone && !journalDone) hb = BL.find(b => b.id === 'journal')
  // Étape du rituel : seulement si c'est l'étape en cours (ritualStepStates).
  if (!hb) hb = nextOpenBlock(BL, nowMin, isDone, b => !!b.passive || (!!b.ritual && ritState[b.ritual] !== 'current'))
  if (!hb && nowMin >= 1140 && !closed) hb = BL.find(b => b.closing)

  const tFirst = tomorrowSteps[0]
  const tomorrowFirst = tFirst ? `${lowerFirst(stepName(tFirst.step))} à ${hm(tFirst.s)}` : null
  /** Carte Maintenant d'une étape du rituel : titre, texte et boutons selon son action. */
  const stepHero = (x: RitualStepDef): Pick<HeroModel, 'title' | 'desc' | 'primary' | 'secondary'> => {
    const nm = stepName(x)
    const title = nm + (x.name.trim() && nm.length <= 16 && !/session|march|ouverture/i.test(nm) ? ' avant la session' : '')
    const desc = x.act === 'focus'
      ? `${durTxt(x.d)} de ${BREATH_LABEL[x.breath ?? 'carre']}${x.note ? ` · ${x.note}` : ''}. Tu arrives à l’ouverture la tête claire, sans courir après le marché.`
      : x.act === 'page'
        ? `${x.note ? `${capitalizeFirst(x.note)} : ` : ''}${durTxt(x.d)} sur ${pageLabel(x.url)}.`
        : `${durTxt(x.d)} prévues${x.note ? ` : ${x.note}` : ''}. Coche l’étape quand c’est fait${x.wh ? ', ou laisse WHOOP la cocher en voyant ta séance' : ''}.`
    const primary = x.act === 'focus' ? { label: 'Commencer maintenant', icon: 'play' }
      : x.act === 'page' ? { label: pageLabel(x.url) === 'ton dashboard trading' ? 'Ouvrir le dashboard' : 'Ouvrir la page', icon: 'ext' }
        : { label: 'C’est fait', icon: 'check' }
    return {
      title, desc, primary: { ...primary, run: () => runStep(x) },
      secondary: { label: 'Passer cette fois', run: () => { skipRit(x.id); showToast('hero', `« ${nm} » passée : elle ne compte pas dans ton score.`) } },
    }
  }

  let hero: HeroModel
  const kickNow = `MAINTENANT · ${hm(nowMin)}:${String(p.s).padStart(2, '0')}`
  if (!hb) {
    hero = {
      kick: kickNow, alert: false, title: 'Journée bouclée',
      desc: `Repos. ${nextIsTomorrow ? 'Demain' : capitalizeFirst(nextOpenLabel)} : ${tomorrowFirst ? `${tomorrowFirst}, ` : ''}ouverture US à ${hm(nextMt.open)}.`,
      cdLabel: `OUVERTURE US ${nextIsTomorrow ? 'DEMAIN' : nextOpenLabel.toUpperCase()} DANS`, cd: clock(nextOpenSec),
      primary: { label: 'Voir demain', icon: 'arrow', run: () => showToast('hero', 'La vue de demain arrive avec l’intégration.') },
      next: [],
    }
  } else {
    const b = hb
    const cur = b.s <= nowMin && nowMin < b.e
    const late = nowMin >= b.e
    const cdLabel = late ? 'EN ATTENTE DEPUIS' : cur ? 'EN COURS · FIN DANS' : 'COMMENCE DANS'
    const cd = clock(late ? nowSec - b.e * 60 : cur ? b.e * 60 - nowSec : b.s * 60 - nowSec)
    let h: Pick<HeroModel, 'title' | 'desc' | 'primary' | 'secondary'>
    const stepDef = b.ritual && b.ritual !== 'journal' ? defById[b.ritual] : undefined
    if (stepDef) h = stepHero(stepDef)
    else if (b.session) h = { title: 'Session US · NQ / YM', desc: 'Live Discord avec la communauté. Tes setups validés, ta perte max respectée, rien d’autre.', primary: { label: 'Rejoindre le live', icon: 'ext', run: () => showToast('hero', 'Ouverture de Discord…') } }
    else if (b.ritual === 'journal') h = {
      title: 'Note ta session',
      desc: `Session terminée depuis ${Math.max(1, Math.round(nowMin - SEND))} min.${sessionHeartTxt ? ` Cœur en direct : ${sessionHeartTxt}.` : ''} Note ce qui s’est passé pendant que c’est frais.`,
      primary: { label: 'Noter ma session', icon: 'journal', run: noteSession },
      secondary: { label: 'Ouvrir le dashboard trading', run: openTrading },
    }
    else if (b.closing) h = {
      title: 'Clôture ta journée',
      desc: `${score} points aujourd’hui. ${openN ? `${openN} ${openN > 1 ? 'tâches encore ouvertes : reporte-les à demain en un clic.' : 'tâche encore ouverte : reporte-la à demain en un clic.'}` : 'Tout est bouclé.'}`,
      primary: { label: 'Clôturer la journée', icon: 'moon', run: () => setClosing(closed ? 'done' : 'form') },
    }
    else if (b.slot !== undefined) h = { title: 'Créneau messages', desc: 'WhatsApp, SMS et DM : vide tout, puis coupe les notifications jusqu’au prochain créneau.', primary: { label: 'Commencer le créneau', icon: 'inbox', run: () => showToast('hero', 'Coche chaque canal quand il est à zéro.') } }
    else if (b.meet) {
      const link = b.link
      h = {
        title: b.title, desc: `Rendez-vous Google Agenda, de ${hm(b.s)} à ${hm(b.e)}.`,
        primary: link
          ? { label: 'Rejoindre la visio', icon: 'video', run: () => openLink(link) }
          : { label: 'Ouvrir Google Agenda', icon: 'ext', run: () => openLink(GOOGLE_CALENDAR_DAY) },
      }
    }
    else if (b.taskId) {
      const id = b.taskId
      h = { title: tById.get(id)?.title ?? b.title, desc: `${b.top ? 'Une de tes 3 priorités du jour, ' : 'Tâche '}planifiée à ${hm(b.s)}.`, primary: { label: 'C’est fait', icon: 'check', run: () => markTask(id, true) } }
    } else h = { title: b.title, desc: b.note ?? '', primary: { label: 'C’est fait', icon: 'check', run: () => showToast('hero', 'Noté.') } }
    hero = {
      kick: kickNow, alert: false, cdLabel, cd, ...h,
      // Comme la ligne « Ensuite » du mode focus : jamais une heure déjà passée.
      next: BL.filter(x => x.s > b.s && x.s > nowMin && !isDone(x) && !x.passive).slice(0, 3).map(x => ({ time: hm(x.s), title: x.title, cat: x.cat })),
    }
  }
  if (alert.on) {
    hero = {
      kick: `SIGNAL DE STRESS · ${hr} BPM`, alert: true,
      title: 'Respire avant ton prochain trade',
      desc: `Ta fréquence cardiaque est à ${hr} bpm depuis plus de 3 min, ${hr - rest} au-dessus de ton repos, en pleine session. C’est souvent là que partent les trades impulsifs.`,
      cdLabel: 'SESSION EN COURS · FIN DANS', cd: clock(SEND * 60 - nowSec),
      primary: { label: 'Respirer 60 s', icon: 'med', run: () => openFocus('quick') },
      secondary: { label: 'Je gère, masquer 10 min', run: () => { setDismissAt(nowSec); showToast('hero', 'Alerte masquée 10 min. Reste sur ton plan.') } },
      next: hero.next,
    }
  }

  // ─── Cadran Ouverture US ──────────────────────────────────────────
  let dial: DialModel
  if (trading && nowMin < OPEN) {
    const rem = OPEN * 60 - nowSec
    dial = { kicker: 'OUVERTURE US', cd: clock(rem), sub: early ? `${hm(OPEN)} · clôture ${hm(MCLOSE)}` : `${hm(OPEN)} · NQ · YM`, p: Math.max(0, Math.min(1, 1 - rem / 7200)), badge: 'Marché US · pré-ouverture', dot: 'var(--color-warn)', halo: 'rgba(var(--color-warn-rgb), 0.18)', aria: `Ouverture du marché US dans ${human(rem)}` }
  } else if (trading && nowMin < MCLOSE) {
    const rem = MCLOSE * 60 - nowSec
    dial = { kicker: 'MARCHÉ US OUVERT', cd: clock(rem), sub: early ? `clôture anticipée à ${hm(MCLOSE)}` : `avant la clôture de ${hm(MCLOSE)}`, p: (nowMin - OPEN) / (MCLOSE - OPEN), badge: 'Marché US · ouvert', dot: 'var(--pv-gold)', halo: 'rgba(var(--pv-gold-rgb), 0.2)', aria: `Marché US ouvert, clôture dans ${human(rem)}` }
  } else if (holiday) {
    dial = { kicker: 'MARCHÉ US FERMÉ', cd: clock(nextOpenSec), sub: `${holiday} · reprise ${nextOpenLabel} ${hm(nextMt.open)}`, p: 0, badge: `Marché US · fermé (${holiday})`, dot: '#52525b', halo: 'rgba(82, 82, 91, 0.25)', aria: `Marché US fermé pour ${holiday}, prochaine ouverture ${nextOpenAt}` }
  } else {
    dial = { kicker: 'PROCHAINE OUVERTURE', cd: clock(nextOpenSec), sub: `${nextOpenLabel} · ${hm(nextMt.open)}`, p: 0, badge: 'Marché US · fermé', dot: '#52525b', halo: 'rgba(82, 82, 91, 0.25)', aria: `Marché US fermé, prochaine ouverture ${nextOpenLabel} à ${hm(nextMt.open)}` }
  }

  // ─── Horloges ─────────────────────────────────────────────────────
  const paris = zonedParts(now, PARIS_TZ)
  const ny = zonedParts(now, MARKET_TZ)
  const pad = (n: number) => String(n).padStart(2, '0')
  const clocks = [
    { city: tz === HOME_TZ ? 'GUADELOUPE' : (tz.split('/').pop() ?? tz).replace(/_/g, ' ').toUpperCase(), time: `${pad(p.h)}:${pad(p.mi)}:${pad(p.s)}`, main: true },
    { city: 'PARIS', time: `${pad(paris.h)}:${pad(paris.mi)}`, main: false },
    { city: 'NEW YORK', time: `${pad(ny.h)}:${pad(ny.mi)}`, main: false },
  ]
  // Prénom pas encore chargé : « Bonjour. » plutôt que « Bonjour . ».
  const greet = firstName
    ? (p.h < 12 ? `Bonjour ${firstName}.` : p.h < 18 ? `Bon après-midi, ${firstName}.` : `Bonsoir ${firstName}.`)
    : (p.h < 12 ? 'Bonjour.' : p.h < 18 ? 'Bon après-midi.' : 'Bonsoir.')
  const googleN = BL.filter(b => b.meet).length + allDayToday.length
  const nTop = todayTasks.filter(t => t.top).length
  const tasksTxt = todayTasks.length === 0 ? 'aucune tâche'
    : `${todayTasks.length} ${todayTasks.length > 1 ? 'tâches' : 'tâche'}${nTop ? ` dont ${nTop} ${nTop > 1 ? 'prioritaires' : 'prioritaire'}` : ''}`
  const meetTxt = calendar.status === 'ok' || calendar.fetchedAt ? `${googleN || 'aucun'} rendez-vous · ` : ''
  const summary = `${meetTxt}${tasksTxt} · ${trading ? `ouverture US à ${hm(OPEN)}${early ? `, clôture anticipée à ${hm(MCLOSE)}` : ''}` : holiday ? `marché US fermé (${holiday}), ouverture ${nextOpenAt}` : `marché fermé, ouverture ${nextOpenAt}`}`
  const pulseOn = p.s % 2 === 1

  // ─── Ajout rapide ─────────────────────────────────────────────────
  const parsed = draft.trim() ? parseQuickAdd(draft, p.weekday) : null
  const addTask = () => {
    if (!parsed || !parsed.title) return
    const tmp = `tmp-${Date.now()}`
    const nt: NewTask = {
      title: parsed.title, category: parsed.cat, priority: parsed.prio, top3: parsed.top,
      planned_date: shiftDay(todayK, parsed.day), planned_min: parsed.at, duration_min: 30,
    }
    patchData(d => ({ ...d, tasks: [...d.tasks, { id: tmp, ...nt, done: false, done_at: null, abandoned_at: null }] }))
    persist(async () => {
      const row = await insertTask(supabase, nt)
      patchData(d => ({ ...d, tasks: d.tasks.map(t => (t.id === tmp ? row : t)) }))
    }, () => patchData(d => ({ ...d, tasks: d.tasks.filter(t => t.id !== tmp) })))
    setDraft('')
    setFresh(tmp)
    setTimeout(() => setFresh(f => (f === tmp ? null : f)), 60)
    setTab(parsed.day ? 'avenir' : tab === 'faites' ? 'jour' : tab)
    showToast('tasks', parsed.day
      ? `Ajoutée à ${parsed.day === 1 ? 'demain' : parsed.dayLabel.toLowerCase()}${parsed.at !== null ? ` à ${hm(parsed.at)}` : ''}.`
      : parsed.at !== null ? `Ajoutée et placée à ${hm(parsed.at)} dans ta journée.` : 'Ajoutée à ta liste du jour.')
  }
  const planTask = (t: Task) => {
    const at = firstFreeSlot(BL, Math.max(nowMin, 7 * 60))
    if (at === null) { showToast('tasks', 'Plus de créneau libre aujourd’hui : écris « demain » pour la reporter.'); return }
    // Une tâche reportée replanifiée devient une tâche d'aujourd'hui.
    patchTasks([t.id], { planned_min: Math.floor(at), duration_min: 30, ...(t.carried ? { planned_date: todayK } : {}) })
    showToast('tasks', `Planifiée à ${hm(at)}, elle apparaît dans ta journée.`)
  }
  const planHere = (start: number) => {
    setDraft(`${hm(start).replace(':', 'h')} `)
    setTab('jour')
    showToast('tasks', `Écris ta tâche : elle sera placée à ${hm(start)}.`)
    if (cockpit) {
      // Le panneau se ferme et rend le focus à son bouton : on passe ensuite au champ du cockpit.
      setPanel(null)
      setTimeout(() => ckQaRef.current?.focus(), 0)
    } else qaRef.current?.focus()
  }

  // ─── WHOOP ────────────────────────────────────────────────────────
  const disconnectWhoop = () => {
    void whoop.disconnect().then(ok => showToast('hero', ok ? 'WHOOP déconnecté : tes accès sont effacés.' : 'Déconnexion WHOOP impossible pour l’instant. Réessaie.'))
  }

  // ─── Diffusion ────────────────────────────────────────────────────
  const savePostState = (k: PostChannel, next: DiffusionState) => {
    const row = { day: todayK, channel: k, state: next, at_min: next === 'pub' ? Math.floor(nowMin) : null }
    saveRow('posts', row, samePost, () => savePost(supabase, uid(), row))
  }

  // ─── Clôture ──────────────────────────────────────────────────────
  // « Demain » : rien à écrire, la tâche reviendra demain, « reportée ».
  // « Plus tard » : abandoned_at, la tâche quitte la page et reste dans le kanban.
  const closeDay = (rep: Record<string, 'demain' | 'plus-tard'>, energy: number, victory: string) => {
    const opens = todayTasks.filter(t => !t.done)
    const asideIds = opens.filter(t => rep[t.id] === 'plus-tard' && !t.id.startsWith('tmp-')).map(t => t.id)
    const closedAt = new Date().toISOString()
    const row: DayRow = {
      day: todayK, closed_at: closedAt, score: live.score,
      pillar_rituals: round3(live.pillars[0]), pillar_tasks: round3(live.pillars[1]),
      pillar_diffusion: round3(live.pillars[2]), pillar_messages: round3(live.pillars[3]),
      energy: energy || null, victory: victory.trim().slice(0, 500) || null,
      moved_count: opens.length - asideIds.length, abandoned_count: asideIds.length,
    }
    const oldDay = dayRow
    const oldTasks = data.tasks.filter(t => asideIds.includes(t.id))
    patchData(d => ({
      ...d,
      days: putRow(d.days, row, sameDay),
      tasks: d.tasks.map(t => (asideIds.includes(t.id) ? { ...t, abandoned_at: closedAt } : t)),
    }))
    persist(async () => {
      await updateTasks(supabase, asideIds, { abandoned_at: closedAt })
      try {
        await saveDay(supabase, uid(), row)
      } catch (e) {
        await updateTasks(supabase, asideIds, { abandoned_at: null }).catch(() => {})
        throw e
      }
    }, () => patchData(d => ({
      ...d,
      days: restoreRow(d.days, row, oldDay, sameDay),
      tasks: d.tasks.map(t => oldTasks.find(o => o.id === t.id) ?? t),
    })))
    setClosing('done')
  }
  // Rouvrir le jour même : le score repart en direct, les tâches mises de côté à cette clôture reviennent.
  const reopenDay = () => {
    if (!closedRow) return
    const at = new Date(closedRow.closed_at).getTime()
    const back = data.tasks.filter(t => t.abandoned_at && new Date(t.abandoned_at).getTime() === at)
    const ids = back.map(t => t.id)
    const row: DayRow = { ...closedRow, closed_at: null }
    patchData(d => ({
      ...d,
      days: putRow(d.days, row, sameDay),
      tasks: d.tasks.map(t => (ids.includes(t.id) ? { ...t, abandoned_at: null } : t)),
    }))
    persist(async () => {
      await updateTasks(supabase, ids, { abandoned_at: null })
      try {
        await saveDay(supabase, uid(), row)
      } catch (e) {
        await updateTasks(supabase, ids, { abandoned_at: closedRow.closed_at }).catch(() => {})
        throw e
      }
    }, () => patchData(d => ({
      ...d,
      days: putRow(d.days, closedRow, sameDay),
      tasks: d.tasks.map(t => back.find(o => o.id === t.id) ?? t),
    })))
    setClosing(null)
    showToast('hero', 'Journée rouverte : ton score repart en direct.')
  }
  // Ligne « Ensuite » du mode focus : le prochain bloc à venir, jamais une heure passée.
  const focusNext = nextUpcomingBlock(BL, nowMin, isDone, b =>
    !!b.passive || !!(b.ritual && marks[b.ritual]?.skipped) || (focus?.kind === 'ritual' && b.ritual === focus.stepId))
  const tomorrowN = calTomorrow.timed.length + calTomorrow.allDay.length
  const firstTomorrow = calTomorrow.timed.find(e => e.s > 0)
  // Rendez-vous du lendemain seulement si la ligne parle bien de demain (pas du lundi suivant un vendredi).
  const tomorrowMeetTxt = nextIsTomorrow && (calendar.status === 'ok' || calendar.fetchedAt)
    ? ` · ${tomorrowN ? `${tomorrowN} rendez-vous${firstTomorrow ? `, le premier à ${hm(firstTomorrow.s)}` : ''}` : 'aucun rendez-vous'}`
    : ''
  const tomorrowText = [
    ...tomorrowSteps.slice(0, 2).map((x, i) => `${i ? lowerFirst(stepName(x.step)) : stepName(x.step)} ${hm(x.s)}`),
    `ouverture US ${hm(nextMt.open)}`,
  ].join(' · ') + tomorrowMeetTxt

  // ─── Cartes partagées (page empilée et panneaux du cockpit) ────────
  const toastAt = (w: ToastWhere) => (!cockpit && toast?.where === w ? toast.text : null)
  const heartBox: BodyHeart = {
    status: heart.status, hr, series: hrSeries, alertRaw: alert.raw, threshold: alert.threshold, delta: thr,
    rest, restFromWhoop: restWhoop != null,
    idleText: !trading
      ? `Pas de session aujourd’hui. Avant la prochaine ouverture (${nextOpenAt}), connecte ton bracelet : pendant la session, ta fréquence cardiaque s’affiche ici en direct.`
      : nowMin < OPEN
      ? `Connecte ton bracelet avant ${hm(OPEN)} : pendant la session, ta fréquence cardiaque s’affiche ici en direct, et tu es prévenu si elle s’emballe.`
      : nowMin < SEND ? 'Connecte ton bracelet pour suivre ta fréquence cardiaque pendant la session.'
        : sessionHeartTxt ? `Session terminée. Cœur en direct : ${sessionHeartTxt}.` : 'Session terminée. Connecte ton bracelet avant la prochaine session pour suivre ta fréquence cardiaque en direct.',
    onConnect: () => { void heart.connect() },
    onReconnect: () => { void heart.reconnect() },
    onDisconnect: heart.disconnect,
    onCycleThreshold: () => saveSet({ stress_threshold: nextThreshold(thr) }),
  }
  const publishedN = (['ig', 'x', 'dc'] as const).filter(k => diff[k] === 'pub').length
  const toggleBlock = (b: DayBlock) => {
    const done = isDone(b)
    if (b.ritual) setRit(b.ritual, !done)
    else if (b.taskId) markTask(b.taskId, !done)
  }
  const blockAct = (b: DayBlock) => {
    if (b.meet && b.link) openLink(b.link)
    else if (cockpit && b.slot !== undefined) setPanel('messages')
    else showToast('tl', b.session ? 'Ouverture du live Discord…' : 'Ton créneau messages est dans la carte Messages, plus bas.')
  }
  const calendarInfo = { status: calendar.status, syncedAt: calendar.fetchedAt ? hm(minutesOf(calendar.fetchedAt)) : null, names: calNames }
  const nextOpenText = holiday ? `Fermé (${holiday}) · ouverture ${nextOpenAt}` : `Marché fermé · ouverture ${nextOpenAt}`
  const ritualEmptyText = holiday
    ? `Marché US fermé pour ${holiday} : pas de session ni de journal aujourd’hui. Prochaine ouverture ${nextOpenAt}.`
    : `Pas de session aujourd’hui : prochaine ouverture ${nextOpenAt}.`
  const toggleSlotChannel = (k: (typeof INBOX_KEYS)[number]) => {
    if (slot >= 2) return
    const nz = { ...zeroed, [k]: !zeroed[k] }
    const list = INBOX_KEYS.filter(x => nz[x])
    const full = list.length === INBOX_KEYS.length
    const row: SlotRow = { day: todayK, slot, done: full, done_at: full ? new Date().toISOString() : null, channels_zeroed: [...list] }
    saveRow('slots', row, sameSlot, () => saveSlot(supabase, uid(), row))
    if (full) showToast('msg', `Créneau terminé. Notifications coupées jusqu’au prochain.`)
  }

  const scoreCard = (inPanel = false) => (
    <ScoreCard
      hideTitle={inPanel}
      score={score} tier={tier} pillars={pillars} mounted={mounted}
      counts={{ rituals: ritCount, ritualsTotal: ritTotal, tasksDone: todayTasks.filter(t => t.done).length, tasksTotal: todayTasks.length, published: publishedN, slots: Math.min(slot, 2) }}
      weekIdx={weekIdx} pastBars={pastBars} weekAvg={weekAvg} streak={streak} today={today}
    />
  )
  const bodyCard = (inPanel = false) => (
    <BodyCard
      hideTitle={inPanel}
      restDay={!trading} mounted={mounted} pulseOn={pulseOn}
      whoop={whoop.state}
      syncedAt={whoopOk ? hmAt(whoopOk.syncedAt) : null}
      strainSub={strainSub}
      onWhoopDisconnect={disconnectWhoop}
      heart={heartBox}
      whoopRitualStep={whoopStep ? stepName(whoopStep) : null}
    />
  )
  const dayCard = (inPanel: boolean) => (
    <DayCard
      blocks={BL} nowMin={nowMin} nowSec={nowSec} dateTxt={dateTxt} compact={inPanel ? false : compact} trading={trading}
      market={{ open: OPEN, close: MCLOSE, early, holiday }} isDone={isDone} ritualStates={ritState} pulseOn={pulseOn}
      toast={toastAt('tl')}
      onToggle={toggleBlock}
      onAction={blockAct}
      calendar={calendarInfo}
      allDay={allDayToday}
      onPlanHere={planHere}
      defaultShowPast={inPanel}
      hideTitle={inPanel}
    />
  )
  const tasksCard = (inputRef: typeof qaRef, inPanel = false) => (
    <TasksCard
      hideTitle={inPanel}
      tasks={tasks} tab={tab} setTab={setTab} draft={draft} setDraft={setDraft} parsed={parsed} onAdd={addTask}
      inputRef={inputRef} fresh={fresh} onToggle={(t) => markTask(t.id, !t.done)} onPlan={planTask}
      toast={toastAt('tasks')}
    />
  )
  const diffusionCard = () => (
    <DiffusionCard
      weekIdx={weekIdx} pastPub={pastPub}
      diff={diff} pubAt={pubAt} sessionDone={sessionDone}
      onCycle={(k, next) => savePostState(k, next)}
      onDrafts={() => {
        if (diff.dc !== 'pub') savePostState('dc', 'ready')
        if (diff.x !== 'pub') savePostState('x', 'ready')
        showToast('diff', 'Brouillons prêts : récap Discord et thread X, à valider.')
      }}
      onLink={l => showToast('diff', `Ouverture : ${l.toLowerCase()}…`)}
      toast={toastAt('diff')}
    />
  )
  const messagesCard = () => (
    <MessagesCard
      slot={slot} zeroed={zeroed} nowMin={nowMin} nowSec={nowSec}
      onToggle={toggleSlotChannel}
      onPipeline={() => onNavigate('pipeline')}
      toast={toastAt('msg')}
    />
  )
  const tradingInput = {
    zone, routineDone: ritDone('routine'), noted: journalDone, trading,
    nowMin, nowSec, open: OPEN, sessionEnd: SEND, inSession,
    hrOn, hr, alertRaw: alert.raw, sessionHeart: sessionHeartTxt, weekIdx, nextOpenText,
  }

  // ─── Cockpit : carte qui compte maintenant, clôture due ───────────
  const closeAt = BL.find(b => b.closing)?.s ?? 1140
  const hi = cockpitHighlight({ alert: alert.raw, trading, nowMin, open: OPEN, sessionEnd: SEND, noted: journalDone, published: publishedN, closeAt })
  const PANELS: Record<PanelKey, { kicker: string; title: string; body: () => ReactNode }> = {
    taches: { kicker: 'TÂCHES', title: 'Toutes tes tâches', body: () => tasksCard(panelQaRef, true) },
    journee: { kicker: 'MA JOURNÉE', title: `${dateTxt}, en entier`, body: () => dayCard(true) },
    score: { kicker: 'SCORE DU JOUR', title: 'Ton score et ta semaine', body: () => scoreCard(true) },
    corps: { kicker: 'CORPS · WHOOP', title: bodyTitle(whoop.state, !trading), body: () => bodyCard(true) },
    messages: { kicker: 'MESSAGES · DIFFUSION', title: 'Inbox et publications', body: () => <>{messagesCard()}{diffusionCard()}</> },
    rituel: {
      kicker: 'RITUEL AVANT SESSION', title: 'Modifier mon rituel',
      body: () => (
        <RitualEditor
          def={def}
          defaultDef={defaultRitual({ sport: S.sport_min, med: S.med_min, routine: S.routine_min }, S.breath)}
          open={trading ? OPEN : nextMt.open} sessionEnd={trading ? SEND : nextMt.sessionEnd}
          onSave={saveDef}
        />
      ),
    },
  }
  // Action de l'étape en cours (carte Rituel) : selon l'action choisie pour l'étape.
  const ritualAction = (x: RitualStepItem): RitualAction => {
    if (x.kind === 'session') return { label: 'Rejoindre', icon: 'ext', run: () => showToast('hero', 'Ouverture du live Discord…') }
    if (x.kind === 'journal') return { label: 'Noter', icon: 'journal', run: noteSession }
    const d = defById[x.k]
    const run = () => { if (d) runStep(d) }
    return d?.act === 'focus' ? { label: 'Commencer', icon: 'play', run }
      : d?.act === 'page' ? { label: 'Ouvrir', icon: 'ext', run }
        : { label: 'C’est fait', icon: 'check', run }
  }
  const openClosing = () => setClosing(closed ? 'done' : 'form')

  return (
    <>
      {cockpit ? (
        <Cockpit
          hidden={overlayOpen || !!panel} mounted={mounted} pulseOn={pulseOn}
          head={{ dateTxt, greet, summary, clocks, closed: !!closed, cloHot: closingDue(nowMin, closeAt, !!closed) }}
          score={{ score, tier, pillars }}
          hi={hi} alert={alert.raw} hero={hero} dial={dial}
          ritual={{
            steps: ritItems, count: ritCount, total: ritTotal, sessionEnd: SEND, nowSec, emptyText: ritualEmptyText,
            onToggle: (k, v) => setRit(k, v), onEdit: () => setPanel('rituel'),
          }}
          body={{ whoop: whoop.state, syncedAt: whoopOk ? hmAt(whoopOk.syncedAt) : null, strainSub, restDay: !trading, heart: heartBox }}
          day={{
            blocks: BL, nowMin, nowSec, isDone, ritualStates: ritState, trading,
            market: { open: OPEN, close: MCLOSE, early, holiday }, calendar: calendarInfo, googleN,
            onToggle: toggleBlock, onAction: blockAct, onPlanHere: planHere,
          }}
          tasks={{ today: todayTasks, draft, setDraft, parsed, onAdd: addTask, inputRef: ckQaRef, onToggle: (t) => markTask(t.id, !t.done) }}
          diff={{ diff, pubAt, onCycle: (k, next) => savePostState(k, next), slot, zeroedN: zN, nowMin }}
          trade={{ ...tradingInput, onNote: noteSession, onOpenTrading: openTrading }}
          onOpen={setPanel}
          onClosing={openClosing}
          onFocus={() => openFocus()}
        />
      ) : (
      <div className={s.page} aria-hidden={overlayOpen || !!panel || undefined}>
        <Reveal delay={0}>
          <header className={s.header}>
            <div className={s.headText}>
              <span className={s.kickerGold}>PRODUCTIVITÉ · {dateTxt.toUpperCase()}</span>
              <h1 className={s.h1}>{greet}</h1>
              <p className={s.summary}>{summary}</p>
            </div>
            <div className={s.headActions}>
              <div className={s.clocks}>
                {clocks.map(c => (
                  <div key={c.city} className={s.clock}>
                    <span className={s.clockCity}>{c.city}</span>
                    <span className={c.main ? s.clockMain : s.clockOther}>{c.time}</span>
                  </div>
                ))}
                <span className={s.marketBadge}>
                  <span aria-hidden="true" className={s.pulse} style={{ width: 8, height: 8, background: dial.dot, boxShadow: `0 0 0 ${pulseOn ? 7 : 2}px ${dial.halo}` }} />
                  {dial.badge}
                </span>
              </div>
              <button type="button" className={s.btnGhost} onClick={openClosing}>
                <Icon name="moon" stroke="var(--pv-gold)" />{closed ? 'Clôturée' : 'Clôturer'}
              </button>
              <button type="button" className={s.btnGold} onClick={() => openFocus()} aria-keyshortcuts="F">
                <Icon name="target" stroke="var(--pv-ink)" width={2} />Mode focus<kbd className={s.kbd}>F</kbd>
              </button>
            </div>
          </header>
        </Reveal>

        <div className={s.row}>
          <NowCard hero={hero} dial={dial} mounted={mounted} compact={compact} pulseOn={pulseOn} toast={toastAt('hero')} />
          {scoreCard()}
        </div>

        {bodyCard()}

        <div className={s.rowTop}>
          {dayCard(false)}
          <div className={s.col} style={{ flex: '1 1 380px' }}>
            <RitualCard
              steps={ritItems} count={ritCount} total={ritTotal} sessionEnd={SEND} nowSec={nowSec} pulseOn={pulseOn}
              buffer={def.buffer} trading={trading} emptyText={ritualEmptyText}
              onToggle={(k, v) => setRit(k, v)}
              action={ritualAction}
              onEdit={() => setPanel('rituel')}
            />
            {tasksCard(qaRef)}
          </div>
        </div>

        <div className={s.row}>
          {diffusionCard()}
          {messagesCard()}
          <TradingCard {...tradingInput} mounted={mounted} onNote={noteSession} onOpenTrading={openTrading} />
        </div>
      </div>
      )}

      {panel && (
        <CockpitPanel kicker={PANELS[panel].kicker} title={PANELS[panel].title} onClose={() => setPanel(null)} blockedRef={blockedRef} hidden={overlayOpen}>
          {PANELS[panel].body()}
        </CockpitPanel>
      )}
      {cockpit && <CockpitToast text={toast?.text ?? null} />}

      {focus && (
        <FocusOverlay
          kind={focus.kind} stepName={focus.stepId ? stepName(defById[focus.stepId]) : undefined}
          totalSec={focus.kind === 'quick' ? 60 : (focus.kind === 'ritual' && focus.stepId ? defById[focus.stepId]?.d ?? S.med_min : S.med_min) * 60}
          breath={breath} setBreath={setBreath}
          hrOn={hrOn} hr={hr} hrStart={(calmAt != null ? heartAt(heart.samples, calmAt) : null) ?? hr}
          hrSeries={atLeast2(heartSeries(heart.samples, nowMs, 30, 2))}
          nextText={focusNext ? `Ensuite : ${lowerFirst(focusNext.title)} à ${hm(focusNext.s)}${trading && nowMin < OPEN && !focusNext.session ? ` · ouverture US à ${hm(OPEN)}` : ''}` : null}
          onClose={() => { setFocus(null); setBreathOverride(null) }}
          onFinish={() => {
            setFocus(null)
            setBreathOverride(null)
            if (focus.kind === 'quick') {
              showToast('hero', 'Bien joué. Ta fréquence cardiaque redescend : reprends ta session à froid.')
            } else if (focus.kind === 'free') {
              showToast('hero', 'Méditation libre terminée.')
            } else {
              // Étape « Mode focus » du rituel : cochée à la fin.
              const sid = focus.stepId
              const st = sid ? defById[sid] : undefined
              if (sid) setRit(sid, true)
              const at = rsteps.find(r => r.k === sid)?.s ?? -1
              const nxt = rsteps.find(r => r.kind === 'pre' && r.s > at && r.k !== sid && !ritDone(r.k))
              showToast('hero', `${st ? `« ${stepName(st)} » faite.` : 'Bien joué.'}${nxt?.step ? ` Prochaine étape : ${lowerFirst(stepName(nxt.step))}.` : ''}`)
            }
          }}
        />
      )}

      {closing && (
        <ClosingSheet
          step={closing} firstName={firstName} dateTxt={dateTxt} nowHm={hm(nowMin)}
          score={score} tier={tier}
          pillars={[
            { label: 'Rituels', val: `${ritCount}/${ritTotal}` },
            { label: 'Tâches', val: `${todayTasks.filter(t => t.done).length}/${todayTasks.length}` },
            { label: 'Diffusion', val: `${(['ig', 'x', 'dc'] as const).filter(k => diff[k] === 'pub').length}/3` },
            { label: 'Messages', val: `${Math.min(slot, 2)}/2` },
          ]}
          openTasks={todayTasks.filter(t => !t.done)}
          average={pastAvg}
          initial={{ energy: dayRow?.energy ?? 0, victory: dayRow?.victory ?? '' }}
          tomorrowText={tomorrowText}
          tomorrowFirst={tomorrowFirst}
          tomorrowLabel={nextIsTomorrow ? 'Demain' : capitalizeFirst(nextOpenLabel)}
          closed={closed}
          onCloseDay={closeDay}
          onReopen={reopenDay}
          onClose={() => setClosing(null)}
        />
      )}

      {saveErr && <p role="status" className={s.saveErr}>{SAVE_ERROR}</p>}
    </>
  )
}

const GOOGLE_CALENDAR_DAY = 'https://calendar.google.com/calendar/r/day'

/** Message au retour de la connexion WHOOP (/api/admin/whoop/callback). */
const WHOOP_RETURN: Record<string, string> = {
  ok: 'WHOOP connecté.',
  refus: 'Connexion WHOOP annulée.',
  erreur: 'Connexion WHOOP impossible pour l’instant. Réessaie.',
  config: 'WHOOP n’est pas encore configuré sur le serveur.',
}

function openLink(url: string) {
  window.open(url, '_blank', 'noopener,noreferrer')
}

/** Nom affiché d'une étape (jamais vide). */
function stepName(x: RitualStepDef | undefined) {
  return x?.name.trim() || 'Étape sans nom'
}

function lowerFirst(x: string) {
  // « Session US » garde ses capitales après la 1re lettre.
  return x.charAt(0).toLowerCase() + x.slice(1)
}

function capitalizeFirst(x: string) {
  return x.charAt(0).toUpperCase() + x.slice(1)
}
