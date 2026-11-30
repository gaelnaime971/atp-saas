import type { Metadata } from 'next'

// La page /login est un composant client : son titre d'onglet passe par ce layout.
export const metadata: Metadata = {
  title: 'Connexion — Alpha Trading Pro',
}

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children
}
