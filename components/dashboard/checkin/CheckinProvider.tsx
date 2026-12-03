'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createClient } from '@/lib/supabase/client'
import { localDayISO } from '@/lib/routine/day'
import { shouldAutoOpen } from '@/lib/checkin/schedule'
import { CHECKIN_COLUMNS, answersToRow, type Answers, type DailyCheckinRow } from '@/lib/checkin/verdict'
import CheckinDialog from './CheckinDialog'
import { DailyCheckinContext, type DailyCheckinContextValue } from './context'

/**
 * Check-in du jour : état partagé du dashboard trader (SPA /dashboard).
 *
 * - Lit la ligne du jour dans daily_checkins (même « jour » que la routine
 *   pré-marché : date locale du navigateur, lib/routine/day.ts).
 * - Ouvre la fenêtre automatiquement à la première visite du jour
 *   (règle pure : lib/checkin/schedule.ts → shouldAutoOpen).
 * - « Passer » / Échap enregistre « passé » ; « Voir mon conseil »
 *   enregistre « fait » avec les 5 réponses, le score et le verdict.
 * - Chaque écriture vérifie son erreur : message affiché dans la fenêtre.
 *
 * Consommé par la pastille de l'en-tête (CheckinPill) et la page Routine.
 */

type DialogView = 'questions' | 'resultat'

const SAVE_ERROR = 'Ton check-in n’a pas pu être enregistré. Vérifie ta connexion et réessaie.'
const SKIP_ERROR = 'Ton choix n’a pas pu être enregistré : la fenêtre pourra revenir au prochain chargement. Appuie de nouveau sur « Passer » pour fermer.'

export default function CheckinProvider({ children, onOpenBacktest }: { children: ReactNode; onOpenBacktest: () => void }) {
  const supabase = useMemo(() => createClient(), [])
  const [userId, setUserId] = useState<string | null>(null)
  const [role, setRole] = useState<string | null>(null)
  const [onboarded, setOnboarded] = useState<boolean | null>(null)
  const [day, setDay] = useState<string | null>(null)
  const [row, setRow] = useState<DailyCheckinRow | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [dialog, setDialog] = useState<{ view: DialogView; key: number } | null>(null)
  const [skipError, setSkipError] = useState<string | null>(null)
  const autoOpenedFor = useRef<string | null>(null)
  const loadSeq = useRef(0)

  // ─── Lecture : profil (rôle, bienvenue) + ligne du jour ─────────
  const load = useCallback(async () => {
    const seq = ++loadSeq.current
    const today = localDayISO()
    const { data: { user } } = await supabase.auth.getUser()
    if (seq !== loadSeq.current) return
    if (!user) return
    const [profileRes, checkinRes] = await Promise.all([
      supabase.from('profiles').select('role, onboarded').eq('id', user.id).maybeSingle(),
      supabase.from('daily_checkins').select(CHECKIN_COLUMNS).eq('user_id', user.id).eq('checkin_date', today).maybeSingle(),
    ])
    if (seq !== loadSeq.current) return
    if (profileRes.error || checkinRes.error) {
      console.warn('[checkin] lecture impossible', profileRes.error?.code ?? checkinRes.error?.code)
      setLoadError(true)
      return
    }
    setLoadError(false)
    setUserId(user.id)
    setRole((profileRes.data?.role as string | undefined) ?? null)
    setOnboarded(typeof profileRes.data?.onboarded === 'boolean' ? profileRes.data.onboarded : null)
    setRow((checkinRes.data as DailyCheckinRow | null) ?? null)
    setDay(today)
  }, [supabase])

  useEffect(() => {
    // Lecture d'un système externe (Supabase) au montage.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [load])

  // Onglet resté ouvert après minuit : nouveau jour au retour sur l'onglet.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && day !== null && localDayISO() !== day) void load()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [day, load])

  // ─── Ouverture automatique, une fois par jour ───────────────────
  useEffect(() => {
    if (day === null) return
    if (!shouldAutoOpen({ today: localDayISO(), loadedFor: day, row, role, onboarded, autoOpenedFor: autoOpenedFor.current })) return
    autoOpenedFor.current = day
    // Décision prise sur des données externes tout juste chargées.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDialog({ view: 'questions', key: Date.now() })
  }, [day, row, role, onboarded])

  const openDialog = useCallback(() => {
    setSkipError(null)
    setDialog({ view: row?.status === 'fait' ? 'resultat' : 'questions', key: Date.now() })
  }, [row])

  const close = useCallback(() => {
    setSkipError(null)
    setDialog(null)
  }, [])

  // ─── « Passer » (ou Échap sur les questions) ─────────────────────
  const skip = useCallback(async () => {
    // Déjà une ligne pour ce jour (passé ou fait) : on ferme sans rien changer.
    // Après un échec déjà affiché, le trader peut fermer quand même.
    if (row || skipError || !userId || !day) { close(); return }
    const { data, error } = await supabase
      .from('daily_checkins')
      .insert({ user_id: userId, checkin_date: day, status: 'passe' })
      .select(CHECKIN_COLUMNS)
      .single()
    if (error?.code === '23505') {
      // Un autre onglet a déjà enregistré ce jour : on relit sa ligne.
      close()
      void load()
      return
    }
    if (error || !data) {
      console.warn('[checkin] « passé » non enregistré', error?.code)
      setSkipError(SKIP_ERROR)
      return
    }
    setRow(data as DailyCheckinRow)
    close()
  }, [row, skipError, userId, day, supabase, close, load])

  // ─── « Voir mon conseil » : enregistre le check-in fait ──────────
  const saveDone = useCallback(async (answers: Answers): Promise<string | null> => {
    if (!userId || !day) return SAVE_ERROR
    const { data, error } = await supabase
      .from('daily_checkins')
      .upsert({ user_id: userId, checkin_date: day, ...answersToRow(answers) }, { onConflict: 'user_id,checkin_date' })
      .select(CHECKIN_COLUMNS)
      .single()
    if (error || !data) {
      console.warn('[checkin] check-in non enregistré', error?.code)
      return SAVE_ERROR
    }
    setRow(data as DailyCheckinRow)
    return null
  }, [userId, day, supabase])

  const value = useMemo<DailyCheckinContextValue>(() => ({
    day, row, loadError, reload: () => { void load() }, openDialog,
  }), [day, row, loadError, load, openDialog])

  return (
    <DailyCheckinContext.Provider value={value}>
      {children}
      {dialog && day && (
        <CheckinDialog
          key={dialog.key}
          day={day}
          row={row}
          initialView={dialog.view}
          skipError={skipError}
          onSkip={skip}
          onClose={close}
          onSave={saveDone}
          onOpenBacktest={() => { close(); onOpenBacktest() }}
        />
      )}
    </DailyCheckinContext.Provider>
  )
}
