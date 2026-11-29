import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  EXPERIENCE_OPTIONS, INSTRUMENT_OPTIONS, MEMBER_PROFILE_COLUMNS, PROFILE_SAVE_ERROR, buildProfileUpdate, knownOption, profileSaveError, updateFailed,
} from './profile-update'

// « Mon compte » : le membre ne modifie que des colonnes non protégées,
// et le déclencheur protect_profile_privileged_columns (dernière version
// dans les migrations) garde toujours les colonnes réservées à l'admin.

const DIR = path.resolve(__dirname, '../../supabase/migrations')
const files = readdirSync(DIR).filter(f => f.endsWith('.sql')).sort()
const sqlOf = (f: string) => readFileSync(path.join(DIR, f), 'utf8')

const triggerFile = files.filter(f => sqlOf(f).includes('FUNCTION public.protect_profile_privileged_columns')).at(-1)!
const triggerSql = sqlOf(triggerFile)
const guarded = [...triggerSql.matchAll(/new\.(\w+) IS DISTINCT FROM old\.\1/g)].map(m => m[1])

const PRIVILEGED = [
  'role', 'email', 'whop_subscription_active', 'whop_user_id', 'whop_email', 'whop_link',
  'plan_type', 'propfirm_name', 'admin_observations', 'manual_access', 'manual_access_until',
]
// Autres écritures d'un membre sur sa ligne (fuseau, avatar, accueil, contrat).
const OTHER_MEMBER_WRITES = ['timezone', 'avatar_url', 'onboarded', 'contract_signed_at', 'contract_signed_name']

const form = {
  firstName: ' Jean ', lastName: ' Test ', billingCompany: '', billingAddress: ' 1 rue X ', billingSiren: '', billingVat: '',
  experience: 'avance', mainInstrument: 'NQ',
}

describe('Mon compte : colonnes écrites par le membre', () => {
  it('la charge utile ne contient que les colonnes prévues', () => {
    const p = buildProfileUpdate(form)
    expect(Object.keys(p).sort()).toEqual([...MEMBER_PROFILE_COLUMNS].sort())
    expect(p).toEqual({
      full_name: 'Jean Test', billing_company: null, billing_address: '1 rue X', billing_siren: null, billing_vat: null,
      experience: 'avance', main_instrument: 'NQ',
    })
  })
  it('expérience et instrument : codes connus seulement, sinon non renseigné (NULL)', () => {
    expect(buildProfileUpdate({ ...form, experience: '', mainInstrument: '' })).toMatchObject({ experience: null, main_instrument: null })
    expect(buildProfileUpdate({ ...form, experience: 'Expert (5+ ans)', mainInstrument: 'NQ (Nasdaq)' })).toMatchObject({ experience: null, main_instrument: null })
    expect(knownOption(EXPERIENCE_OPTIONS, 'expert')).toBe('expert')
    expect(knownOption(INSTRUMENT_OPTIONS, null)).toBe('')
  })
  it('aucune colonne écrite par un membre n’est protégée (sinon l’UPDATE serait refusé)', () => {
    expect(MEMBER_PROFILE_COLUMNS.filter(c => guarded.includes(c))).toEqual([])
    expect(OTHER_MEMBER_WRITES.filter(c => guarded.includes(c))).toEqual([])
  })
  it('chaque colonne écrite existe dans une migration', () => {
    const all = files.map(sqlOf).join('\n')
    for (const c of [...MEMBER_PROFILE_COLUMNS, ...OTHER_MEMBER_WRITES]) {
      expect(all, c).toMatch(new RegExp(`(ADD COLUMN IF NOT EXISTS|add column if not exists) ${c}\\b|^\\s+${c} \\w+`, 'm'))
    }
  })
})

describe('déclencheur protect_profile_privileged_columns (dernière version)', () => {
  it('garde toujours toutes les colonnes réservées', () => {
    expect(PRIVILEGED.filter(c => !guarded.includes(c))).toEqual([])
  })
  it('refuse la modification par un membre connecté non admin', () => {
    expect(triggerSql).toMatch(/IF coalesce\(auth\.role\(\), ''\) <> 'authenticated' OR public\.is_admin\(\) THEN\s+RETURN new;/)
    expect(triggerSql).toMatch(/RAISE EXCEPTION 'Modification réservée à l''administrateur'\s+USING ERRCODE = '42501'/)
    expect(triggerSql).toMatch(/BEFORE UPDATE ON public\.profiles/)
  })
})

// Toutes les écritures d'un membre sur sa ligne profiles hors contrat :
// nom et réglages, avatar, écran de bienvenue, fuseau horaire.
const MEMBER_WRITERS = [
  'components/dashboard/pages/Compte.tsx',
  'components/ui/AvatarUpload.tsx',
  'components/dashboard/WelcomeModal.tsx',
  'components/time/MemberTimeZone.tsx',
]

describe('écritures du membre : erreur et « zéro ligne » toujours détectées', () => {
  for (const f of MEMBER_WRITERS) {
    it(f, () => {
      const src = readFileSync(path.resolve(__dirname, '../..', f), 'utf8')
      const updates = [...src.matchAll(/from\('profiles'\)\s*\.update\(/g)].length
      const checked = [...src.matchAll(/\.update\([^)]*\)[\s\S]{0,160}?\.select\('id'\)/g)].length
      expect(updates, 'au moins une écriture').toBeGreaterThan(0)
      expect(checked, 'chaque UPDATE demande la ligne modifiée').toBe(updates)
      expect(src).toMatch(/updateFailed\(|profileSaveError\(/)
    })
  }
})

describe('Mon compte : jamais d’échec silencieux', () => {
  it('erreur Supabase (ex. colonne absente, PGRST204) → message', () => {
    expect(profileSaveError({ error: { code: 'PGRST204' }, data: null })).toBe(PROFILE_SAVE_ERROR)
  })
  it('aucune ligne modifiée (règle d’accès) → message', () => {
    expect(profileSaveError({ error: null, data: [] })).toBe(PROFILE_SAVE_ERROR)
    expect(profileSaveError({ error: null, data: null })).toBe(PROFILE_SAVE_ERROR)
  })
  it('une ligne modifiée → pas de message', () => {
    expect(profileSaveError({ error: null, data: [{ id: 'x' }] })).toBeNull()
  })
  it('updateFailed : erreur, aucune ligne ou plusieurs lignes', () => {
    expect(updateFailed({ error: { code: '42501' }, data: null })).toBe(true)
    expect(updateFailed({ error: null, data: [] })).toBe(true)
    expect(updateFailed({ error: null, data: [{ id: 'a' }, { id: 'b' }] })).toBe(true)
    expect(updateFailed({ error: null, data: [{ id: 'a' }] })).toBe(false)
  })
})
