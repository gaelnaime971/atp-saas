'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from 'recharts'
import Card from '@/components/ui/Card'
import { atpScore, atpScoreDisplay, type AtpTone } from '@/lib/session-stats'
import type { TradingSession, PreMarketRoutine } from '@/lib/types'
import { prefersReducedMotion } from '@/lib/motion'

/**
 * ATP Score — carte data pure, sans dépendance IA.
 *
 * Calcule 7 axes normalisés 0-100 sur les sessions passées (Win Rate,
 * Profit Factor, Respect plan, Régularité, R:R, Gestion du risque,
 * Préparation), dérive une note globale (moyenne des axes notés,
 * minimum 3 axes ; un axe « en attente » ne compte pas)
 * et attribue un palier qualitatif :
 *
 *   score < 40  → "À travailler"  (warn ambre)
 *   score < 60  → "Correct"       (warn ambre)
 *   score < 80  → "Solide"        (profit vert)
 *   score ≥ 80  → "Excellent"     (accent or) — rareté sémantique voulue
 *
 * Formules dans lib/session-stats.ts, tooltip "?" expose chaque formule
 * au user.
 *
 * Recharts (SVG) → les tokens CSS var sont résolus nativement, pas
 * besoin de chartTokens() (contrairement aux Chart.js du reste du
 * Dashboard qui dessinent sur canvas).
 */

interface Props {
  sessions: TradingSession[]
  /**
   * Routines pré-marché pour alimenter l'axe "Préparation" (axe 7).
   * Prop optionnelle — si absente, l'axe renvoie null et le radar
   * affiche les 6 autres axes normalement (rétrocompat).
   */
  routines?: PreMarketRoutine[]
  /**
   * Sous-titre de périmètre — ex "Profil global · tous comptes" ou
   * "Profil global · 2 comptes". Affiché sous le titre pour éviter la
   * contradiction apparente avec les cartes Insight IA (qui portent
   * sur une fenêtre glissante). L'ATP Score, lui, calcule TOUJOURS
   * sur toute l'historique disponible des `sessions` reçues — c'est
   * un profil, pas un instantané. Voir REFONTE.md § "Périmètres
   * explicites Dashboard".
   */
  scopeLabel: string
}

// Mapping tone → CSS var. TONE_COLOR_VAR de format.ts ne couvre pas
// `accent`, on complète ici (le palier ≥80 utilise l'or ATP).
const TONE_COLOR: Record<AtpTone, string> = {
  warn:    'var(--color-warn)',
  profit:  'var(--color-profit)',
  accent:  'var(--color-accent)',
  neutral: 'var(--color-text-3)',
}
const TONE_RGB: Record<AtpTone, string> = {
  warn:    'var(--color-warn-rgb)',
  profit:  'var(--color-profit-rgb)',
  accent:  'var(--color-accent-rgb)',
  neutral: '148, 148, 148',
}

export default function AtpScoreCard({ sessions, routines, scopeLabel }: Props) {
  const result = useMemo(() => atpScore(sessions, routines), [sessions, routines])

  // Data pour Recharts. Un axe sans note (pas assez de données) n'est JAMAIS
  // dessiné à 0 : il reste sur la grille avec « en attente », et le polygone
  // relie directement les axes notés voisins (voir NotedPolygon).
  const radarData: RadarDatum[] = result.axes.map(a => ({
    axis: shortLabel(a.label),
    value: a.score,
    pending: a.score == null,
  }))

  const tooltipText = buildTooltip(result.axes)

  return (
    <Card style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <Header tooltipText={tooltipText} scopeLabel={scopeLabel} />

      {result.score == null ? (
        <EmptyBody validCount={result.validCount} />
      ) : (
        <Body result={result} radarData={radarData} />
      )}
    </Card>
  )
}

