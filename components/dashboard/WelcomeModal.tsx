'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Modal from '@/components/ui/Modal'
import { updateFailed } from '@/lib/account/profile-update'

interface WelcomeModalProps {
  userId: string
  firstName: string
  onClose: () => void
}

const steps = [
  {
    icon: '👤',
    title: 'Complete ton profil',
    desc: 'Ajoute ta photo de profil et tes informations dans l\'onglet "Mon compte" pour personnaliser ton espace.',
  },
  {
    icon: '📊',
    title: 'Saisis ta première session',
    desc: 'Commence à logger tes sessions de trading pour suivre ta progression et tes performances en temps réel.',
  },
  {
    icon: '💬',
    title: 'Chat exclusif avec Gaël',
    desc: 'Tu as accès à une messagerie privée et sécurisée avec Gaël, accessible via la bulle verte en bas à droite. N\'hésite pas à poser tes questions !',
  },
  {
    icon: '✅',
    title: 'Checklist & Journal',
    desc: 'Utilise la checklist pré-open avant chaque session et tiens ton journal de trading pour ancrer les bonnes habitudes.',
  },
  {
    icon: '⚙️',
    title: 'Paramètre ton compte',
    desc: 'Configure ton instrument principal et ton expérience dans "Mon compte" pour une expérience adaptée.',
  },
]

export default function WelcomeModal({ userId, firstName, onClose }: WelcomeModalProps) {
  const [closing, setClosing] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  async function handleClose() {
    // Après un échec déjà affiché, le membre peut fermer quand même.
    if (saveError) { onClose(); return }
    setClosing(true)
    const supabase = createClient()
    const result = await supabase.from('profiles').update({ onboarded: true }).eq('id', userId).select('id')
    if (updateFailed(result)) {
      if (result.error) console.error('Welcome onboarded error:', result.error.code, result.error.message)
      setSaveError('Ton choix n’a pas pu être enregistré : cet écran pourra réapparaître à ta prochaine visite.')
      setClosing(false)
      return
    }
    onClose()
  }

  return (
    <Modal
      open
      onClose={handleClose}
      size="md"
      dismissible={!closing}
      showCloseButton={false}
    >
        {/* Header */}
        <div
          style={{
            padding: '28px 28px 20px',
            textAlign: 'center',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              background: 'rgba(var(--color-profit-rgb), 0.1)',
              border: '2px solid rgba(var(--color-profit-rgb), 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 26,
              margin: '0 auto 16px',
            }}
          >
            🎉
          </div>
          <h2
            style={{
              fontSize: 22,
              fontWeight: 700,
              color: 'var(--text)',
              margin: '0 0 8px',
            }}
          >
            Bienvenue {firstName} !
          </h2>
          <p
            style={{
              fontSize: 14,
              color: 'var(--text2)',
              lineHeight: 1.6,
              margin: 0,
            }}
          >
            Félicitations pour cet engagement dans ton coaching trading avec ATP.
            Tu fais partie d&apos;une communauté de traders déterminés à progresser.
            Voici quelques étapes pour bien démarrer :
          </p>
        </div>

        {/* Steps */}
        <div style={{ padding: '20px 28px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {steps.map((step, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  gap: 14,
                  padding: '14px 16px',
                  background: 'var(--bg3)',
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                }}
              >
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 8,
                    background: 'rgba(var(--color-profit-rgb), 0.08)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 18,
                    flexShrink: 0,
                  }}
                >
                  {step.icon}
                </div>
                <div>
                  <p
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      color: 'var(--text)',
                      margin: '0 0 4px',
                    }}
                  >
                    {step.title}
                  </p>
                  <p
                    style={{
                      fontSize: 12,
                      color: 'var(--text2)',
                      lineHeight: 1.5,
                      margin: 0,
                    }}
                  >
                    {step.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '16px 28px 24px',
            textAlign: 'center',
          }}
        >
          <button
            onClick={handleClose}
            disabled={closing}
            style={{
              background: 'var(--color-accent)',
              color: 'var(--color-surface-0)',
              border: 'none',
              borderRadius: 10,
              padding: '12px 32px',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'opacity 0.2s',
              opacity: closing ? 0.6 : 1,
            }}
          >
            C&apos;est parti ! 🚀
          </button>
          {saveError && (
            <p role="alert" style={{ fontSize: 12, color: 'var(--color-loss)', margin: '10px 0 0 0', lineHeight: 1.5 }}>{saveError}</p>
          )}
          <p
            style={{
              fontSize: 11,
              color: 'var(--text3)',
              marginTop: 12,
            }}
          >
            Ce message ne s&apos;affichera qu&apos;une seule fois
          </p>
        </div>
    </Modal>
  )
}
