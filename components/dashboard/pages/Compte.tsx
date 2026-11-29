'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import AvatarUpload from '@/components/ui/AvatarUpload'
import TimeZoneSettings from '@/components/time/TimeZoneSettings'
import type { Profile } from '@/lib/types'
import {
  EXPERIENCE_OPTIONS, INSTRUMENT_OPTIONS, PROFILE_SAVE_ERROR, buildProfileUpdate, knownOption, profileSaveError,
} from '@/lib/account/profile-update'

/**
 * Interrupteurs de notification (rappel checklist, rappel saisie, messages) :
 * état local seulement, aucune notification n'est envoyée. Masqués jusqu'à
 * ce qu'une vraie fonction existe ; passer à true pour les réafficher.
 * Suivi : docs/SUIVI.md.
 */
const SHOW_NOTIFICATION_SETTINGS = false

export default function Compte() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  // Codes stockés (profiles.experience / main_instrument) ; '' = non renseigné.
  const [experience, setExperience] = useState('')
  const [instrument, setInstrument] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  // Billing
  const [billingCompany, setBillingCompany] = useState('')
  const [billingAddress, setBillingAddress] = useState('')
  const [billingSiren, setBillingSiren] = useState('')
  const [billingVat, setBillingVat] = useState('')

  // Whop (read-only for user)
  const [whopLink, setWhopLink] = useState('')
  const [whopEmail, setWhopEmail] = useState('')

  // Notification toggles (local state only)
  const [notifChecklist, setNotifChecklist] = useState(true)
  const [notifSaisie, setNotifSaisie] = useState(true)
  const [notifMessages, setNotifMessages] = useState(true)

  // Reset
  const [resetInput, setResetInput] = useState('')

  // Client stable entre deux rendus (dépendance de l'effet ci-dessous).
  const [supabase] = useState(createClient)

  useEffect(() => {
    async function fetchProfile() {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return

        setEmail(user.email ?? '')

        const { data: prof } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single()

        if (prof) {
          const p = prof as Profile & {
            billing_company?: string | null
            billing_address?: string | null
            billing_siren?: string | null
            billing_vat?: string | null
            whop_link?: string | null
            whop_email?: string | null
            experience?: string | null
            main_instrument?: string | null
          }
          setProfile(p)
          setAvatarUrl(p.avatar_url)
          const parts = (p.full_name ?? '').split(' ')
          setFirstName(parts[0] ?? '')
          setLastName(parts.slice(1).join(' '))
          setBillingCompany(p.billing_company ?? '')
          setBillingAddress(p.billing_address ?? '')
          setBillingSiren(p.billing_siren ?? '')
          setBillingVat(p.billing_vat ?? '')
          setWhopLink(p.whop_link ?? '')
          setWhopEmail(p.whop_email ?? '')
          setExperience(knownOption(EXPERIENCE_OPTIONS, p.experience))
          setInstrument(knownOption(INSTRUMENT_OPTIONS, p.main_instrument))
        }
      } catch (err) {
        console.error('Compte fetch error:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchProfile()
  }, [supabase])

  async function handleSave() {
    if (!profile) return
    setSaving(true)
    setSaveSuccess(false)
    setSaveError(null)

    try {
      // .select('id') : on vérifie qu'une ligne a bien été modifiée.
      const { data, error } = await supabase
        .from('profiles')
        .update(buildProfileUpdate({ firstName, lastName, billingCompany, billingAddress, billingSiren, billingVat, experience, mainInstrument: instrument }))
        .eq('id', profile.id)
        .select('id')

      const message = profileSaveError({ error, data })
      if (message) {
        if (error) console.error('Save profile error:', error.code, error.message)
        setSaveError(message)
      } else {
        setSaveSuccess(true)
        setTimeout(() => setSaveSuccess(false), 3000)
      }
    } catch (err) {
      console.error('Save profile error:', err)
      setSaveError(PROFILE_SAVE_ERROR)
    } finally {
      setSaving(false)
    }
  }

  async function handleReset() {
    if (resetInput.trim() !== 'RESET ATP') return
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '8px 12px',
    background: 'var(--bg2, var(--color-surface-2))',
    border: '1px solid var(--border, rgba(255,255,255,0.07))',
    borderRadius: 8,
    color: 'var(--text)',
    fontSize: 13,
    outline: 'none',
  }

  const selectStyle: React.CSSProperties = {
    ...inputStyle,
    appearance: 'none' as const,
    backgroundImage: `url("data:image/svg+xml,%3Csvg width='10' height='6' viewBox='0 0 10 6' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1L5 5L9 1' stroke='%236b7280' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")`,
    backgroundRepeat: 'no-repeat',
    backgroundPosition: 'right 12px center',
    paddingRight: 32,
  }

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: 12,
    fontWeight: 500,
    color: 'var(--text2)',
    marginBottom: 6,
  }

  const formGroupStyle: React.CSSProperties = {
    marginBottom: 14,
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', color: 'var(--text2)' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 18, marginBottom: 8 }}>Chargement...</div>
        </div>
      </div>
    )
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(400px, 100%), 1fr))', gap: 16 }}>
      {/* Left: Profil */}
      <Card>
        <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 16px 0', textTransform: 'uppercase', letterSpacing: '0.06em', paddingBottom: 12, borderBottom: '1px solid var(--border, rgba(255,255,255,0.07))' }}>
          Profil
        </h2>

        {profile && (
          <div style={{ ...formGroupStyle, display: 'flex', justifyContent: 'center' }}>
            <AvatarUpload
              userId={profile.id}
              currentUrl={avatarUrl}
              name={profile.full_name}
              size={80}
              onUploaded={(url) => setAvatarUrl(url)}
            />
          </div>
        )}

        <div style={formGroupStyle}>
          <label style={labelStyle}>Prenom</label>
          <input type="text" value={firstName} onChange={e => setFirstName(e.target.value)} style={inputStyle} />
        </div>

        <div style={formGroupStyle}>
          <label style={labelStyle}>Nom</label>
          <input type="text" value={lastName} onChange={e => setLastName(e.target.value)} style={inputStyle} />
        </div>

        <div style={formGroupStyle}>
          <label style={labelStyle}>Email</label>
          <input type="email" value={email} readOnly style={{ ...inputStyle, opacity: 0.5, cursor: 'not-allowed' }} />
        </div>

        <div style={formGroupStyle}>
          <label style={labelStyle}>Experience</label>
          <select value={experience} onChange={e => setExperience(e.target.value)} style={selectStyle}>
            <option value="">Non renseigné</option>
            {EXPERIENCE_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>

        <div style={formGroupStyle}>
          <label style={labelStyle}>Instrument principal</label>
          <select value={instrument} onChange={e => setInstrument(e.target.value)} style={selectStyle}>
            <option value="">Non renseigné</option>
            {INSTRUMENT_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>

        <Button variant="primary" onClick={handleSave} loading={saving}>
          {saveSuccess ? 'Profil mis a jour' : 'Enregistrer'}
        </Button>
        {saveError && (
          <p role="alert" style={{ fontSize: 12, color: 'var(--color-loss)', margin: '10px 0 0 0', lineHeight: 1.5 }}>{saveError}</p>
        )}
      </Card>

      {/* Right side */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Fuseau horaire (ancre #fuseau, lien « Ton heure » de Marchés) */}
        <TimeZoneSettings />

        {/* Notifications : masquées tant qu'aucune notification n'est envoyée
            (SHOW_NOTIFICATION_SETTINGS, docs/SUIVI.md). Code conservé. */}
        {SHOW_NOTIFICATION_SETTINGS && (
        <Card>
          <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 16px 0', textTransform: 'uppercase', letterSpacing: '0.06em', paddingBottom: 12, borderBottom: '1px solid var(--border, rgba(255,255,255,0.07))' }}>
            Notifications
          </h2>

          {[
            { label: 'Rappel checklist pre-open', value: notifChecklist, setter: setNotifChecklist },
            { label: 'Rappel saisie session', value: notifSaisie, setter: setNotifSaisie },
            { label: 'Messages de Gael', value: notifMessages, setter: setNotifMessages },
          ].map((notif, i, arr) => (
            <div
              key={notif.label}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 0',
                borderBottom: i < arr.length - 1 ? '1px solid var(--border, rgba(255,255,255,0.07))' : 'none',
              }}
            >
              <span style={{ fontSize: 12, color: 'var(--text2)' }}>{notif.label}</span>
              <label style={{ position: 'relative', display: 'inline-block', width: 40, height: 22, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={notif.value}
                  onChange={e => notif.setter(e.target.checked)}
                  style={{ opacity: 0, width: 0, height: 0, position: 'absolute' }}
                />
                <span style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  background: notif.value ? 'var(--green, var(--color-profit))' : 'var(--bg3, var(--color-surface-3))',
                  borderRadius: 22,
                  transition: 'background 0.2s',
                }}>
                  <span style={{
                    position: 'absolute',
                    top: 3,
                    left: notif.value ? 21 : 3,
                    width: 16,
                    height: 16,
                    background: '#fff',
                    borderRadius: '50%',
                    transition: 'left 0.2s',
                  }} />
                </span>
              </label>
            </div>
          ))}
        </Card>
        )}

        {/* Accès Whop */}
        {(whopEmail || whopLink) && (
          <Card>
            <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 16px 0', textTransform: 'uppercase', letterSpacing: '0.06em', paddingBottom: 12, borderBottom: '1px solid var(--border, rgba(255,255,255,0.07))' }}>
              Accès Whop
            </h2>
            <p style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 14, lineHeight: 1.5 }}>
              Tes accès Whop dédiés, configurés par ton coach. Garde ces informations confidentielles.
            </p>

            {whopEmail && (
              <div style={formGroupStyle}>
                <label style={labelStyle}>Email d&apos;accès Whop</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input type="text" value={whopEmail} readOnly style={{ ...inputStyle, cursor: 'text', userSelect: 'all' }} />
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(whopEmail)}
                    style={{ padding: '0 14px', borderRadius: 8, background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text3)', fontSize: 12, cursor: 'pointer' }}
                  >
                    Copier
                  </button>
                </div>
              </div>
            )}

            {whopLink && (
              <div style={formGroupStyle}>
                <label style={labelStyle}>Lien Whop dédié</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input type="text" value={whopLink} readOnly style={{ ...inputStyle, cursor: 'text', userSelect: 'all' }} />
                  <a
                    href={whopLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ padding: '0 14px', borderRadius: 8, background: 'var(--color-accent)', color: 'var(--color-surface-0)', fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', textDecoration: 'none' }}
                  >
                    Ouvrir →
                  </a>
                </div>
              </div>
            )}
          </Card>
        )}

        {/* Facturation */}
        <Card>
          <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', margin: '0 0 16px 0', textTransform: 'uppercase', letterSpacing: '0.06em', paddingBottom: 12, borderBottom: '1px solid var(--border, rgba(255,255,255,0.07))' }}>
            Informations de facturation
          </h2>
          <p style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 14, lineHeight: 1.5 }}>
            Si vous payez via une société, renseignez les informations ci-dessous. Elles apparaîtront sur vos factures.
          </p>

          <div style={formGroupStyle}>
            <label style={labelStyle}>Nom de la société</label>
            <input type="text" value={billingCompany} onChange={e => setBillingCompany(e.target.value)} placeholder="ex: Ma Société SAS" style={inputStyle} />
          </div>

          <div style={formGroupStyle}>
            <label style={labelStyle}>Adresse</label>
            <input type="text" value={billingAddress} onChange={e => setBillingAddress(e.target.value)} placeholder="ex: 12 rue de Paris, 75001 Paris" style={inputStyle} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, ...formGroupStyle }}>
            <div>
              <label style={labelStyle}>SIREN / SIRET</label>
              <input type="text" value={billingSiren} onChange={e => setBillingSiren(e.target.value)} placeholder="ex: 123456789" style={inputStyle} />
            </div>
            <div>
              <label style={labelStyle}>N° TVA intracommunautaire</label>
              <input type="text" value={billingVat} onChange={e => setBillingVat(e.target.value)} placeholder="ex: FR12345678901" style={inputStyle} />
            </div>
          </div>

          <Button variant="primary" onClick={handleSave} loading={saving}>
            {saveSuccess ? 'Sauvegardé' : 'Enregistrer'}
          </Button>
          {saveError && (
            <p role="alert" style={{ fontSize: 12, color: 'var(--color-loss)', margin: '10px 0 0 0', lineHeight: 1.5 }}>{saveError}</p>
          )}
        </Card>

        {/* Zone danger */}
        <Card>
          <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--red, var(--color-loss))', margin: '0 0 16px 0', textTransform: 'uppercase', letterSpacing: '0.06em', paddingBottom: 12, borderBottom: '1px solid var(--border, rgba(255,255,255,0.07))' }}>
            Zone danger
          </h2>
          <div style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 12, lineHeight: 1.6 }}>
            Reinitialiser toutes les donnees locales du dashboard. Cette action est irreversible.
          </div>
          <div style={formGroupStyle}>
            <label style={labelStyle}>Confirmer en tapant &quot;RESET ATP&quot;</label>
            <input
              type="text"
              value={resetInput}
              onChange={e => setResetInput(e.target.value)}
              placeholder="RESET ATP"
              style={inputStyle}
            />
          </div>
          <Button
            variant="danger"
            onClick={handleReset}
            disabled={resetInput.trim() !== 'RESET ATP'}
          >
            Reinitialiser
          </Button>
        </Card>
      </div>
    </div>
  )
}