function Header({ tooltipText, scopeLabel }: { tooltipText: string; scopeLabel: string }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      marginBottom: 14, gap: 8,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 18 }}>🎯</span>
        <div>
          <div style={{
            fontSize: 10, fontWeight: 700, letterSpacing: '0.1em',
            textTransform: 'uppercase', color: 'var(--color-text-3)',
          }}>
            ATP Score
          </div>
          <div style={{
            fontFamily: 'var(--font-display)',
            fontSize: 14, fontWeight: 600, color: 'var(--color-text-1)',
            marginTop: 2,
          }}>
            Ton profil trader
          </div>
          <div style={{
            fontSize: 10, color: 'var(--color-text-3)',
            marginTop: 2, fontVariantNumeric: 'tabular-nums',
          }}>
            {scopeLabel}
          </div>
        </div>
      </div>

      {/* Tooltip natif — v1 sans popover custom */}
      <span
        title={tooltipText}
        aria-label="Explication des 7 axes"
        style={{
          width: 22, height: 22, borderRadius: '50%',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'var(--color-surface-2)',
          color: 'var(--color-text-3)',
          fontSize: 12, fontWeight: 700,
          cursor: 'help',
          border: '1px solid var(--color-border-subtle)',
          userSelect: 'none',
        }}
      >
        ?
      </span>
    </div>
  )
}

function EmptyBody({ validCount }: { validCount: number }) {
  return (
    <div style={{
      flex: 1,
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      textAlign: 'center', padding: '20px 12px', gap: 8, minHeight: 220,
    }}>
      <div style={{ fontSize: 32, opacity: 0.4 }}>🎯</div>
      <div style={{ fontSize: 13, color: 'var(--color-text-2)', lineHeight: 1.5, maxWidth: '32ch' }}>
        Trade encore un peu pour débloquer ton ATP Score.
      </div>
      <div style={{ fontSize: 11, color: 'var(--color-text-3)' }}>
        {validCount}/7 axes disponibles · minimum 3 requis
      </div>
    </div>
  )
}

/**
 * Carte étroite (mobile, iPhone SE / mini à 375 px, colonne 1/3 du dashboard) :
 * en dessous de cette largeur, le radar passe sous le score, en pleine largeur.
 */
const STACK_BELOW = 480
/** Marges autour du radar empilé : de quoi loger « Préparation » et « en attente » entiers. */
const STACKED_MARGIN = { top: 22, right: 66, bottom: 30, left: 66 }

/** Largeur d'un élément, suivie avec ResizeObserver (0 avant la 1re mesure). */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

