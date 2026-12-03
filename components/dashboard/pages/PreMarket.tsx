'use client'

import Card from '@/components/ui/Card'
import PageHeader from '@/components/ui/PageHeader'
import { useRoutineForToday, type PreMarketRoutineData } from '@/lib/hooks/useRoutineForToday'
import { useDailyCheckin } from '@/components/dashboard/checkin/context'
import { CheckinRoutineCard } from '@/components/dashboard/checkin/CheckinParts'
import {
  ROUTINE_CHECK_MINDSET, ROUTINE_CHECK_NO_STRESS, ROUTINE_CHECK_RESTED, routineChecksFromAnswers,
} from '@/lib/checkin/schedule'
import { rowToAnswers } from '@/lib/checkin/verdict'

/* ─── Constants ─── */

const BIAS_OPTIONS = [
  { id: 'haussier', label: 'Haussier', color: 'var(--color-profit)', icon: '📈' },
  { id: 'baissier', label: 'Baissier', color: 'var(--color-loss)', icon: '📉' },
  { id: 'neutre', label: 'Neutre', color: 'var(--color-warn)', icon: '↔️' },
  { id: 'none', label: 'Pas de biais', color: 'var(--color-neutral)', icon: '❓' },
]

interface SectionDef {
  id: string
  icon: string
  title: string
  checks: string[]
}

const SECTIONS: SectionDef[] = [
  {
    id: 'mental',
    icon: '🧠',
    title: 'État Mental',
    checks: ['Je suis reposé', 'Pas de stress externe', 'Mindset stable'],
  },
  {
    id: 'macro',
    icon: '📊',
    title: 'Analyse Macro',
    checks: ['Calendrier éco vérifié', 'Pas de news HIGH dans les 30 min', 'Bias weekly/daily identifié'],
  },
  {
    id: 'technique',
    icon: '📈',
    title: 'Analyse Technique',
    checks: ['Niveaux clés identifiés', 'Structure de marché analysée (BOS/CHoCH)', 'OB et FVG marqués'],
  },
  {
    id: 'risk',
    icon: '⚠️',
    title: 'Gestion du Risque',
    checks: ['Daily loss max défini', 'Sizing calculé', 'Plan A et plan B définis', 'Environnement de travail prêt'],
  },
]

const ALL_CHECKS = SECTIONS.flatMap(s => s.checks)
const TOTAL_CHECKABLE = ALL_CHECKS.length // 13 checklist items

/* ─── CSS keyframes injected once ─── */

const KEYFRAMES = `
@keyframes checkPop {
  0% { transform: scale(0.7); opacity: 0; }
  50% { transform: scale(1.15); }
  100% { transform: scale(1); opacity: 1; }
}
@keyframes badgePulse {
  0%, 100% { box-shadow: 0 0 20px rgba(var(--color-profit-rgb), 0.15); }
  50% { box-shadow: 0 0 35px rgba(var(--color-profit-rgb), 0.35); }
}
@keyframes progressGlow {
  0%, 100% { filter: brightness(1); }
  50% { filter: brightness(1.2); }
}
`

/* ─── Component ─── */

