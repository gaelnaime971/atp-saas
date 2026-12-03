/**
 * « Le jour » de la routine pré-marché et du check-in : la date LOCALE du
 * navigateur du trader, au format YYYY-MM-DD (pas la date UTC).
 * Partagé par lib/hooks/useRoutineForToday.ts et le check-in du jour.
 */
export function localDayISO(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