function Body({
  result,
  radarData,
}: {
  result: ReturnType<typeof atpScore>
  radarData: RadarDatum[]
}) {
  // Moins de 5 axes notés : mention « Provisoire », chiffre et radar en ton neutre.
  const display = atpScoreDisplay(result)
  const color = TONE_COLOR[display.tone]
  const rgb = TONE_RGB[display.tone]
  const pendingAxes = result.axes.filter(a => a.score == null)
  const pendingByAxis = new Set(radarData.filter(d => d.pending).map(d => d.axis))
  const [wrapRef, width] = useWidth<HTMLDivElement>()
  const stacked = width > 0 && width < STACK_BELOW

  return (
    <div ref={wrapRef} style={{
      flex: 1, display: 'grid',
      gridTemplateColumns: stacked ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) minmax(0, 1.4fr)',
      gap: 12, alignItems: 'center', minHeight: 0,
    }}>
      {/* Colonne gauche : score + label */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
        <div style={{
          fontFamily: 'var(--font-data)',
          fontSize: 56, fontWeight: 700, color,
          lineHeight: 1, letterSpacing: '-0.03em',
        }}>
          {result.score}
          <span style={{
            fontSize: 20, fontWeight: 500, color: 'var(--color-text-3)',
            letterSpacing: 0,
          }}>
            /100
          </span>
        </div>
        <div style={{
          fontFamily: 'var(--font-display)',
          fontSize: 15, fontWeight: 700, color,
          marginTop: 4,
        }}>
          {display.label}
        </div>
        {pendingAxes.length > 0 && (
          <div style={{ fontSize: 10, color: 'var(--color-text-3)', marginTop: 2, lineHeight: 1.45 }}>
            <div>{result.validCount}/7 axes évalués</div>
            {pendingAxes.map(a => (
              <div key={a.key}>
                {shortLabel(a.label)} en attente : {a.pending}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Colonne droite : radar hexagonal */}
      <div style={{ height: stacked ? 250 : 180, minWidth: 0 }}>
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={radarData} margin={stacked ? STACKED_MARGIN : { top: 8, right: 12, bottom: 8, left: 12 }}>
            <PolarGrid stroke="var(--color-border-subtle)" />
            <PolarAngleAxis
              dataKey="axis"
              tick={props => <AxisTick {...(props as AxisTickProps)} pending={pendingByAxis} />}
            />
            <PolarRadiusAxis
              domain={[0, 100]}
              tick={false}
              axisLine={false}
            />
            <Radar
              dataKey="value"
              stroke={color}
              fill={`rgba(${rgb}, 0.25)`}
              strokeWidth={2}
              shape={NotedPolygon}
              // Anim d'entrée : 700ms ease-out, cohérent avec les charts
              // du dashboard. reduced-motion → isAnimationActive=false
              // (radar rendu direct sans tween Recharts).
              isAnimationActive={!prefersReducedMotion()}
              animationDuration={700}
              animationEasing="ease-out"
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

interface RadarDatum {
  axis: string
  value: number | null
  pending: boolean
}

interface AxisTickProps {
  x: number
  y: number
  textAnchor?: 'start' | 'middle' | 'end' | 'inherit'
  payload: { value: string }
}

/** Libellé d'axe ; un axe sans note affiche « en attente » en dessous, en atténué. */
function AxisTick({ x, y, textAnchor, payload, pending }: AxisTickProps & { pending: Set<string> }) {
  const isPending = pending.has(payload.value)
  return (
    <text x={x} y={y} textAnchor={textAnchor} fontSize={10} dominantBaseline="central">
      <tspan x={x} fill={isPending ? 'var(--color-text-3)' : 'var(--color-text-2)'}>{payload.value}</tspan>
      {isPending && <tspan x={x} dy={11} fontSize={9} fill="var(--color-text-3)">en attente</tspan>}
    </text>
  )
}

interface PolygonProps {
  points?: Array<{ x: number; y: number; payload?: RadarDatum }>
  stroke?: string
  fill?: string
  strokeWidth?: number | string
}

/**
 * Polygone du radar sur les seuls axes notés : un axe « en attente » n'a pas
 * de sommet (au lieu d'un sommet au centre, qui le ferait lire comme un 0).
 */
function NotedPolygon(props: PolygonProps) {
  const pts = (props.points ?? []).filter(p => p.payload && !p.payload.pending)
  if (pts.length < 2) return <g />
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join('') + 'Z'
  return (
    <path
      d={d} fill={props.fill} stroke={props.stroke} strokeWidth={props.strokeWidth}
      strokeLinejoin="round" className="recharts-polygon"
    />
  )
}

/**
 * Abrège les labels d'axes pour qu'ils tiennent autour du radar sans
 * chevauchement (2 mots max hors du radar visuellement).
 */
function shortLabel(label: string): string {
  const map: Record<string, string> = {
    'Win Rate':        'Win Rate',
    'Profit Factor':   'PF',
    'Respect plan':    'Plan',
    'Régularité':      'Régul.',
    'Ratio R:R':       'R:R',
    'Gestion risque':  'Risque',
  }
  return map[label] ?? label
}

/**
 * Construit le tooltip natif "?" : chaque axe + son état + sa formule.
 * Séparateurs \n\n car un tooltip HTML natif ne rend que du texte brut.
 */
function buildTooltip(axes: ReturnType<typeof atpScore>['axes']): string {
  const header = 'ATP Score = moyenne des axes notés parmi les 7 suivants (minimum 3 pour afficher un score global). Un axe en attente ne compte pas.\n\n'
  const lines = axes.map(a => {
    const val = a.score == null ? `en attente (${a.pending})` : `${a.score}/100`
    return `• ${a.label} — ${val}\n  ${a.explain}`
  }).join('\n\n')
  const footer = '\n\nPaliers : <40 À travailler · <60 Correct · <80 Solide · ≥80 Excellent'
  return header + lines + footer
}