function CheckItem({ label, checked, onToggle }: { label: string; checked: boolean; onToggle: () => void }) {
  return (
    <div
      onClick={onToggle}
      style={{
        display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', borderRadius: 10,
        border: checked ? '1px solid rgba(var(--color-profit-rgb), 0.3)' : '1px solid rgba(255,255,255,0.06)',
        background: checked ? 'rgba(var(--color-profit-rgb), 0.07)' : 'rgba(255,255,255,0.02)',
        cursor: 'pointer', transition: 'all 0.25s ease', userSelect: 'none',
      }}
    >
      <div style={{
        width: 22, height: 22, borderRadius: 6,
        border: checked ? '2px solid var(--color-profit)' : '2px solid rgba(255,255,255,0.15)',
        background: checked ? 'var(--color-profit)' : 'transparent',
        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        transition: 'all 0.2s ease', animation: checked ? 'checkPop 0.3s ease' : 'none',
      }}>
        {checked && (
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M2.5 6L5 8.5L9.5 3.5" stroke="var(--color-surface-1)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </div>
      <span style={{ fontSize: 13, fontWeight: 500, color: checked ? 'var(--color-profit)' : '#c8d0dc', textDecoration: checked ? 'line-through' : 'none', transition: 'all 0.2s ease' }}>
        {label}
      </span>
    </div>
  )
}

function SectionCard({ section, done, total, children }: { section: SectionDef; done: number; total: number; children: React.ReactNode }) {
  const complete = done === total
  return (
    <Card style={{
      border: complete ? '1px solid rgba(var(--color-profit-rgb), 0.25)' : undefined,
      background: complete ? 'rgba(var(--color-profit-rgb), 0.03)' : undefined,
      transition: 'all 0.4s ease',
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, paddingBottom: 12,
        borderBottom: `1px solid ${complete ? 'rgba(var(--color-profit-rgb), 0.2)' : 'rgba(255,255,255,0.06)'}`,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 20 }}>{section.icon}</span>
          <h3 style={{ fontSize: 15, fontWeight: 700, color: '#e8edf5', margin: 0 }}>{section.title}</h3>
        </div>
        <span style={{
          fontSize: 12, fontWeight: 700, fontFamily: 'monospace', padding: '4px 10px', borderRadius: 8,
          background: complete ? 'rgba(var(--color-profit-rgb), 0.15)' : 'rgba(255,255,255,0.05)',
          color: complete ? 'var(--color-profit)' : '#8892a4', transition: 'all 0.3s ease',
        }}>
          {done}/{total} ✓
        </span>
      </div>
      {children}
    </Card>
  )
}

export default function PreMarket() {
  const { data: savedData, update: saveUpdate, reset, saveStatus, loading, pristine } = useRoutineForToday(ALL_CHECKS)

  /* ─── Check-in du jour → pré-remplissage ───
     Tant que la routine du jour n'existe pas en base et que le trader n'y a
     rien touché, les coches d'état mental qui correspondent clairement au
     check-in « fait » sont affichées cochées (lib/checkin/schedule.ts).
     Rien n'est enregistré à l'affichage : la routine n'est créée en base
     qu'à la première modification du trader (règle inchangée de l'axe
     Préparation de l'ATP Score), et elle garde alors ces coches. */
  const checkin = useDailyCheckin()
  const checkinRow = checkin?.row?.status === 'fait' ? checkin.row : null
  const prefillChecks: Record<string, boolean> | null = pristine && checkinRow
    ? (() => {
        const on = routineChecksFromAnswers(rowToAnswers(checkinRow))
        return Object.fromEntries([ROUTINE_CHECK_RESTED, ROUTINE_CHECK_NO_STRESS, ROUTINE_CHECK_MINDSET].map(l => [l, !!on[l]]))
      })()
    : null
  const prefilledLabels = prefillChecks ? Object.keys(prefillChecks).filter(l => prefillChecks[l]) : []
  const data: PreMarketRoutineData = prefillChecks
    ? { ...savedData, checks: { ...savedData.checks, ...prefillChecks } }
    : savedData
  const update = (partial: Partial<PreMarketRoutineData>) => saveUpdate(
    prefillChecks ? { ...partial, checks: { ...prefillChecks, ...partial.checks } } : partial,
  )

  /* ─── Derived state ─── */

  const checkedCount = Object.values(data.checks).filter(Boolean).length
  // Extra trackable items: bias selected, 3 level fields filled
  const bonusCount = (data.bias ? 1 : 0) + (data.support ? 1 : 0) + (data.resistance ? 1 : 0)
  const totalTrackable = TOTAL_CHECKABLE + 3 // 3 bonus (bias + 2 levels)
  const completedCount = checkedCount + bonusCount
  const progress = Math.round((completedCount / totalTrackable) * 100)
  const isReady = progress === 100

  // confidence est null en base jusqu'à interaction — l'UI continue
  // d'afficher "5/10" visuellement pour cohérence avec le slider.
  const confidenceDisplay = data.confidence ?? 5
  const confidenceSet = data.confidence !== null

  const today = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  function sectionProgress(section: SectionDef): number {
    return section.checks.filter(c => data.checks[c]).length
  }

  function toggleCheck(label: string) {
    update({ checks: { [label]: !data.checks[label] } })
  }

  /* ─── Shared styles ─── */

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '10px 14px',
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: 10,
    color: '#e8edf5',
    fontSize: 13,
    outline: 'none',
    transition: 'border-color 0.2s',
    fontFamily: 'inherit',
  }


  /* ─── Render ─── */

  if (loading) return null

  return (
    <>
      <style>{KEYFRAMES}</style>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>

        {/* ═══ Header ═══ */}
        <PageHeader
          title="Routine Pré-Marché"
          subtitle={<span style={{ textTransform: 'capitalize' }}>{today}</span>}
          actions={
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {/* Indicateur de sauvegarde discret — fade naturel 2s après 'saved' */}
            {saveStatus !== 'idle' && (
              <span style={{
                fontSize: 11,
                fontWeight: 500,
                color: saveStatus === 'error' ? 'var(--color-loss)'
                  : saveStatus === 'saved' ? 'var(--color-accent)'
                  : 'var(--color-text-3)',
                opacity: saveStatus === 'saving' ? 0.6 : 1,
                transition: 'opacity 0.3s ease',
                fontFamily: 'var(--font-data)',
                letterSpacing: '0.02em',
              }}>
                {saveStatus === 'saving' && '• Enregistrement…'}
                {saveStatus === 'saved' && '✓ Enregistré'}
                {saveStatus === 'error' && '⚠ Erreur de sauvegarde'}
              </span>
            )}
            {isReady && (
              <span style={{
                padding: '8px 18px',
                borderRadius: 12,
                fontSize: 11,
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                background: 'rgba(var(--color-profit-rgb), 0.1)',
                color: 'var(--color-profit)',
                border: '1px solid rgba(var(--color-profit-rgb), 0.3)',
                animation: 'badgePulse 2s ease-in-out infinite',
              }}>
                🟢 Prêt à trader
              </span>
            )}
            <button
              onClick={reset}
              style={{
                padding: '7px 14px',
                borderRadius: 10,
                fontSize: 12,
                fontWeight: 600,
                background: 'rgba(var(--color-loss-rgb), 0.08)',
                color: 'var(--color-loss)',
                border: '1px solid rgba(var(--color-loss-rgb), 0.2)',
                cursor: 'pointer',
                transition: 'all 0.2s',
              }}
            >
              Réinitialiser
            </button>
          </div>
          }
        />

        {/* ═══ Check-in du jour ═══ */}
        <CheckinRoutineCard prefilled={prefilledLabels} />

        {/* ═══ Global progress ═══ */}
        <div style={{
          padding: 18,
          borderRadius: 14,
          border: isReady ? '1px solid rgba(var(--color-profit-rgb), 0.3)' : '1px solid rgba(255,255,255,0.07)',
          background: isReady ? 'rgba(var(--color-profit-rgb), 0.04)' : 'rgba(255,255,255,0.02)',
          transition: 'all 0.4s ease',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: '#6b7688' }}>Progression globale</span>
            <span style={{
              fontSize: 15,
              fontWeight: 800,
              fontFamily: 'monospace',
              color: isReady ? 'var(--color-profit)' : progress >= 50 ? 'var(--color-warn)' : '#8892a4',
            }}>
              {progress}%
            </span>
          </div>
          <div style={{
            height: 10,
            borderRadius: 6,
            overflow: 'hidden',
            background: 'rgba(255,255,255,0.06)',
          }}>
            <div style={{
              width: `${progress}%`,
              height: '100%',
              borderRadius: 6,
              background: isReady
                ? 'linear-gradient(90deg, var(--color-profit), #16a34a)'
                : progress >= 50
                  ? 'linear-gradient(90deg, var(--color-warn), #fbbf24)'
                  : 'linear-gradient(90deg, #6b7688, #8892a4)',
              transition: 'width 0.5s cubic-bezier(0.4,0,0.2,1), background 0.4s ease',
              animation: isReady ? 'progressGlow 2s ease-in-out infinite' : 'none',
            }} />
          </div>
          <p style={{ fontSize: 12, color: '#6b7688', marginTop: 8, fontStyle: 'italic' }}>
            {isReady
              ? 'Vous êtes prêt à trader. Bonne session !'
              : completedCount < 6
                ? 'Commencez votre préparation point par point.'
                : 'Presque prêt — finalisez les derniers points.'}
          </p>
        </div>

        {/* ═══ Two-column layout ═══ */}
        <div className="grid grid-cols-1 md:grid-cols-2" style={{ gap: 24 }}>

          {/* ── Left column ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>

            {/* Section 1: État Mental */}
            <SectionCard section={SECTIONS[0]} done={sectionProgress(SECTIONS[0])} total={SECTIONS[0].checks.length}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Confidence slider */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <label style={{ fontSize: 12, fontWeight: 600, color: '#8892a4' }}>Score de confiance</label>
                    <span style={{
                      fontSize: 18,
                      fontWeight: 800,
                      fontFamily: 'monospace',
                      color: !confidenceSet ? 'var(--color-text-3)'
                        : confidenceDisplay >= 7 ? 'var(--color-profit)'
                        : confidenceDisplay >= 4 ? 'var(--color-warn)'
                        : 'var(--color-loss)',
                    }}>
                      {confidenceSet ? `${confidenceDisplay}/10` : '— / 10'}
                    </span>
                  </div>
                  {/* Visual scale */}
                  <div style={{ display: 'flex', gap: 3, marginBottom: 6 }}>
                    {Array.from({ length: 10 }, (_, i) => (
                      <div
                        key={i}
                        onClick={() => update({ confidence: i + 1 })}
                        style={{
                          flex: 1,
                          height: 8,
                          borderRadius: 4,
                          cursor: 'pointer',
                          transition: 'all 0.2s',
                          background: !confidenceSet
                            ? 'rgba(255,255,255,0.06)'
                            : i < confidenceDisplay
                              ? confidenceDisplay >= 7 ? 'var(--color-profit)' : confidenceDisplay >= 4 ? 'var(--color-warn)' : 'var(--color-loss)'
                              : 'rgba(255,255,255,0.06)',
                        }}
                      />
                    ))}
                  </div>
                  <input
                    type="range" min={1} max={10} value={confidenceDisplay}
                    onChange={e => update({ confidence: Number(e.target.value) })}
                    style={{
                      width: '100%',
                      accentColor: !confidenceSet ? 'var(--color-text-3)'
                        : confidenceDisplay >= 7 ? 'var(--color-profit)'
                        : confidenceDisplay >= 4 ? 'var(--color-warn)'
                        : 'var(--color-loss)',
                    }}
                  />
                </div>

                {/* Mental note */}
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: '#8892a4', display: 'block', marginBottom: 6 }}>Note mentale</label>
                  <textarea
                    value={data.mentalNote}
                    onChange={e => update({ mentalNote: e.target.value })}
                    placeholder="Aujourd'hui je me concentre sur..."
                    rows={3}
                    style={{ ...inputStyle, resize: 'vertical' }}
                  />
                </div>

                {/* Mindset checks */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {SECTIONS[0].checks.map(c => <CheckItem key={c} label={c} checked={!!data.checks[c]} onToggle={() => toggleCheck(c)} />)}
                </div>
              </div>
            </SectionCard>

            {/* Section 3: Analyse Technique */}
            <SectionCard section={SECTIONS[2]} done={sectionProgress(SECTIONS[2])} total={SECTIONS[2].checks.length}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Key levels */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-profit)', display: 'block', marginBottom: 5 }}>Support</label>
                    <input
                      type="number"
                      value={data.support}
                      onChange={e => update({ support: e.target.value })}
                      placeholder="5420"
                      style={{ ...inputStyle, textAlign: 'center', borderColor: data.support ? 'rgba(var(--color-profit-rgb), 0.3)' : undefined }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-loss)', display: 'block', marginBottom: 5 }}>Résistance</label>
                    <input
                      type="number"
                      value={data.resistance}
                      onChange={e => update({ resistance: e.target.value })}
                      placeholder="5480"
                      style={{ ...inputStyle, textAlign: 'center', borderColor: data.resistance ? 'rgba(var(--color-loss-rgb), 0.3)' : undefined }}
                    />
                  </div>
                </div>

                {/* Technique checks */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {SECTIONS[2].checks.map(c => <CheckItem key={c} label={c} checked={!!data.checks[c]} onToggle={() => toggleCheck(c)} />)}
                </div>
              </div>
            </SectionCard>
          </div>

          {/* ── Right column ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>

            {/* Section 2: Analyse Macro */}
            <SectionCard section={SECTIONS[1]} done={sectionProgress(SECTIONS[1])} total={SECTIONS[1].checks.length}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Bias selector */}
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: '#8892a4', display: 'block', marginBottom: 8 }}>Biais du jour</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {BIAS_OPTIONS.map(b => {
                      const active = data.bias === b.id
                      return (
                        <button
                          key={b.id}
                          onClick={() => update({ bias: b.id })}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            padding: '10px 14px',
                            borderRadius: 10,
                            border: active ? `2px solid ${b.color}` : '2px solid rgba(255,255,255,0.06)',
                            background: active ? `${b.color}12` : 'rgba(255,255,255,0.02)',
                            cursor: 'pointer',
                            transition: 'all 0.25s ease',
                            textAlign: 'left',
                          }}
                        >
                          <span style={{ fontSize: 18 }}>{b.icon}</span>
                          <span style={{ fontSize: 13, fontWeight: 600, color: active ? b.color : '#8892a4' }}>{b.label}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* News textarea */}
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: '#8892a4', display: 'block', marginBottom: 6 }}>News éco du jour</label>
                  <textarea
                    value={data.news}
                    onChange={e => update({ news: e.target.value })}
                    placeholder="CPI 14h30, FOMC minutes 20h..."
                    rows={3}
                    style={{ ...inputStyle, resize: 'vertical' }}
                  />
                </div>

                {/* Macro checks */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {SECTIONS[1].checks.map(c => <CheckItem key={c} label={c} checked={!!data.checks[c]} onToggle={() => toggleCheck(c)} />)}
                </div>
              </div>
            </SectionCard>

            {/* Section 4: Gestion du Risque */}
            <SectionCard section={SECTIONS[3]} done={sectionProgress(SECTIONS[3])} total={SECTIONS[3].checks.length}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {SECTIONS[3].checks.map(c => <CheckItem key={c} label={c} checked={!!data.checks[c]} onToggle={() => toggleCheck(c)} />)}
              </div>
            </SectionCard>
          </div>
        </div>
      </div>
    </>
  )
}
