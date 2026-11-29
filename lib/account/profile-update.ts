/**
 * Enregistrement de « Mon compte » (components/dashboard/pages/Compte.tsx).
 *
 * Le membre n'écrit que ces colonnes de sa ligne profiles. Aucune n'est
 * gardée par le déclencheur protect_profile_privileged_columns (garde :
 * profile-update.test.ts). Les colonnes billing_* viennent de la migration
 * 20260331000001_billing_info.sql.
 */

export const MEMBER_PROFILE_COLUMNS = ['full_name', 'billing_company', 'billing_address', 'billing_siren', 'billing_vat'] as const
export type MemberProfileUpdate = Record<(typeof MEMBER_PROFILE_COLUMNS)[number], string | null>

export function buildProfileUpdate(form: {
  firstName: string
  lastName: string
  billingCompany: string
  billingAddress: string
  billingSiren: string
  billingVat: string
}): MemberProfileUpdate {
  return {
    full_name: `${form.firstName.trim()} ${form.lastName.trim()}`.trim(),
    billing_company: form.billingCompany.trim() || null,
    billing_address: form.billingAddress.trim() || null,
    billing_siren: form.billingSiren.trim() || null,
    billing_vat: form.billingVat.trim() || null,
  }
}

export const PROFILE_SAVE_ERROR = 'Enregistrement impossible : tes modifications n’ont pas été prises en compte. Réessaie dans un instant ; si le problème continue, écris-nous.'

/**
 * Message à afficher après l'UPDATE, ou null si une ligne a bien été
 * modifiée. Une erreur Supabase, ou zéro ligne modifiée (règle d'accès),
 * n'est jamais silencieuse.
 */
export function profileSaveError(result: { error: unknown; data: unknown[] | null }): string | null {
  if (result.error) return PROFILE_SAVE_ERROR
  if (!result.data || result.data.length !== 1) return PROFILE_SAVE_ERROR
  return null
}
