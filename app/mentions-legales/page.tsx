import type { Metadata } from 'next'
import Link from 'next/link'
import { Article, Field, LegalCard, LegalPage, inlineLink } from '@/components/legal/LegalPage'
import { CGU_PATH, CGV_PATH, EDITOR, HOST } from '@/lib/legal/editor'

export const metadata: Metadata = {
  title: 'Mentions légales · Alpha Trading Pro',
  description: 'Éditeur, directeur de la publication, contact et hébergeur du site Alpha Trading Pro.',
}

// Page publique (lib/access/public-routes) : lisible sans connexion.
export default function MentionsLegalesPage() {
  const mail = <a href={`mailto:${EDITOR.email}`} style={inlineLink}>{EDITOR.email}</a>
  return (
    <LegalPage
      pill="Informations légales"
      title="Mentions"
      accent="légales"
      intro={<>Conformément à la loi pour la confiance dans l’économie numérique (LCEN) du 21 juin 2004.</>}
    >
      <LegalCard title="Éditeur du site">
        <Field label="Raison sociale">{EDITOR.name}</Field>
        <Field label="Forme juridique">{EDITOR.legalForm}</Field>
        <Field label="SIREN">{EDITOR.siren}</Field>
        <Field label="Siège social">{EDITOR.address}</Field>
        <Field label="Activité">{EDITOR.activity}</Field>
        <Field label="TVA">{EDITOR.vat}</Field>
        <Field label="E-mail de contact">{mail}</Field>
      </LegalCard>

      <LegalCard title="Directeur de la publication">
        <Field label="Directeur de la publication">{EDITOR.director}</Field>
      </LegalCard>

      <LegalCard title="Contact">
        <p style={{ margin: 0 }}>Pour toute question sur le site ou l’espace membre : {mail}.</p>
      </LegalCard>

      <LegalCard title="Hébergeur">
        <Field label="Hébergeur">{HOST.name}</Field>
        <Field label="Adresse">{HOST.address}</Field>
        <Field label="Contact">
          <a href={HOST.contactUrl} target="_blank" rel="noopener noreferrer" style={inlineLink}>vercel.com/contact</a>
        </Field>
      </LegalCard>

      <LegalCard title="Conditions">
        <Article title="Documents contractuels" last>
          <p>
            <Link href={CGV_PATH} style={inlineLink}>Conditions Générales de Vente</Link>
            {' · '}
            <Link href={CGU_PATH} style={inlineLink}>Conditions d’utilisation de l’espace membre</Link>
          </p>
        </Article>
      </LegalCard>
    </LegalPage>
  )
}
