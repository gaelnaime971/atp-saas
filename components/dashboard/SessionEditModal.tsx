'use client'

import { useState } from 'react'
import Modal from '@/components/ui/Modal'
import PnlField from '@/components/dashboard/PnlField'
import { fromSigned, signedPnl, type PnlEntry } from '@/lib/session/pnl-entry'
import type { TraderAccount } from '@/lib/types'

/**
 * Fenêtre « Modifier la session » de l'historique. Le P&L passe par le
 * sélecteur Gain / Perte / Break-even, réglé sur le signe enregistré.
 * Aucun accès à la base ici : la page appelle onSave avec les champs à écrire.
 */

export interface SessionEditRow {
  id: string
  session_date: string
  pnl: number
  result: 'win' | 'loss' | 'breakeven' | null
  trades_count: number
  instrument: string | null
  setup: string | null
  notes: string | null
}

export interface SessionEditUpdate {
  session_date: string
  instrument: string
  pnl: number
  result: 'win' | 'loss' | 'breakeven'
  trades_count: number
  setup: string
  notes: string | null
}

interface Props {
  session: SessionEditRow | null
  accounts: TraderAccount[]
  saving: boolean
  onClose: () => void
  onSave: (update: SessionEditUpdate) => void
}

function parseSetup(setup: string | null) {
  if (!setup) return null
  try { return JSON.parse(setup) } catch { return null }
}

const INSTRUMENTS = ['ES', 'NQ', 'DAX', 'YM', 'MYM', 'MNQ']
const SESSION_TYPES = ['Live', 'Paper', 'Backtest']
const MOODS = ['😴', '😬', '😐', '😌', '🎯', '🔥']

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 12px',
  background: 'var(--bg3)',
  border: '1px solid var(--border)',
  borderRadius: '8px',
  color: 'var(--text)',
  fontSize: '13px',
  outline: 'none',
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '11px',
  fontWeight: 500,
  color: 'var(--text3)',
  marginBottom: '4px',
}

