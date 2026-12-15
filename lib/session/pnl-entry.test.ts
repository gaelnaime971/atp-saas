import { describe, expect, it } from 'vitest'
import { EMPTY_PNL, commitAmount, fromSigned, parseAmount, pnlProblem, selectSide, signedPnl, typeAmount, type PnlEntry } from './pnl-entry'

const typed = (raw: string, from: PnlEntry = EMPTY_PNL) => typeAmount(from, raw)

describe('saisie du P&L : Gain / Perte / Break-even', () => {
  it('Gain 150 → +150', () => {
    expect(signedPnl(typed('150', selectSide(EMPTY_PNL, 'gain')))).toBe(150)
  })
  it('Perte 150 → −150', () => {
    expect(signedPnl(typed('150', selectSide(EMPTY_PNL, 'loss')))).toBe(-150)
  })
  it('Break-even → 0, montant vidé', () => {
    const e = selectSide({ side: 'gain', amount: '150' }, 'be')
    expect(e).toEqual({ side: 'be', amount: '' })
    expect(signedPnl(e)).toBe(0)
  })
  it('« -150 » tapé → Perte 150', () => {
    const e = typed('-150')
    expect(e).toEqual({ side: 'loss', amount: '150' })
    expect(signedPnl(e)).toBe(-150)
  })
  it('« +150 » tapé → Gain 150, même si Perte était choisie', () => {
    expect(typed('+150', { side: 'loss', amount: '' })).toEqual({ side: 'gain', amount: '150' })
  })
  it('« 115,32 » → 115.32 ; le point marche aussi', () => {
    expect(parseAmount('115,32')).toBe(115.32)
    expect(parseAmount('115.32')).toBe(115.32)
    expect(signedPnl(typed('115,32', { side: 'gain', amount: '' }))).toBe(115.32)
  })
  it('édition d’une perte de 80 → Perte et 80', () => {
    expect(fromSigned(-80)).toEqual({ side: 'loss', amount: '80' })
    expect(signedPnl(fromSigned(-80))).toBe(-80)
  })
  it('édition : gain décimal, break-even, P&L absent', () => {
    expect(fromSigned(115.32)).toEqual({ side: 'gain', amount: '115,32' })
    expect(fromSigned(0)).toEqual({ side: 'be', amount: '' })
    expect(fromSigned(null)).toEqual(EMPTY_PNL)
  })
})

describe('règles de blocage et de break-even', () => {
  it('nouvelle session : aucun choix, enregistrement bloqué avec un message', () => {
    expect(signedPnl(EMPTY_PNL)).toBeNull()
    expect(pnlProblem(EMPTY_PNL)).toBe('Choisis Gain, Perte ou Break-even pour enregistrer.')
  })
  it('montant tapé sans côté choisi : toujours bloqué', () => {
    expect(signedPnl(typed('150'))).toBeNull()
  })
  it('Gain ou Perte sans montant : bloqué', () => {
    expect(signedPnl({ side: 'gain', amount: '' })).toBeNull()
    expect(pnlProblem({ side: 'loss', amount: '' })).toBe('Indique le montant.')
  })
  it('un montant à 0 passe tout seul en Break-even à la fin de la saisie', () => {
    expect(commitAmount({ side: 'gain', amount: '0' })).toEqual({ side: 'be', amount: '' })
    expect(commitAmount({ side: null, amount: '0,00' })).toEqual({ side: 'be', amount: '' })
    // pendant la saisie « 0, » reste modifiable pour taper « 0,5 »
    expect(typed('0,', { side: 'gain', amount: '0' })).toEqual({ side: 'gain', amount: '0,' })
    expect(commitAmount({ side: 'gain', amount: '0,5' })).toEqual({ side: 'gain', amount: '0,5' })
  })
  it('montant illisible : bloqué avec un message', () => {
    expect(parseAmount('1,2,3')).toBeNull()
    expect(pnlProblem({ side: 'gain', amount: '1,2,3' })).toMatch(/invalide/)
  })
  it('lettres ignorées, espaces de milliers acceptés', () => {
    expect(typed('12a0', { side: 'gain', amount: '' }).amount).toBe('120')
    expect(parseAmount('1 250,5')).toBe(1250.5)
  })
  it('Break-even puis Gain : le montant repart vide', () => {
    expect(selectSide({ side: 'be', amount: '' }, 'gain')).toEqual({ side: 'gain', amount: '' })
  })
})
