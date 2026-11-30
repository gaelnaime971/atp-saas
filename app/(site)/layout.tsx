import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { JetBrains_Mono } from 'next/font/google'
import './site.css'

// Page d'accueil publique : JetBrains Mono chargée ici seulement ; Outfit
// vient de la mise en page racine (--font-outfit).
const mono = JetBrains_Mono({
  variable: '--font-site-mono',
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
})

// URL absolue des images de partage (opengraph-image, twitter-image) de la page d'accueil.
export const metadata: Metadata = { metadataBase: new URL('https://www.alphatradingpro-coaching.fr') }

export default function SiteLayout({ children }: { children: ReactNode }) {
  return <div id="top" className={`site-root ${mono.variable}`}>{children}</div>
}
