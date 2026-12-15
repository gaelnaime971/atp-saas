'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { AdminPage } from '@/lib/nav/admin-nav'
import {
  HOME_TZ, PARIS_TZ, MARKET_TZ, zonedParts, usMarketTimes, isTradingDay, isWeekday, nextTradingDay, addDays, weekdayOf, zonedToInstant, dayKey,
} from '@/lib/productivity/time'
import { usHoliday } from '@/lib/productivity/us-market-calendar'
import { pickFocusKind, type FocusKind } from '@/lib/productivity/focus'
import { hm, clock, human, dateLabel, DAYS_FR } from '@/lib/productivity/format'
import { dayScore, scoreTier, streakAtLeast } from '@/lib/productivity/score'
import { placeRitual, dayRitualSteps, stateByKey, DEFAULT_DURATIONS, type RitualDurations, type RitualKey } from '@/lib/productivity/ritual'
import { nextOpenBlock, nextUpcomingBlock, firstFreeSlot } from '@/lib/productivity/timeline'
import { parseQuickAdd } from '@/lib/productivity/quick-add'
import { recoveryZone, heartAlert, nextThreshold, DEFAULT_THRESHOLD, type HeartSample } from '@/lib/productivity/body'
import type { BreathKind } from '@/lib/productivity/breath'
import type { DiffusionState } from '@/lib/productivity/score'
import {
  DEMO_TASKS, DEMO_EVENTS, DEMO_SPORT, DEMO_RECOVERY, DEMO_ZONE_METRICS, DEMO_DIFFUSION, DEMO_CONNECT_MS,
  DEMO_WEEK_SCORES, DEMO_STRESS, DEMO_SESSION_RESULT, demoHeartRate,
} from '@/lib/productivity/demo'
import type { DayBlock, DialModel, HeroModel, Task, ToastState, ToastWhere } from './types'
import NowCard from './NowCard'
import ScoreCard from './ScoreCard'
import BodyCard from './BodyCard'
import DayCard from './DayCard'
import RitualCard from './RitualCard'
import TasksCard from './TasksCard'
import DiffusionCard from './DiffusionCard'
import MessagesCard from './MessagesCard'
import TradingCard from './TradingCard'
import FocusOverlay from './FocusOverlay'
import ClosingSheet from './ClosingSheet'
import Reveal from '@/components/ui/Reveal'
import { Icon } from './parts'
import s from './productivity.module.css'

