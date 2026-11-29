import type { Metadata } from 'next'
import Link from 'next/link'
import { Article, LegalCard, LegalPage, inlineLink, strong } from '@/components/legal/LegalPage'
import { CGV_PATH, CONTRACT_PATH, EDITOR } from '@/lib/legal/editor'
import { FRED_NOTICE, FRED_TERMS_URL } from '@/lib/market/catalog'

export const metadata: Metadata = {
  title: 'Conditions d’utilisation de l’espace membre · Alpha Trading Pro',
  description: 'Conditions d’utilisation de l’espace membre ATP et de l’espace Marchés.',
}

/** Date de la version en vigueur, affichée en tête de page. */
const CGU_VERSION = '30 novembre 2026'

// Page publique (lib/access/public-routes) : lisible sans connexion.
export default function CguPage() {
  const mail = <a href={`mailto:${EDITOR.email}`} style={inlineLink}>{EDITOR.email}</a>
  return (
    <LegalPage
      pill={`Version du ${CGU_VERSION}`}
      title="Conditions d’utilisation de"
      accent="l’espace membre"
      intro={<>Espace membre Alpha Trading Pro, édité par {EDITOR.name}.</>}
    >
      <LegalCard title="Conditions d’utilisation">
        <Article title="1. Objet">
          <p>Les présentes conditions encadrent l’accès à l’espace membre Alpha Trading Pro (ATP) et son utilisation, y compris l’espace Marchés.</p>
          <p>Elles complètent les <Link href={CGV_PATH} style={inlineLink}>Conditions Générales de Vente</Link> et, le cas échéant, le <Link href={CONTRACT_PATH} style={inlineLink}>contrat d’accompagnement</Link> signé par le membre (consultable dans son espace membre).</p>
        </Article>

        <Article title="2. Accès">
          <p>L’espace membre est réservé aux membres dont l’abonnement est actif ou à qui ATP a ouvert un accès.</p>
          <p>Le compte est strictement personnel et les identifiants sont confidentiels : le membre ne les communique à personne.</p>
          <p>En cas de partage de compte, d’extraction automatisée ou de revente de contenus, l’accès peut être suspendu.</p>
        </Article>

        <Article title="3. Nature de l’espace Marchés">
          <p>L’espace Marchés est un outil d’information et d’analyse à visée pédagogique. Il ne constitue <strong style={strong}>ni un conseil en investissement, ni une recommandation personnalisée, ni une incitation à acheter ou à vendre un instrument financier</strong>.</p>
          <p>Chaque membre reste seul responsable de ses décisions.</p>
          <p>Le trading de contrats à terme comporte un <strong style={strong}>risque élevé de perte en capital, qui peut dépasser la mise initiale</strong>.</p>
          <p>Les « fenêtres ATP » sont des règles de discipline propres à la méthode ATP, pas des signaux.</p>
        </Article>

        <Article title="4. Données">
          <p>Les données proviennent principalement de sources publiques officielles (Federal Reserve Bank of St. Louis via FRED®, BLS, BEA, CFTC, BCE, Trésor américain…). Elles sont mises à jour automatiquement une fois par jour, en différé. <strong style={strong}>Aucune cotation n’est fournie en temps réel.</strong></p>
          <p>La saisonnalité est calculée à partir des données historiques publiées par Robert Shiller (université Yale).</p>
          <p>Certaines publications privées (ISM, ADP, S&amp;P Global, PMI de Chicago, Conference Board, Université du Michigan) n’apparaissent qu’avec leur horaire : leurs chiffres, sous licence, ne sont pas affichés.</p>
          <p>Certaines informations (dates de résultats, discours, horaires exceptionnels des marchés) sont saisies à la main et peuvent changer.</p>
          <p>Les indicateurs calculés par ATP (score de sentiment, percentiles COT, saisonnalité) reposent sur des données historiques : les performances passées ne préjugent pas des performances futures.</p>
          <p>ATP ne garantit ni l’exactitude, ni l’exhaustivité, ni la disponibilité continue des données. Avant toute décision, il faut vérifier l’information auprès de la source officielle.</p>
        </Article>

        <Article title="5. Données de tiers">
          <p lang="en"><strong style={strong}>{FRED_NOTICE}</strong></p>
          <p>Traduction : ce produit utilise l’API FRED® mais n’est ni approuvé ni certifié par la Federal Reserve Bank of St. Louis.</p>
          <p>En utilisant l’espace Marchés, le membre accepte d’être lié par les <a href={FRED_TERMS_URL} target="_blank" rel="noopener noreferrer" style={inlineLink}>conditions d’utilisation de l’API FRED®</a>.</p>
          <p>Les données de la Banque centrale européenne (BCE) sont reproduites avec mention de leur source.</p>
        </Article>

        <Article title="6. Propriété intellectuelle">
          <p>Les contenus ATP (textes, indicateurs, méthodes, vidéos, replays, design) sont réservés à l’usage personnel du membre. Toute reproduction ou diffusion, totale ou partielle, est interdite.</p>
        </Article>

        <Article title="7. Responsabilité">
          <p>ATP est tenu à une obligation de moyens.</p>
          <p>ATP n’est responsable ni des pertes de trading, ni des erreurs ou retards des sources tierces, ni des interruptions de service.</p>
        </Article>

        <Article title="8. Données personnelles">
          <p>Les données personnelles du membre sont traitées par {EDITOR.name}, éditeur de l’espace membre, pour gérer son accès et son suivi. Elles ne sont jamais revendues.</p>
          <p>Le membre dispose d’un droit d’accès, de rectification, d’effacement, d’opposition, de limitation du traitement et de portabilité de ses données. Il peut les exercer en écrivant à {mail}.</p>
          <p>Il peut aussi introduire une réclamation auprès de la CNIL (Commission nationale de l’informatique et des libertés), <a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer" style={inlineLink}>www.cnil.fr</a>.</p>
        </Article>

        <Article title="9. Évolution">
          <p>L’espace membre et les présentes conditions peuvent évoluer. La version en vigueur est celle datée en tête de cette page.</p>
        </Article>

        <Article title="10. Droit applicable" last>
          <p>Les présentes conditions sont soumises au droit français. En cas de litige, les parties s’engagent à rechercher une solution amiable. À défaut, le litige sera porté devant les juridictions compétentes du ressort du siège social d’{EDITOR.name}.</p>
        </Article>
      </LegalCard>
    </LegalPage>
  )
}
