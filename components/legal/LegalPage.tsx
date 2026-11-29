import type { CSSProperties, ReactNode } from 'react'
import Link from 'next/link'
import { CGU_PATH, CGV_PATH, EDITOR, LEGAL_NOTICE_PATH } from '@/lib/legal/editor'

/**
 * Gabarit des pages légales publiques (/cgu, /mentions-legales) : même
 * mise en page que les CGV de /paiement (colonne centrée, logo, pastille,
 * titre, cartes de sections, pied « © Omega Investment »), en tokens.
 */

const G = 'var(--color-profit)'

export const strong: CSSProperties = { color: 'var(--color-text-1)', fontWeight: 600 }
export const inlineLink: CSSProperties = { color: G, textDecoration: 'underline' }

export function LegalPage({ pill, title, accent, intro, children }: {
  pill: string
  title: string
  accent?: string
  intro?: ReactNode
  children: ReactNode
}) {
  return (
    <div style={{ background: 'var(--color-surface-0)', color: 'var(--color-text-1)', minHeight: '100vh', fontFamily: 'var(--font-display)' }}>
      <div style={{ maxWidth: 760, margin: '0 auto', padding: 'clamp(36px, 8vw, 60px) clamp(16px, 4vw, 24px) 80px' }}>
        <nav style={{ display: 'flex', justifyContent: 'center', paddingBottom: 40 }}>
          <Link href="/" aria-label="Accueil Alpha Trading Pro">
            {/* eslint-disable-next-line @next/next/no-img-element -- même logo que /paiement */}
            <img src="/logo-atp.png" alt="ATP" style={{ height: 32 }} />
          </Link>
        </nav>

        <header style={{ textAlign: 'center', marginBottom: 36 }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8, padding: '7px 18px', borderRadius: 'var(--radius-full)',
            background: 'rgba(var(--color-profit-rgb), 0.08)', border: '1px solid rgba(var(--color-profit-rgb), 0.18)',
            fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: G, marginBottom: 20,
          }}>
            <span aria-hidden style={{ width: 6, height: 6, borderRadius: '50%', background: G }} />
            {pill}
          </div>
          <h1 style={{ fontSize: 'clamp(28px, 5vw, 40px)', fontWeight: 800, lineHeight: 1.15, letterSpacing: '-0.02em', margin: '0 0 14px' }}>
            {title}{accent && <> <span style={{ color: G }}>{accent}</span></>}
          </h1>
          {intro && <div style={{ fontSize: 15, color: 'var(--color-text-2)', lineHeight: 1.7, maxWidth: 560, margin: '0 auto' }}>{intro}</div>}
        </header>

        {children}

        <footer style={{ textAlign: 'center', marginTop: 40, paddingTop: 24, borderTop: '1px solid var(--color-border-subtle)', fontSize: 11, color: 'var(--color-text-3)', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span>© 2026 {EDITOR.name} · SIREN {EDITOR.siren} · Le Moule, Guadeloupe</span>
          <span style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 14 }}>
            <Link href={CGV_PATH} style={{ color: 'var(--color-text-3)' }}>CGV</Link>
            <Link href={CGU_PATH} style={{ color: 'var(--color-text-3)' }}>Conditions d’utilisation</Link>
            <Link href={LEGAL_NOTICE_PATH} style={{ color: 'var(--color-text-3)' }}>Mentions légales</Link>
          </span>
        </footer>
      </div>
    </div>
  )
}

/** Carte de section, comme les sections ouvertes des CGV de /paiement. */
export function LegalCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={{ background: 'var(--color-surface-1)', border: '1px solid var(--color-border-subtle)', borderRadius: 14, marginBottom: 12, overflow: 'hidden' }}>
      <h2 style={{ padding: '20px 24px', margin: 0, fontSize: 14, fontWeight: 700, letterSpacing: '0.06em', color: 'var(--color-text-1)' }}>{title}</h2>
      <div style={{ padding: '18px 24px 24px', borderTop: '1px solid var(--color-border-subtle)', fontSize: 14, lineHeight: 1.75, color: 'var(--color-text-2)' }}>
        {children}
      </div>
    </section>
  )
}

/** Article numéroté d'une carte (titre vert, comme « 1. Description du service »). */
export function Article({ title, children, last = false }: { title: string; children: ReactNode; last?: boolean }) {
  return (
    <div style={{ marginBottom: last ? 0 : 18 }}>
      <h3 style={{ color: G, fontWeight: 700, margin: '0 0 8px', fontSize: 13, letterSpacing: '0.04em' }}>{title}</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{children}</div>
    </div>
  )
}

/** Ligne « libellé · valeur », comme les mentions légales de /paiement. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row" style={{ gap: 4, columnGap: 12, padding: '8px 0', borderBottom: '1px solid var(--color-border-subtle)' }}>
      <div style={{ minWidth: 200, fontSize: 11, fontWeight: 600, color: 'var(--color-text-3)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>{label}</div>
      <div style={{ flex: 1, fontSize: 14, color: 'var(--color-text-1)' }}>{children}</div>
    </div>
  )
}
