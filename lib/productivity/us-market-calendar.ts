/**
 * Calendrier officiel du marché US (NYSE) : jours fériés et clôtures anticipées.
 *
 * ⚠️ À METTRE À JOUR CHAQUE ANNÉE, à partir du calendrier publié par le NYSE
 * (« Holidays and Trading Hours »). Une date absente est traitée comme un jour
 * de bourse normal du lundi au vendredi.
 *
 * Clés au format AAAA-MM-JJ, date de New York.
 */

export interface MarketDay {
  y: number
  m: number   // 1-12
  d: number
}

/** Dernière année couverte par ce fichier. */
export const US_CALENDAR_LAST_YEAR = 2027

/** Jours de fermeture complète. */
export const US_MARKET_HOLIDAYS: Readonly<Record<string, string>> = {
  // 2026
  '2026-01-01': 'Jour de l’an',
  '2026-01-19': 'Martin Luther King Day',
  '2026-02-16': 'Presidents’ Day',
  '2026-04-03': 'Vendredi saint',
  '2026-05-25': 'Memorial Day',
  '2026-06-19': 'Juneteenth',
  '2026-07-03': 'Independence Day',
  '2026-09-07': 'Labor Day',
  '2026-11-26': 'Thanksgiving',
  '2026-12-25': 'Noël',
  // 2027
  '2027-01-01': 'Jour de l’an',
  '2027-01-18': 'Martin Luther King Day',
  '2027-02-15': 'Presidents’ Day',
  '2027-03-26': 'Vendredi saint',
  '2027-05-31': 'Memorial Day',
  '2027-06-18': 'Juneteenth',
  '2027-07-05': 'Independence Day',
  '2027-09-06': 'Labor Day',
  '2027-11-25': 'Thanksgiving',
  '2027-12-24': 'Noël',
}

/** Clôtures anticipées : heure de clôture à New York, en minutes (13:00 = 780). */
export const US_MARKET_EARLY_CLOSES: Readonly<Record<string, number>> = {
  '2026-11-27': 13 * 60,
  '2026-12-24': 13 * 60,
  '2027-11-26': 13 * 60,
}

const key = (day: MarketDay) =>
  `${day.y}-${String(day.m).padStart(2, '0')}-${String(day.d).padStart(2, '0')}`

/** Nom du jour férié US, ou null si le marché n'est pas fermé pour un férié ce jour-là. */
export function usHoliday(day: MarketDay): string | null {
  return US_MARKET_HOLIDAYS[key(day)] ?? null
}

/** Heure de clôture anticipée (minutes, heure de New York), ou null pour une clôture normale. */
export function usEarlyClose(day: MarketDay): number | null {
  return US_MARKET_EARLY_CLOSES[key(day)] ?? null
}
