/**
 * Enregistrement de « Mon compte » (components/dashboard/pages/Compte.tsx).
 *
 * Le membre n'écrit que ces colonnes de sa ligne profiles. Aucune n'est
 * gardée par le déclencheur protect_profile_privileged_columns (garde :
 * profile-update.test.ts). Colonnes : billing_* (migration
 * 20260331000001_billing_info.sql), experience et main_instrument
 * (20261129000001_profiles_trading_preferences.sql).
 */

export const MEMBER_PROFILE_COLUMNS = [
  'full_name', 'billing_company', 'billing_address', 'billing_siren', 'billing_vat',
  'experience', 'main_instrument',
] as const
export type MemberProfileUpdate = Record<(typeof MEMBER_PROFILE_COLUMNS)[number], string | null>

/** Expérience : code stocké → libellé affiché. */
export const EXPERIENCE_OPTIONS = [
  { value: 'debutant', label: 'Debutant (< 1 an)' },
  { value: 'intermediaire', label: 'Intermediaire (1-3 ans)' },
  { value: 'avance', label: 'Avance (3-5 ans)' },
  { value: 'expert', label: 'Expert (5+ ans)' },
] as const

/** Instrument principal : code stocké → libellé affiché. */
export const INSTRUMENT_OPTIONS = [
  { value: 'ES', label: 'ES (S&P 500)' },
  { value: 'NQ', label: 'NQ (Nasdaq)' },
  { value: 'DAX', label: 'DAX' },
  { value: 'YM', label: 'YM (Dow)' },
] as const

/** Code connu, sinon '' (non renseigné). */
export function knownOption(options: readonly { value: string }[], value: string | null | undefined): string {
  return options.some(o => o.value === value) ? (value as string) : ''
}

export function buildProfileUpdate(form: {
  firstName: string
  lastName: string
  billingCompany: string
  billingAddress: string
  billingSiren: string
  billingVat: string
  experience: string
  mainInstrument: string
}): MemberProfileUpdate {
  return {
    full_name: `${form.firstName.trim()} ${form.lastName.trim()}`.trim(),
    billing_company: form.billingCompany.trim() || null,
    billing_address: form.billingAddress.trim() || null,
    billing_siren: form.billingSiren.trim() || null,
    billing_vat: form.billingVat.trim() || null,
    experience: knownOption(EXPERIENCE_OPTIONS, form.experience) || null,
    main_instrument: knownOption(INSTRUMENT_OPTIONS, form.mainInstrument) || null,
  }
}

export const PROFILE_SAVE_ERROR = 'Enregistrement impossible : tes modifications n’ont pas été prises en compte. Réessaie dans un instant ; si le problème continue, écris-nous.'

/**
 * Vrai si l'UPDATE a échoué : erreur Supabase, ou nombre de lignes
 * modifiées différent de 1 (règle d'accès, ligne absente). Demander la
 * ligne modifiée avec .select('id') pour que `data` soit renseigné.
 */
export function updateFailed(result: { error: unknown; data: unknown[] | null }): boolean {
  return !!result.error || !result.data || result.data.length !== 1
}

/** Message à afficher après l'UPDATE, ou null si une ligne a bien été modifiée. */
export function profileSaveError(result: { error: unknown; data: unknown[] | null }): string | null {
  return updateFailed(result) ? PROFILE_SAVE_ERROR : null
}
