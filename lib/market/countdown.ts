/**
 * Comptes à rebours « J−x » de l'espace Marchés : un seul calcul, partagé
 * par toutes les pages (Vue d'ensemble, Banques centrales, Sessions).
 *
 * Règle : nombre de jours calendaires entre aujourd'hui et la date
 * affichée, tous deux dans le fuseau du membre.
 * - Événement à heure fixe (décision de la Fed, de la BCE) : la date
 *   affichée est le jour de cet instant dans le fuseau du membre.
 * - Événement sans heure (BoJ, roll, échéance, OPEX) : la date reste
 *   telle quelle, sans conversion de fuseau.
 */
import { BANKS, type BankCode, type Meeting } from '@/lib/market/central-banks'
import { dateKey, zonedTimeToUtc } from '@/lib/time'

/** Jours entiers entre deux dates AAAA-MM-JJ (négatif si `to` est avant `from`). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}

/** Date affichée d'un événement : jour de l'instant chez le membre, sinon la date telle quelle. */
export function displayDay(event: { date: string; at: number | null }, tz: string): string {
  return event.at === null ? event.date : dateKey(event.at, tz)
}

/** J−x d'une date affichée : jours calendaires depuis aujourd'hui (fuseau du membre), jamais négatif. */
export function daysUntil(day: string, now: number, tz: string): number {
  return Math.max(0, daysBetween(dateKey(now, tz), day))
}

/** Instant de la décision (heure fixe de la banque) ; sans heure fixe (BoJ) → null. */
export function decisionAt(bank: BankCode, m: Meeting): number | null {
  const b = BANKS[bank]
  return b.decisionTime ? zonedTimeToUtc(m.decisionDate, b.decisionTime, b.zone).getTime() : null
}

/** Prochaine décision vue par le membre : instant, date affichée et J−x. */
export function decisionCountdown(bank: BankCode, m: Meeting, now: number, tz: string): { at: number | null; day: string; days: number } {
  const at = decisionAt(bank, m)
  const day = displayDay({ date: m.decisionDate, at }, tz)
  return { at, day, days: daysUntil(day, now, tz) }
}