/**
 * Page admin « Productivité » : le cockpit de la journée.
 * Étape 1 : interface complète, vraie heure, données de démo
 * (lib/productivity/demo.ts). Rien n'est enregistré.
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

const RITUAL_KEYS: RitualKey[] = ['sport', 'med', 'routine', 'journal']
const INBOX_KEYS = ['wa', 'sms', 'ig', 'x', 'dc'] as const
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

  const [rit, setRitState] = useState<Record<RitualKey, boolean>>({ sport: false, med: false, routine: false, journal: false })
  const [skip, setSkip] = useState<Partial<Record<RitualKey, boolean>>>({})
  const [sportUndo, setSportUndo] = useState(false)
  const [ritAt, setRitAt] = useState<Partial<Record<RitualKey, string>>>({})
  const [dur, setDur] = useState<RitualDurations>(DEFAULT_DURATIONS)
  const [tasks, setTasks] = useState<Task[]>(() => DEMO_TASKS.map(t => ({ ...t, done: !!t.done, day: t.day ?? 0, prio: t.prio ?? 0 })))
  const [diff, setDiff] = useState<Record<'ig' | 'x' | 'dc', DiffusionState>>(DEMO_DIFFUSION)
  const [pubAt, setPubAt] = useState<Partial<Record<'ig' | 'x' | 'dc', string>>>({})
  const [slot, setSlot] = useState(0)
  const [zeroed, setZeroed] = useState<Partial<Record<(typeof INBOX_KEYS)[number], boolean>>>({})
  const [noted, setNoted] = useState(false)
  const [hrOn, setHrOn] = useState(false)
  const [hrBusy, setHrBusy] = useState(false)
  const [thr, setThr] = useState(DEFAULT_THRESHOLD)
  const [dismissAt, setDismissAt] = useState<number | null>(null)
  const [calmAt, setCalmAt] = useState<number | null>(null)
  const [focus, setFocus] = useState<null | { kind: FocusKind }>(null)
  const [breath, setBreath] = useState<BreathKind>('carre')
  const [closing, setClosing] = useState<null | 'form' | 'done'>(null)
  const [closed, setClosed] = useState<null | { score: number; moved: number; at: string }>(null)
  const [toast, setToast] = useState<ToastState | null>(null)
  const [draft, setDraft] = useState('')
  const [tab, setTab] = useState<'jour' | 'avenir' | 'faites'>('jour')
  const [fresh, setFresh] = useState<string | null>(null)
  const qaRef = useRef<HTMLInputElement>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const connectTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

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
    if (connectTimer.current) clearTimeout(connectTimer.current)
  }, [])

  const showToast = useCallback((where: ToastWhere, text: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast({ where, text })
    toastTimer.current = setTimeout(() => setToast(null), 3200)
  }, [])

  const overlayOpen = !!focus || !!closing
  // Sans type précisé (bouton « Mode focus », touche F), le moment décide :
  // méditation du rituel avant la session, respiration 60 s pendant, méditation libre sinon.
  const openFocus = useCallback((kind?: FocusKind) => {
    if (!now) return
    const p = zonedParts(now, HOME_TZ)
    const day = { y: p.y, m: p.m, d: p.d }
    const mt = usMarketTimes(day)
    const k = kind ?? pickFocusKind({ trading: isTradingDay(day), nowMin: p.h * 60 + p.mi + p.s / 60, open: mt.open, sessionEnd: mt.sessionEnd, medDone: rit.med })
    setCalmAt(p.h * 3600 + p.mi * 60 + p.s)
    if (k === 'quick') setBreath('coherence')
    setFocus({ kind: k })
  }, [now, rit.med])

  // Raccourcis : N = ajout rapide, F = mode focus. Jamais pendant une saisie.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || isTyping(e.target) || overlayOpen) return
      const k = e.key.toLowerCase()
      if (k === 'n') {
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

  if (!now) return <div className={s.page} style={{ minHeight: '60vh' }} aria-busy="true" />

  // ─── Heure et marché ──────────────────────────────────────────────
  const p = zonedParts(now, HOME_TZ)
  const today = { y: p.y, m: p.m, d: p.d }
  const nowSec = p.h * 3600 + p.mi * 60 + p.s
  const nowMin = nowSec / 60
  const trading = isTradingDay(today)
  // Férié NYSE un jour de semaine : pas de session ni de journal, le sport reste.
  const holiday = isWeekday(today) ? usHoliday(today) : null
  const sportDay = trading || !!holiday
  const mt = usMarketTimes(today)
  const OPEN = mt.open
  const SEND = mt.sessionEnd
  const MCLOSE = mt.close
  const early = trading && mt.earlyClose
  const nextDay = nextTradingDay(today)
  const nextMt = usMarketTimes(nextDay)
  const nextIsTomorrow = dayKey(addDays(today, 1)) === dayKey(nextDay)
  const nextOpenLabel = nextIsTomorrow ? 'demain' : DAYS_FR[weekdayOf(nextDay)]
  const nextOpenAt = `${nextOpenLabel} à ${hm(nextMt.open)}`
  const nextOpenSec = (zonedToInstant(nextDay, 9 * 60 + 30, MARKET_TZ).getTime() - now.getTime()) / 1000
  const ritual = placeRitual(trading ? [OPEN] : [], dur, DEMO_SPORT.start)
  const sessionRitual = ritual.sessions[0]
  const inSession = trading && nowMin >= OPEN && nowMin < SEND
  const sessionDone = trading && nowMin >= SEND
  const dateTxt = dateLabel(p.weekday, p.d, p.m)

  // ─── Corps ────────────────────────────────────────────────────────
  const recovery = DEMO_RECOVERY
  const zone = recoveryZone(recovery)
  const zm = DEMO_ZONE_METRICS[zone]
  const rest = zm.rest
  const hrAt = (t: number) => demoHeartRate(t, { rest, open: OPEN, sessionEnd: SEND, calmAt })
  const hr = hrAt(nowSec)
  const alertSamples: HeartSample[] = []
  for (let k = 180; k >= 0; k -= 10) alertSamples.push({ t: nowSec - k, bpm: hrAt(nowSec - k) })
  const alert = heartAlert({ samples: alertSamples, now: nowSec, rest, delta: thr, inSession, connected: hrOn, dismissedAt: dismissAt })
  const hrSeries = Array.from({ length: 90 }, (_, i) => hrAt(nowSec - (89 - i) * 2))
  const stressAt = hm(OPEN + DEMO_STRESS.from + 5)

  // ─── Tâches et blocs ──────────────────────────────────────────────
  const todayTasks = tasks.filter(t => !t.day)
  const tById = new Map(tasks.map(t => [t.id, t]))
  const BL: DayBlock[] = []
  if (sportDay) {
    BL.push({ id: 'sport', cat: 'corps', icon: 'padel', title: DEMO_SPORT.title, note: `effort ${DEMO_SPORT.effort} · avant la 1re session`, s: ritual.sport.s, e: ritual.sport.e, ritual: 'sport', whoop: true })
  }
  if (trading && sessionRitual) {
    BL.push({ id: 'med', cat: 'corps', icon: 'med', title: 'Méditation', note: 'respiration carrée', s: sessionRitual.med.s, e: sessionRitual.med.e, ritual: 'med' })
    BL.push({ id: 'routine', cat: 'trading', icon: 'routine', title: 'Routine pré-marché', note: 'check-in, biais, niveaux, plan', s: sessionRitual.routine.s, e: sessionRitual.routine.e, ritual: 'routine' })
    BL.push({ id: 'session', cat: 'trading', icon: 'session', title: 'Session US · NQ / YM', note: hrOn && inSession ? `live Discord · FC ${hr} bpm` : 'live Discord', s: OPEN, e: SEND, session: true })
    BL.push({ id: 'journal', cat: 'trading', icon: 'journal', title: 'Journal : noter la session', note: 'dashboard trading', s: SEND + 10, e: SEND + 25, ritual: 'journal' })
  }
  for (const ev of DEMO_EVENTS) BL.push({ ...ev })
  for (const t of todayTasks) {
    if (t.at != null) BL.push({ id: `k${t.id}`, cat: t.cat, icon: t.icon ?? '', title: t.short ?? t.title, note: t.top ? 'Top 3' : 'tâche', s: t.at, e: t.at + (t.d ?? 30), taskId: t.id, top: !!t.top })
  }
  BL.sort((a, b) => a.s - b.s)
  const journalDone = rit.journal || noted
  // Démo WHOOP : la séance de sport est détectée 2 min après sa fin et coche l'étape
  // toute seule (sauf si tu l'as décochée à la main).
  const whoopSportAt = sportDay && nowMin >= ritual.sport.e + 2 ? hm(ritual.sport.e + 2) : null
  const sportAuto = !!whoopSportAt && !sportUndo
  const ritDone = { ...rit, sport: rit.sport || sportAuto, journal: journalDone }
  const ritDoneAt: Partial<Record<RitualKey, string>> = sportAuto && !rit.sport
    ? { ...ritAt, sport: `${whoopSportAt} · détecté par WHOOP` } : ritAt
  // Une seule règle pour l'état des étapes du rituel (en cours, « Pas fait »…),
  // lue par la frise, la carte Rituel et la carte Maintenant.
  const ritState = stateByKey(dayRitualSteps({
    ritual, dur, trading, sportDay, open: OPEN, sessionEnd: SEND, done: ritDone, skip, now: nowMin,
  }))
  const isDone = (b: DayBlock) =>
    b.ritual ? !!ritDone[b.ritual]
      : b.taskId ? !!tById.get(b.taskId)?.done
        : b.slot !== undefined ? slot > b.slot
          : b.closing ? !!closed
            : b.e <= nowMin

  const setRit = (k: RitualKey, v: boolean) => {
    if (k === 'sport') setSportUndo(!v)
    if (k === 'journal') setNoted(v)
    setRitAt(x => ({ ...x, [k]: v ? hm(nowMin) : undefined }))
    setRitState(r => ({ ...r, [k]: v }))
  }
  const markTask = (id: string, v: boolean) => setTasks(ts => ts.map(x => (x.id === id ? { ...x, done: v } : x)))
  const noteSession = () => {
    setRit('journal', true)
    showToast('hero', `Session notée : +${DEMO_SESSION_RESULT.pnl.toLocaleString('fr-FR')} $. Ton journal est coché.`)
  }
  const openRoutine = () => onNavigate('trading-perso')
  const openTrading = () => onNavigate('trading-perso')

  // ─── Score ────────────────────────────────────────────────────────
  const ritCount = RITUAL_KEYS.filter(k => ritDone[k]).length
  // Un jour férié, seul le sport compte dans le rituel.
  const ritTotal = trading ? 4 : holiday ? 1 : 4
  const zN = INBOX_KEYS.filter(k => zeroed[k]).length
  const live = dayScore({ ritualsDone: ritCount, ritualsTotal: ritTotal, tasks: todayTasks, diffusion: [diff.ig, diff.x, diff.dc], slotsDone: slot, channelsZeroed: zN })
  const score = closed ? closed.score : live.score
  const tier = scoreTier(score)
  const weekIdx = (p.weekday + 6) % 7 // lundi = 0
  const pastScores = DEMO_WEEK_SCORES.slice(0, weekIdx)
  const streak = streakAtLeast([score, ...[...pastScores].reverse()])

  // ─── Carte Maintenant ─────────────────────────────────────────────
  const openN = todayTasks.filter(t => !t.done).length
  let hb: DayBlock | undefined
  if (sessionDone && !journalDone) hb = BL.find(b => b.id === 'journal')
  // Étape du rituel : seulement si c'est l'étape en cours (ritualStepStates).
  if (!hb) hb = nextOpenBlock(BL, nowMin, isDone, b => !!b.passive || (!!b.ritual && ritState[b.ritual] !== 'current'))
  if (!hb && nowMin >= 1140 && !closed) hb = BL.find(b => b.closing)

  let hero: HeroModel
  const kickNow = `MAINTENANT · ${hm(nowMin)}:${String(p.s).padStart(2, '0')}`
  if (!hb) {
    hero = {
      kick: kickNow, alert: false, title: 'Journée bouclée',
      desc: `Repos. ${nextIsTomorrow ? 'Demain' : capitalizeFirst(nextOpenLabel)} : padel à ${hm(DEMO_SPORT.start)}, ouverture US à ${hm(nextMt.open)}.`,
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
    if (b.ritual === 'sport') h = { title: 'Padel avant la session', desc: `${dur.sport} min de sport pour arriver réveillé et lucide à l’ouverture.`, primary: { label: 'C’est fait', icon: 'check', run: () => setRit('sport', true) } }
    else if (b.ritual === 'med') h = {
      title: 'Méditation avant la session',
      desc: `${dur.med} min de respiration carrée. Tu arrives à l’ouverture la tête claire, sans courir après le marché.`,
      primary: { label: 'Commencer maintenant', icon: 'play', run: () => openFocus('ritual') },
      secondary: { label: 'Passer cette fois', run: () => { setSkip(x => ({ ...x, med: true })); showToast('hero', 'Méditation passée : elle ne compte pas dans ton score.') } },
    }
    else if (b.ritual === 'routine') h = { title: 'Routine pré-marché', desc: `Check-in, biais, niveaux clés et plan du jour : ${dur.routine} min sur ton dashboard trading.`, primary: { label: 'Ouvrir ma routine', icon: 'ext', run: openRoutine } }
    else if (b.session) h = { title: 'Session US · NQ / YM', desc: 'Live Discord avec la communauté. Tes setups validés, ta perte max respectée, rien d’autre.', primary: { label: 'Rejoindre le live', icon: 'ext', run: () => showToast('hero', 'Ouverture de Discord…') } }
    else if (b.ritual === 'journal') h = {
      title: 'Note ta session',
      desc: `Session terminée depuis ${Math.max(1, Math.round(nowMin - SEND))} min. Ton WHOOP a vu un pic à 98 bpm à ${stressAt} : note ce qui s’est passé pendant que c’est frais.`,
      primary: { label: 'Noter ma session', icon: 'journal', run: noteSession },
      secondary: { label: 'Ouvrir le dashboard trading', run: openTrading },
    }
    else if (b.closing) h = {
      title: 'Clôture ta journée',
      desc: `${score} points aujourd’hui. ${openN ? `${openN} ${openN > 1 ? 'tâches encore ouvertes : reporte-les à demain en un clic.' : 'tâche encore ouverte : reporte-la à demain en un clic.'}` : 'Tout est bouclé.'}`,
      primary: { label: 'Clôturer la journée', icon: 'moon', run: () => setClosing(closed ? 'done' : 'form') },
    }
    else if (b.slot !== undefined) h = { title: 'Créneau messages', desc: 'WhatsApp, SMS et DM : vide tout, puis coupe les notifications jusqu’au prochain créneau.', primary: { label: 'Commencer le créneau', icon: 'inbox', run: () => showToast('hero', 'Coche chaque canal quand il est à zéro.') } }
    else if (b.meet) h = { title: b.title, desc: `Rendez-vous Google Agenda, de ${hm(b.s)} à ${hm(b.e)}.`, primary: { label: 'Rejoindre la visio', icon: 'video', run: () => showToast('hero', 'Ouverture de Google Meet…') } }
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
    { city: 'GUADELOUPE', time: `${pad(p.h)}:${pad(p.mi)}:${pad(p.s)}`, main: true },
    { city: 'PARIS', time: `${pad(paris.h)}:${pad(paris.mi)}`, main: false },
    { city: 'NEW YORK', time: `${pad(ny.h)}:${pad(ny.mi)}`, main: false },
  ]
  // Prénom pas encore chargé : « Bonjour. » plutôt que « Bonjour . ».
  const greet = firstName
    ? (p.h < 12 ? `Bonjour ${firstName}.` : p.h < 18 ? `Bon après-midi, ${firstName}.` : `Bonsoir ${firstName}.`)
    : (p.h < 12 ? 'Bonjour.' : p.h < 18 ? 'Bon après-midi.' : 'Bonsoir.')
  const googleN = BL.filter(b => b.meet).length
  const summary = `${googleN} rendez-vous · ${todayTasks.length} tâches dont ${todayTasks.filter(t => t.top).length} prioritaires · ${trading ? `ouverture US à ${hm(OPEN)}${early ? `, clôture anticipée à ${hm(MCLOSE)}` : ''}` : holiday ? `marché US fermé (${holiday}), ouverture ${nextOpenAt}` : `marché fermé, ouverture ${nextOpenAt}`}`
  const pulseOn = p.s % 2 === 1

  // ─── Ajout rapide ─────────────────────────────────────────────────
  const parsed = draft.trim() ? parseQuickAdd(draft, p.weekday) : null
  const addTask = () => {
    if (!parsed || !parsed.title) return
    const id = `n${Date.now()}`
    setTasks(ts => [...ts, { id, title: parsed.title, cat: parsed.cat, day: parsed.day, dayLabel: parsed.dayLabel, at: parsed.at ?? undefined, d: 30, prio: parsed.prio, top: parsed.top, done: false }])
    setDraft('')
    setFresh(id)
    setTimeout(() => setFresh(f => (f === id ? null : f)), 60)
    setTab(parsed.day ? 'avenir' : tab === 'faites' ? 'jour' : tab)
    showToast('tasks', parsed.day
      ? `Ajoutée à ${parsed.day === 1 ? 'demain' : parsed.dayLabel.toLowerCase()}${parsed.at !== null ? ` à ${hm(parsed.at)}` : ''}.`
      : parsed.at !== null ? `Ajoutée et placée à ${hm(parsed.at)} dans ta journée.` : 'Ajoutée à ta liste du jour.')
  }
  const planTask = (t: Task) => {
    const at = firstFreeSlot(BL, Math.max(nowMin, 7 * 60))
    if (at === null) { showToast('tasks', 'Plus de créneau libre aujourd’hui : écris « demain » pour la reporter.'); return }
    setTasks(ts => ts.map(x => (x.id === t.id ? { ...x, at, d: 30 } : x)))
    showToast('tasks', `Planifiée à ${hm(at)}, elle apparaît dans ta journée.`)
  }
  const planHere = (start: number) => {
    setDraft(`${hm(start).replace(':', 'h')} `)
    setTab('jour')
    showToast('tasks', `Écris ta tâche : elle sera placée à ${hm(start)}.`)
    qaRef.current?.focus()
  }

  // ─── WHOOP ────────────────────────────────────────────────────────
  const connect = () => {
    if (hrBusy) return
    setHrBusy(true)
    connectTimer.current = setTimeout(() => { setHrBusy(false); setHrOn(true) }, DEMO_CONNECT_MS)
  }

  // ─── Clôture ──────────────────────────────────────────────────────
  const closeDay = (rep: Record<string, 'demain' | 'abandon'>) => {
    const opens = todayTasks.filter(t => !t.done)
    const moved = opens.filter(t => (rep[t.id] ?? 'demain') === 'demain').length
    setTasks(ts => ts
      .filter(t => t.day || t.done || (rep[t.id] ?? 'demain') === 'demain')
      .map(t => (!t.day && !t.done ? { ...t, day: 1, dayLabel: '', at: undefined } : t)))
    setClosed({ score, moved, at: hm(nowMin) })
    setClosing('done')
  }
  // Ligne « Ensuite » du mode focus : le prochain bloc à venir, jamais une heure passée.
  const focusNext = nextUpcomingBlock(BL, nowMin, isDone, b =>
    !!b.passive || !!(b.ritual && skip[b.ritual]) || (focus?.kind === 'ritual' && b.ritual === 'med'))
  const tomorrowRitual = placeRitual([nextMt.open], dur, DEMO_SPORT.start).sessions[0]

  return (
    <>
      <div className={s.page} aria-hidden={overlayOpen || undefined}>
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
              <button type="button" className={s.btnGhost} onClick={() => setClosing(closed ? 'done' : 'form')}>
                <Icon name="moon" stroke="var(--pv-gold)" />Clôturer
              </button>
              <button type="button" className={s.btnGold} onClick={() => openFocus()} aria-keyshortcuts="F">
                <Icon name="target" stroke="var(--pv-ink)" width={2} />Mode focus<kbd className={s.kbd}>F</kbd>
              </button>
            </div>
          </header>
        </Reveal>

        <div className={s.row}>
          <NowCard hero={hero} dial={dial} mounted={mounted} compact={compact} pulseOn={pulseOn} toast={toast?.where === 'hero' ? toast.text : null} />
          <ScoreCard
            score={score} tier={tier} pillars={live.pillars} mounted={mounted}
            counts={{ rituals: ritCount, ritualsTotal: ritTotal, tasksDone: todayTasks.filter(t => t.done).length, tasksTotal: todayTasks.length, published: (['ig', 'x', 'dc'] as const).filter(k => diff[k] === 'pub').length, slots: Math.min(slot, 2) }}
            weekIdx={weekIdx} pastScores={pastScores} streak={streak} today={today}
          />
        </div>

        <BodyCard
          restDay={!trading} recovery={recovery} zone={zone} metrics={zm} mounted={mounted}
          hr={hr} hrSeries={hrSeries} hrOn={hrOn} hrBusy={hrBusy} alertRaw={alert.raw} threshold={alert.threshold} delta={thr}
          pulseOn={pulseOn} rest={rest}
          idleText={!trading
            ? `Pas de session aujourd’hui. Avant la prochaine ouverture (${nextOpenAt}), connecte ton bracelet : pendant la session, ta fréquence cardiaque s’affiche ici en direct.`
            : nowMin < OPEN
            ? `Connecte ton bracelet avant ${hm(OPEN)} : pendant la session, ta fréquence cardiaque s’affiche ici en direct, et tu es prévenu si elle s’emballe.`
            : nowMin < SEND ? 'Connecte ton bracelet pour suivre ta fréquence cardiaque pendant la session.'
              : `Session terminée. Ce matin : moyenne 81 bpm, pic à 98 à ${stressAt}.`}
          onConnect={connect} onDisconnect={() => setHrOn(false)} onCycleThreshold={() => setThr(nextThreshold(thr))}
        />

        <div className={s.rowTop}>
          <DayCard
            blocks={BL} nowMin={nowMin} nowSec={nowSec} dateTxt={dateTxt} compact={compact} trading={trading}
            market={{ open: OPEN, close: MCLOSE, early, holiday }} isDone={isDone} ritualStates={ritState} pulseOn={pulseOn}
            toast={toast?.where === 'tl' ? toast.text : null}
            onToggle={b => {
              const done = isDone(b)
              if (b.ritual) setRit(b.ritual, !done)
              else if (b.taskId) markTask(b.taskId, !done)
            }}
            onAction={b => showToast('tl', b.meet ? 'Ouverture de Google Meet…' : b.session ? 'Ouverture du live Discord…' : 'Ton créneau messages est dans la carte Messages, plus bas.')}
            onPlanHere={planHere}
          />
          <div className={s.col} style={{ flex: '1 1 380px' }}>
            <RitualCard
              states={ritState}
              trading={trading} sportDay={sportDay} ritTotal={ritTotal} ritual={ritual} open={OPEN} sessionEnd={SEND} dur={dur} setDur={setDur}
              done={ritDone} doneAt={ritDoneAt} nowMin={nowMin} nowSec={nowSec} pulseOn={pulseOn}
              nextOpenText={holiday
                ? `Marché US fermé pour ${holiday} : pas de session ni de journal aujourd’hui. Prochaine ouverture ${nextOpenAt}.`
                : `Pas de session aujourd’hui : prochaine ouverture ${nextOpenAt}.`}
              onToggle={(k, v) => setRit(k, v)}
              actions={{
                sport: () => setRit('sport', true),
                med: () => openFocus('ritual'),
                routine: openRoutine,
                session: () => showToast('hero', 'Ouverture du live Discord…'),
                journal: noteSession,
              }}
            />
            <TasksCard
              tasks={tasks} tab={tab} setTab={setTab} draft={draft} setDraft={setDraft} parsed={parsed} onAdd={addTask}
              inputRef={qaRef} fresh={fresh} onToggle={(t) => markTask(t.id, !t.done)} onPlan={planTask}
              toast={toast?.where === 'tasks' ? toast.text : null}
            />
          </div>
        </div>

        <div className={s.row}>
          <DiffusionCard
            weekIdx={weekIdx}
            diff={diff} pubAt={pubAt} sessionDone={sessionDone}
            onCycle={(k, next) => {
              setDiff(d => ({ ...d, [k]: next }))
              if (next === 'pub') setPubAt(x => ({ ...x, [k]: hm(nowMin) }))
            }}
            onDrafts={() => {
              setDiff(d => ({ ...d, dc: d.dc === 'pub' ? 'pub' : 'ready', x: d.x === 'pub' ? 'pub' : 'ready' }))
              showToast('diff', 'Brouillons prêts : récap Discord et thread X, à valider.')
            }}
            onLink={l => showToast('diff', `Ouverture : ${l.toLowerCase()}…`)}
            toast={toast?.where === 'diff' ? toast.text : null}
          />
          <MessagesCard
            slot={slot} zeroed={zeroed} nowMin={nowMin} nowSec={nowSec}
            onToggle={k => {
              if (slot >= 2) return
              const nz = { ...zeroed, [k]: !zeroed[k] }
              if (INBOX_KEYS.filter(x => nz[x]).length === INBOX_KEYS.length) {
                setSlot(slot + 1)
                setZeroed({})
                showToast('msg', `Créneau terminé. Notifications coupées jusqu’au prochain.`)
              } else setZeroed(nz)
            }}
            onPipeline={() => onNavigate('pipeline')}
            toast={toast?.where === 'msg' ? toast.text : null}
          />
          <TradingCard
            mounted={mounted} zone={zone} routineDone={ritDone.routine} noted={journalDone} trading={trading}
            nowMin={nowMin} nowSec={nowSec} open={OPEN} sessionEnd={SEND} inSession={inSession}
            hrOn={hrOn} hr={hr} alertRaw={alert.raw} stressAt={stressAt} weekIdx={weekIdx}
            nextOpenText={holiday ? `Fermé (${holiday}) · ouverture ${nextOpenAt}` : `Marché fermé · ouverture ${nextOpenAt}`}
            onNote={noteSession} onOpenTrading={openTrading}
          />
        </div>
      </div>

      {focus && (
        <FocusOverlay
          kind={focus.kind} totalSec={focus.kind === 'quick' ? 60 : dur.med * 60} breath={breath} setBreath={setBreath}
          hrOn={hrOn} hr={hr} hrStart={calmAt != null ? hrAt(calmAt) : hr}
          hrSeries={Array.from({ length: 30 }, (_, i) => hrAt(nowSec - (29 - i) * 2))}
          nextText={focusNext ? `Ensuite : ${lowerFirst(focusNext.title)} à ${hm(focusNext.s)}${trading && nowMin < OPEN && !focusNext.session ? ` · ouverture US à ${hm(OPEN)}` : ''}` : null}
          onClose={() => setFocus(null)}
          onFinish={() => {
            setFocus(null)
            if (focus.kind === 'quick') {
              showToast('hero', 'Bien joué. Ta fréquence cardiaque redescend : reprends ta session à froid.')
            } else if (focus.kind === 'free') {
              showToast('hero', 'Méditation libre terminée.')
            } else {
              setRit('med', true)
              setSkip(x => ({ ...x, med: false }))
              showToast('hero', 'Méditation faite. Prochaine étape : ta routine pré-marché.')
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
          tomorrowText={`Padel ${hm(DEMO_SPORT.start)} · méditation ${hm(tomorrowRitual.med.s)} · ouverture US ${hm(nextMt.open)} · 2 rendez-vous`}
          tomorrowLabel={nextIsTomorrow ? 'Demain' : capitalizeFirst(nextOpenLabel)}
          closed={closed}
          onCloseDay={closeDay}
          onClose={() => setClosing(null)}
        />
      )}
    </>
  )
}

function lowerFirst(x: string) {
  // « Session US » garde ses capitales après la 1re lettre.
  return x.charAt(0).toLowerCase() + x.slice(1)
}

function capitalizeFirst(x: string) {
  return x.charAt(0).toUpperCase() + x.slice(1)
}
