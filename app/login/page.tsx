'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { WHOP_URL } from '@/components/site/ui'
import LoginChart from '@/components/login/LoginChart'
import { MarketClocks, UsMarketBadge } from '@/components/login/MarketStatus'
import s from './login.module.css'

/** Lien d'abonnement : la variable d'environnement si elle est définie, sinon le lien Whop de la page d'accueil. */
const JOIN_URL = process.env.NEXT_PUBLIC_WHOP_CHECKOUT_URL || WHOP_URL

const PLAN = [
  { key: 'Setup', value: 'Retest de zone', delay: s.p1 },
  { key: 'Risque', value: '0,3 % par trade', delay: s.p2 },
  { key: 'Objectif', value: '2R', delay: s.p3 },
  { key: 'Annonces', value: 'à plat ±15 min', delay: s.p4 },
]

/** Carte « Plan du jour » : contenu statique de la maquette. */
function PlanCard() {
  return (
    <div className={s.plan}>
      <div className={s.planHead}>
        <span className={s.planTitle}>PLAN DU JOUR</span>
        <span className={s.planOk}>Validé</span>
      </div>
      <ul className={s.planList}>
        {PLAN.map(p => (
          <li key={p.key} className={s.planRow}>
            <span aria-hidden="true" className={`${s.check} ${p.delay}`}>
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--color-accent)' }}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            </span>
            <span className={s.planKey}>{p.key}</span>
            <span className={s.planVal}>{p.value}</span>
          </li>
        ))}
      </ul>
      <div className={s.routine}>
        <div className={s.routineRow}><span>Routine pré-marché</span><span>5/5</span></div>
        <div className={s.bar}><div className={s.barFill} /></div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showEmailForm, setShowEmailForm] = useState(false)
  const router = useRouter()
  const supabase = createClient()
  const emailInputRef = useRef<HTMLInputElement>(null)

  // À l'ouverture du formulaire email, le curseur va dans le champ Email.
  useEffect(() => {
    if (showEmailForm) emailInputRef.current?.focus()
  }, [showEmailForm])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    const { error } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
      setError('Email ou mot de passe incorrect.')
      setLoading(false)
      return
    }

    router.push('/dashboard')
    router.refresh()
  }

  return (
    <div className={s.root}>
      {/* ─── Gauche : scène de trading (données fictives) ─── */}
      <section className={s.left} aria-label="Animation de marché">
        <div aria-hidden="true" className={s.halo} />

        <div className={`${s.topRow} ${s.pad}`}>
          <Image src="/logo-atp-white.png" alt="Alpha Trading Pro" width={489} height={107} priority className={s.logo} />
          <UsMarketBadge />
        </div>

        <div className={`${s.head} ${s.pad}`}>
          <p className={`${s.eyebrow} ${s.rise}`}>TERMINAL ATP · ESPACE MEMBRE</p>
          <p className={`${s.hero} ${s.rise} ${s.d1}`}>Le marché attendra.<br /><span className={s.gold}>Ton plan d&apos;abord.</span></p>
          <p className={`${s.sub} ${s.rise} ${s.d2}`}>Routine, journal, espace Marchés&nbsp;: prépare ta session avant d&apos;entrer en position.</p>
        </div>

        <LoginChart overlay={<PlanCard />} />

        <MarketClocks />
      </section>

      {/* ─── Droite : connexion ─── */}
      <main className={s.right}>
        <div className={`${s.backRow} ${s.pad}`}>
          <Link href="/" prefetch={false} className={s.back}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
            Retour au site
          </Link>
        </div>

        <div className={`${s.center} ${s.pad}`}>
          <div className={s.panel}>
            <div className={`${s.intro} ${s.rise} ${s.d2}`}>
              <p className={s.eyebrow}>CONNEXION</p>
              <h1 className={s.title}>Bon retour, trader.</h1>
              <p className={s.lead}>Connecte-toi avec ton compte Whop pour retrouver ton dashboard, ton journal et l&apos;espace Marchés.</p>
            </div>

            {/* CTA PRIMAIRE — Whop OAuth (même route qu'avant) */}
            <div className={`${s.stack} ${s.rise} ${s.d3}`}>
              <a href="/api/auth/whop/start" className={`${s.cta} ${s.btn}`}>
                Accéder à mon espace
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              </a>
              <p className={s.note}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></svg>
                Connexion via ton compte Whop
              </p>
            </div>

            {/* Formulaire email — porte de service */}
            <div className={`${s.stackLoose} ${s.rise} ${s.d4}`}>
              <div className={s.divider}>ou</div>
              <button
                type="button"
                className={`${s.toggle} ${s.btn} ${s.ghost}`}
                aria-expanded={showEmailForm}
                aria-controls="login-email-form"
                onClick={() => setShowEmailForm(v => !v)}
              >
                <span className={s.toggleLabel}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ color: 'var(--color-accent)' }}><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M3.5 6.5l8.5 6.5 8.5-6.5" /></svg>
                  Continuer avec mon email
                </span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`${s.chevron} ${showEmailForm ? s.chevronOpen : ''}`} style={{ color: 'var(--login-text-2)' }}><path d="M6 9l6 6 6-6" /></svg>
              </button>

              {showEmailForm && (
                <form id="login-email-form" onSubmit={handleLogin} className={s.form}>
                  <div className={s.field}>
                    <label htmlFor="login-email" className={s.label}>Email</label>
                    <input
                      ref={emailInputRef}
                      id="login-email"
                      className={s.input}
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      placeholder="toi@exemple.com"
                      autoComplete="email"
                    />
                  </div>
                  <div className={s.field}>
                    <label htmlFor="login-password" className={s.label}>Mot de passe</label>
                    <input
                      id="login-password"
                      className={s.input}
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      placeholder="••••••••"
                      autoComplete="current-password"
                    />
                  </div>

                  {error && <p role="alert" className={s.error}>{error}</p>}

                  <button type="submit" disabled={loading} className={`${s.submit} ${s.btn} ${s.ghost}`}>
                    {loading ? 'Connexion…' : 'Se connecter'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>

        <div className={`${s.foot} ${s.pad}`}>
          <span>Pas encore membre&nbsp;? <a href={JOIN_URL} className={s.join}>Rejoindre ÉLITE PRO →</a></span>
          <span className={s.legal}>
            <Link href="/cgu" prefetch={false}>CGU</Link>
            <Link href="/mentions-legales" prefetch={false}>Mentions légales</Link>
          </span>
        </div>
      </main>
    </div>
  )
}
