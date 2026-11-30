import type { Metadata } from 'next'
import SiteHeader from '@/components/site/SiteHeader'
import Hero from '@/components/site/Hero'
import HeroVideo from '@/components/site/HeroVideo'
import AgendaBand from '@/components/site/AgendaBand'
import MarchesSection from '@/components/site/MarchesSection'
import PlateformeSection from '@/components/site/PlateformeSection'
import MentalSection from '@/components/site/MentalSection'
import OffreSection from '@/components/site/OffreSection'
import BioSection from '@/components/site/BioSection'
import SeminaireSection from '@/components/site/SeminaireSection'
import FaqSection from '@/components/site/FaqSection'
import FinalCta from '@/components/site/FinalCta'
import SiteFooter from '@/components/site/SiteFooter'
import { siteAgenda } from '@/lib/site/agenda'

// Métadonnées de la page d'accueil seulement (les autres pages gardent celles de la mise en page racine).
// Image de partage : opengraph-image.png et twitter-image.png de ce dossier (1200×630).
const TITLE = 'Alpha Trading Pro — Deviens un meilleur trader'
const DESCRIPTION = "Lives de trading quotidiens, un dashboard qui analyse tes sessions, l'espace Marchés et un vrai travail mental avec une coach en neurosciences. Rejoins ÉLITE PRO."

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, type: 'website', locale: 'fr_FR', siteName: 'Alpha Trading Pro', url: '/' },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION },
}

// Bandeau Agenda : données du Terminal relues au plus toutes les heures.
export const revalidate = 3600

export default async function HomePage() {
  const agenda = await siteAgenda()
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        <HeroVideo />
        <AgendaBand entries={agenda.entries} />
        <MarchesSection />
        <PlateformeSection />
        <MentalSection />
        <OffreSection />
        <BioSection />
        <SeminaireSection />
        <FaqSection />
        <FinalCta />
      </main>
      <SiteFooter usesFred={agenda.usesFred} usesCftc={agenda.usesCftc} />
    </>
  )
}
