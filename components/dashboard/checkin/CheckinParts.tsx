'use client'

import type { CSSProperties } from 'react'
import { VERDICTS, type VerdictKey } from '@/lib/checkin/verdict'
import { useDailyCheckin } from './context'
import s from './checkin.module.css'

/** « jeudi 3 décembre » pour un jour YYYY-MM-DD (date locale, comme la routine). */
export function checkinDateLabel(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(y, m - 1, d))
}

export function CheckIcon({ size, stroke }: { size: number; stroke: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="var(--color-accent)" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: '0 0 auto' }}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}

/** Icône du verdict (maquette) : coche verte, triangle ambre, pause rouge. */
export function VerdictIcon({ verdict, size }: { verdict: VerdictKey; size: number }) {
  if (verdict === 'feu_vert') {
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="var(--ci-tone-text)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
  }
  if (verdict === 'prudence') {
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="var(--ci-tone-text)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3.5l9.5 16.5h-19z" /><path d="M12 10v4.5M12 17.5h0.01" /></svg>
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="var(--ci-tone-text)" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M9 6v12M15 6v12" /></svg>
}

/**
 * Résultat du check-in en tête de la page Routine pré-marché.
 * `prefilled` : coches de la routine pré-remplies depuis le check-in.
 */
export function CheckinRoutineCard({ prefilled }: { prefilled: readonly string[] }) {
  const ctx = useDailyCheckin()
  if (!ctx || !ctx.day) return null
  const { row, openDialog } = ctx

  if (row?.status === 'fait' && row.verdict) {
    const v = VERDICTS[row.verdict]
    return (
      <section aria-label="Check-in du jour" className={`${s.routineCard} ${s[`tone_${row.verdict}`]}`}>
        <div className={s.routineMain}>
          <span aria-hidden="true" className={s.routineIcon}><VerdictIcon verdict={row.verdict} size={20} /></span>
          <div style={{ minWidth: 0 }}>
            <p className={s.routineTitle}>Check-in du jour&nbsp;: {v.label}</p>
            <p className={s.routineMeta}>{v.rules.join(' · ')}</p>
          </div>
        </div>
        <div className={s.routineFacts}>
          <div className={s.routineFact}>
            <span className={s.tileLabel}>FORME</span>
            <span className={s.routineFactValue}>{row.score}/100</span>
          </div>
          <div className={s.routineFact}>
            <span className={s.tileLabel}>RISQUE</span>
            <span className={s.routineFactValueTone}>{v.risk}</span>
          </div>
        </div>
        <button type="button" onClick={openDialog} className={s.pillBtnGhost}>Revoir</button>
        {prefilled.length > 0 && (
          <p className={s.routinePrefill}>Pré-rempli depuis ton check-in&nbsp;: {prefilled.join(', ')}. Tu peux décocher.</p>
        )}
      </section>
    )
  }

  return (
    <section aria-label="Check-in du jour" className={s.routineCard}>
      <div className={s.routineMain}>
        <div style={{ minWidth: 0 }}>
          <p className={s.routineTitle}>{row?.status === 'passe' ? "Check-in passé pour aujourd'hui" : 'Check-in du jour pas encore fait'}</p>
          <p className={s.routineMeta}>5 questions, 20 secondes&nbsp;: tes réponses pré-remplissent l&apos;état mental de ta routine.</p>
        </div>
      </div>
      <button type="button" onClick={openDialog} className={s.pillBtnGold}>Le faire maintenant</button>
    </section>
  )
}

/**
 * Pastille de l'en-tête du dashboard :
 *   - passé  : « Check-in passé pour aujourd'hui. · Le faire maintenant »
 *   - fait   : « ● Check-in du jour : prudence · risque ÷ 2 · Revoir »
 *   - à faire (écran de bienvenue affiché, fenêtre fermée) : « Check-in du jour · Le faire maintenant »
 */
export function CheckinPill({ style }: { style?: CSSProperties }) {
  const ctx = useDailyCheckin()
  if (!ctx) return null
  const { day, row, loadError, reload, openDialog } = ctx

  if (loadError) {
    return (
      <div className={s.pill} style={style} role="status">
        <span className={s.pillMuted}>Check-in du jour indisponible.</span>
        <button type="button" onClick={reload} className={s.pillBtnGhost}>Réessayer</button>
      </div>
    )
  }
  if (!day) return null

  if (row?.status === 'fait' && row.verdict) {
    const v = VERDICTS[row.verdict]
    return (
      <div className={`${s.pill} ${s[`tone_${row.verdict}`]}`} style={style}>
        <span className={s.pillText}>
          <span aria-hidden="true" className={s.pillDot} />
          Check-in du jour&nbsp;: {v.label} · risque {v.riskShort}
        </span>
        <button type="button" onClick={openDialog} className={s.pillBtnGhost} aria-label="Revoir mon check-in du jour">Revoir</button>
      </div>
    )
  }

  return (
    <div className={s.pill} style={style}>
      <span className={s.pillMuted}>{row?.status === 'passe' ? "Check-in passé pour aujourd'hui." : 'Check-in du jour à faire.'}</span>
      <button type="button" onClick={openDialog} className={s.pillBtnGold}>Le faire maintenant</button>
    </div>
  )
}
