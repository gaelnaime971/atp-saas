'use client'

import { useId } from 'react'
import { commitAmount, pnlProblem, selectSide, typeAmount, type PnlEntry, type PnlSide } from '@/lib/session/pnl-entry'

/**
 * Champ P&L d'une session : sélecteur Gain / Perte / Break-even + montant
 * toujours positif. Le signe vient du sélecteur (logique : lib/session/pnl-entry).
 */

const SIDES: { id: PnlSide; label: string; short: string; color: string; rgb: string }[] = [
  { id: 'gain', label: 'Gain', short: 'Gain', color: 'var(--color-profit)', rgb: 'var(--color-profit-rgb)' },
  { id: 'loss', label: 'Perte', short: 'Perte', color: 'var(--color-loss)', rgb: 'var(--color-loss-rgb)' },
  { id: 'be', label: 'Break-even', short: 'BE', color: 'var(--color-text-2)', rgb: '148, 148, 148' },
]

interface Props {
  value: PnlEntry
  onChange: (v: PnlEntry) => void
  /** Affiche le message sous le champ quand l'enregistrement est bloqué. */
  showProblem?: boolean
}

export default function PnlField({ value, onChange, showProblem = true }: Props) {
  const id = useId()
  const cur = SIDES.find(s => s.id === value.side)
  const be = value.side === 'be'
  const problem = pnlProblem(value)
  const color = cur?.color ?? 'var(--color-text-1)'

  return (
    <div
      style={{
        background: cur ? `rgba(${cur.rgb}, 0.08)` : 'var(--bg3)',
        border: `1px solid ${cur ? `rgba(${cur.rgb}, 0.3)` : 'var(--border)'}`,
        borderRadius: 10, padding: '10px 12px',
      }}
    >
      <div id={`${id}-l`} style={{ fontSize: 10, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#6b7280', marginBottom: 8 }}>
        P&L de la session ($)
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'stretch', flexWrap: 'wrap' }}>
        <div role="radiogroup" aria-labelledby={`${id}-l`} style={{ display: 'flex', gap: 4, flex: '1 0 auto' }}>
          {SIDES.map(s => {
            const on = value.side === s.id
            return (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onChange(selectSide(value, s.id))}
                style={{
                  flex: '1 0 auto', minHeight: 44, minWidth: 44, padding: '0 10px', borderRadius: 8, whiteSpace: 'nowrap',
                  fontSize: 13, fontWeight: 700, cursor: 'pointer', transition: 'all 0.15s',
                  background: on ? `rgba(${s.rgb}, 0.16)` : 'var(--bg2)',
                  border: `1.5px solid ${on ? s.color : 'var(--border)'}`,
                  color: on ? s.color : '#a0aec0',
                }}
              >
                <span className="hidden sm:inline">{s.label}</span>
                <span className="sm:hidden">{s.short}</span>
              </button>
            )
          })}
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '1 1 96px', minWidth: 96, minHeight: 44, padding: '0 10px', borderRadius: 8, background: 'var(--bg2)', border: '1px solid var(--border)', opacity: be ? 0.55 : 1 }}>
          <span aria-hidden="true" style={{ fontSize: 18, fontWeight: 800, color }}>
            {value.side === 'gain' ? '+' : value.side === 'loss' ? '−' : ''}
          </span>
          <input
            type="text"
            inputMode="decimal"
            aria-label="Montant du P&L en dollars, sans signe"
            aria-describedby={problem && showProblem ? `${id}-p` : undefined}
            disabled={be}
            value={be ? '0' : value.amount}
            onChange={e => onChange(typeAmount(value, e.target.value))}
            onBlur={() => onChange(commitAmount(value))}
            onFocus={e => e.target.select()}
            placeholder="0"
            style={{
              flex: 1, minWidth: 0, background: 'transparent', border: 'none', outline: 'none',
              color, fontSize: 22, fontWeight: 800, textAlign: 'center', fontFeatureSettings: '"tnum"',
              cursor: be ? 'not-allowed' : 'text',
            }}
          />
          <span aria-hidden="true" style={{ fontSize: 14, fontWeight: 600, color: '#6b7280' }}>$</span>
        </label>
      </div>
      {problem && showProblem && (
        <p id={`${id}-p`} role="status" style={{ margin: '8px 0 0', fontSize: 12, color: value.side == null ? 'var(--color-text-3)' : 'var(--color-warn)' }}>
          {problem}
        </p>
      )}
    </div>
  )
}