export default function SessionEditModal({ session, accounts, saving, onClose, onSave }: Props) {
  return (
    <Modal
      open={!!session}
      onClose={onClose}
      title={session ? `Modifier la session du ${new Date(session.session_date + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}
      size="lg"
      dismissible={!saving}
    >
      {session && <EditForm key={session.id} session={session} accounts={accounts} saving={saving} onClose={onClose} onSave={onSave} />}
    </Modal>
  )
}

function EditForm({ session, accounts, saving, onClose, onSave }: Props & { session: SessionEditRow }) {
  const meta = parseSetup(session.setup)
  const [editDate, setEditDate] = useState(session.session_date)
  const [editInstrument, setEditInstrument] = useState(session.instrument ?? 'ES')
  const [pnlEntry, setPnlEntry] = useState<PnlEntry>(() => fromSigned(session.pnl))
  const [editTradesCount, setEditTradesCount] = useState(session.trades_count)
  const [editRValue, setEditRValue] = useState<number>(meta?.r_value ?? 0)
  const [editWinRate, setEditWinRate] = useState<number>(meta?.win_rate ?? 0)
  const [editMaxDrawdown, setEditMaxDrawdown] = useState<number>(meta?.max_drawdown ?? 0)
  const [editPlanScore, setEditPlanScore] = useState<number>(meta?.plan_score ?? 5)
  const [editMood, setEditMood] = useState<string>(meta?.mood ?? '')
  const [editSessionType, setEditSessionType] = useState<string>(meta?.session_type ?? 'Live')
  const [editTechnical, setEditTechnical] = useState<string>(meta?.technical_analysis ?? '')
  const [editPsychological, setEditPsychological] = useState<string>(meta?.psychological_analysis ?? '')
  const [editImprovement, setEditImprovement] = useState<string>(meta?.improvement ?? '')
  const [editGlobalRating, setEditGlobalRating] = useState<number>(meta?.global_rating ?? 0)
  const [editAccountIds, setEditAccountIds] = useState<string[]>(meta?.account_ids ?? [])
  const signed = signedPnl(pnlEntry)

  const save = () => {
    if (signed == null) return
    const result: 'win' | 'loss' | 'breakeven' = signed > 0 ? 'win' : signed < 0 ? 'loss' : 'breakeven'
    const extraData = {
      session_type: editSessionType,
      account_ids: editAccountIds,
      r_value: editRValue,
      win_rate: editWinRate,
      max_drawdown: editMaxDrawdown,
      plan_score: editPlanScore,
      mood: editMood,
      technical_analysis: editTechnical,
      psychological_analysis: editPsychological,
      improvement: editImprovement,
      global_rating: editGlobalRating,
    }
    onSave({
      session_date: editDate,
      instrument: editInstrument,
      pnl: signed,
      result,
      trades_count: editTradesCount,
      setup: JSON.stringify(extraData),
      notes: editTechnical || null,
    })
  }

  return (
    <>
      {/* Body */}
      <div className="px-5 py-4 overflow-y-auto flex-1 space-y-4">
        {/* Row 1: Date + Type + Instrument */}
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label style={labelStyle}>Date</label>
            <input type="date" value={editDate} onChange={e => setEditDate(e.target.value)} style={{ ...inputStyle, colorScheme: 'dark' }} />
          </div>
          <div>
            <label style={labelStyle}>Type</label>
            <select value={editSessionType} onChange={e => setEditSessionType(e.target.value)} style={inputStyle}>
              {SESSION_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label style={labelStyle}>Instrument</label>
            <select value={editInstrument} onChange={e => setEditInstrument(e.target.value)} style={inputStyle}>
              {INSTRUMENTS.map(i => <option key={i} value={i}>{i}</option>)}
            </select>
          </div>
        </div>

        {/* Accounts */}
        {accounts.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <label style={labelStyle}>Comptes tradés</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {accounts.map(acc => {
                const selected = editAccountIds.includes(acc.id)
                const typeColor = acc.account_type === 'funded' ? 'var(--color-profit)' : acc.account_type === 'challenge' ? '#60a5fa' : 'var(--color-warn)'
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => setEditAccountIds(prev => selected ? prev.filter(id => id !== acc.id) : [...prev, acc.id])}
                    style={{
                      padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 500, cursor: 'pointer',
                      background: selected ? `${typeColor}15` : 'var(--bg3)',
                      border: `2px solid ${selected ? typeColor : 'rgba(255,255,255,0.08)'}`,
                      color: selected ? typeColor : 'var(--text3)',
                    }}
                  >
                    {acc.label || `${acc.propfirm_name} ${Number(acc.capital).toLocaleString()}$`}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* P&L : sélecteur Gain / Perte / Break-even, réglé sur le signe enregistré */}
        <PnlField value={pnlEntry} onChange={setPnlEntry} />

        {/* Row 2: Trades, R, Win Rate */}
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label style={labelStyle}>Trades</label>
            <input type="number" min={0} value={editTradesCount} onChange={e => setEditTradesCount(Number(e.target.value))} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>R obtenu</label>
            <input type="number" step={0.1} value={editRValue} onChange={e => setEditRValue(Number(e.target.value))} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>Win Rate (%)</label>
            <input type="number" min={0} max={100} value={editWinRate} onChange={e => setEditWinRate(Number(e.target.value))} style={inputStyle} />
          </div>
        </div>

        {/* Row 3: Max DD + Plan Score */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label style={labelStyle}>Max Drawdown ($)</label>
            <input type="number" value={editMaxDrawdown} onChange={e => setEditMaxDrawdown(Number(e.target.value))} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>Respect du plan ATP : {editPlanScore}/10</label>
            <input
              type="range" min={0} max={10} value={editPlanScore}
              onChange={e => setEditPlanScore(Number(e.target.value))}
              style={{ width: '100%', accentColor: editPlanScore >= 8 ? 'var(--color-profit)' : editPlanScore >= 5 ? 'var(--color-warn)' : 'var(--color-loss)', marginTop: 4 }}
            />
          </div>
        </div>

        {/* Mood */}
        <div>
          <label style={labelStyle}>Humeur</label>
          <div className="flex gap-2">
            {MOODS.map(m => (
              <button
                key={m}
                onClick={() => setEditMood(m)}
                className="flex-1 py-2 rounded-lg text-lg transition-all"
                style={{
                  border: editMood === m ? '2px solid var(--color-profit)' : '1px solid var(--border)',
                  background: editMood === m ? 'rgba(var(--color-profit-rgb), 0.1)' : 'var(--bg3)',
                  transform: editMood === m ? 'scale(1.05)' : 'scale(1)',
                }}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {/* Notes */}
        <div>
          <label style={labelStyle}>Analyse technique</label>
          <textarea
            value={editTechnical} onChange={e => setEditTechnical(e.target.value)}
            rows={2} className="w-full rounded-lg text-xs outline-none resize-none"
            style={{ ...inputStyle, minHeight: 60 }}
          />
        </div>
        <div>
          <label style={labelStyle}>Analyse psychologique</label>
          <textarea
            value={editPsychological} onChange={e => setEditPsychological(e.target.value)}
            rows={2} className="w-full rounded-lg text-xs outline-none resize-none"
            style={{ ...inputStyle, minHeight: 60 }}
          />
        </div>
        <div>
          <label style={labelStyle}>Point d&apos;amélioration</label>
          <textarea
            value={editImprovement} onChange={e => setEditImprovement(e.target.value)}
            rows={2} className="w-full rounded-lg text-xs outline-none resize-none"
            style={{ ...inputStyle, minHeight: 50 }}
          />
        </div>

        {/* Star rating */}
        <div>
          <label style={labelStyle}>Note globale</label>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map(star => (
              <button
                key={star}
                onClick={() => setEditGlobalRating(star)}
                style={{
                  fontSize: 22, background: 'none', border: 'none', cursor: 'pointer', padding: 2,
                  color: star <= editGlobalRating ? 'var(--color-warn)' : '#374151',
                }}
              >
                ★
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-end gap-2 px-5 py-4 shrink-0" style={{ borderTop: '1px solid var(--border)' }}>
        <button
          onClick={onClose}
          className="px-4 py-2 rounded-lg text-xs font-medium transition-all"
          style={{ color: 'var(--text3)', border: '1px solid var(--border)' }}
        >
          Annuler
        </button>
        <button
          onClick={save}
          disabled={saving || signed == null}
          className="px-4 py-2 rounded-lg text-xs font-semibold transition-all hover:opacity-90 disabled:opacity-50"
          style={{ background: 'var(--color-accent)', color: 'var(--color-surface-0)' }}
        >
          {saving ? 'Enregistrement...' : 'Sauvegarder'}
        </button>
      </div>
    </>
  )
}
