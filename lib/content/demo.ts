/**
 * Données de démo de la page « Contenu RS » (maquette-contenu-rs.html).
 * Comptes, chiffres, réels et scripts : fictifs. Un seul fichier, typé
 * comme les futures tables (./types). Les dates sont relatives au jour
 * affiché, pour que la démo reste cohérente (« il y a 3 j », semaine en
 * cours…).
 */

import { dayKeyAt, mondayOf, parseDayKey, shiftDay } from '@/lib/productivity/store'
import { zonedToInstant } from '@/lib/productivity/time'
import type { ContentData, FollowedAccount, MyReel, StudioIdea, WatchReel } from './types'

export function demoContent(now: Date, tz: string): ContentData {
  const today = dayKeyAt(now, tz)
  const monday = mondayOf(today)
  /** Instant d'un jour (décalé de `n` jours) à `hh:mm` dans le fuseau. */
  const at = (base: string, n: number, hh = 18, mm = 0) =>
    zonedToInstant(parseDayKey(shiftDay(base, n)), hh * 60 + mm, tz).toISOString()
  const ago = (n: number, hh = 18) => at(today, -n, hh)

  const accounts: FollowedAccount[] = [
    { id: 'a-mental', handle: '@mental.du.trader', niche: 'Mental', usual_views: 9000, added_at: ago(60) },
    { id: 'a-nqscalp', handle: '@nq.scalper.fr', niche: 'Trading FR', usual_views: 22000, added_at: ago(60) },
    { id: 'a-futures', handle: '@futures.desk.ny', niche: 'Futures US', usual_views: 140000, added_at: ago(60) },
    { id: 'a-smc', handle: '@smc.academy.fr', niche: 'Trading FR', usual_views: 31000, added_at: ago(60) },
    { id: 'a-prop', handle: '@prop.firm.journal', niche: 'Futures US', usual_views: 28000, added_at: ago(60) },
    { id: 'a-formation', handle: '@formation.trading.pro', niche: 'Vente de formation', usual_views: 70000, added_at: ago(60) },
    { id: 'a-closer', handle: '@closer.highticket', niche: 'Vente de formation', usual_views: 40000, added_at: ago(60) },
    { id: 'a-salle', handle: '@la.salle.de.marche', niche: 'Trading FR', usual_views: 60000, added_at: ago(60) },
  ]

  const reel = (
    id: string, account_id: string, hook: string, why: string, views: number, duration_sec: number,
    funnel: WatchReel['funnel'], hook_structure: string, visual: WatchReel['visual'], format_label: string,
    keyword: string | null, daysAgo: number,
  ): WatchReel => ({
    id, account_id, hook, why, views, duration_sec, funnel, hook_structure, visual, format_label, keyword,
    posted_at: ago(daysAgo), permalink: null,
  })
  const reels: WatchReel[] = [
    reel('r-perdre', 'a-mental', 'Tu ne perds pas à cause de ta stratégie.', 'Il contredit ce que le trader croit, en 7 mots et au « tu ». Pas besoin d’image.', 74000, 24, 'TOFU', 'Contre-pied', 'face', 'Face caméra', 'MENTAL', 3),
    reel('r-untrade', 'a-nqscalp', 'J’ai pris 1 seul trade aujourd’hui. Voilà pourquoi.', 'Un chiffre étonnant, puis une promesse d’explication : on reste pour savoir.', 128000, 31, 'MOFU', 'Chiffre + curiosité', 'screen', 'Écran + voix', null, 2),
    reel('r-open', 'a-futures', 'Le seul setup que je trade à l’Open.', '« Le seul » promet de la simplicité, et le graphique est là dès la 1re seconde.', 690000, 28, 'MOFU', 'Promesse simple', 'screen', 'Écran + voix · anglais', 'SETUP', 5),
    reel('r-fvg', 'a-smc', 'Un FVG en 10 secondes.', 'La durée annoncée est courte et vérifiable : le réel est revu en boucle.', 142000, 12, 'TOFU', 'Défi de durée', 'screen', 'Écran', null, 6),
    reel('r-comptes', 'a-prop', 'J’ai grillé 3 comptes avant de comprendre ça.', 'Avouer un échec crée la confiance, et le « ça » appelle la suite.', 118000, 35, 'TOFU', 'Aveu', 'face', 'Face caméra · anglais', null, 4),
    reel('r-eleves', 'a-formation', 'Ce que mes élèves font différemment au bout de 30 jours.', 'La preuve par les élèves, sans montrer un seul gain.', 260000, 45, 'BOFU', 'Preuve', 'face', 'Face caméra + élèves', 'PLAN', 7),
    reel('r-refuse', 'a-closer', 'Pourquoi je refuse 1 candidat sur 2.', 'Il refuse du monde : on a envie d’être de ceux qu’il accepte.', 131000, 29, 'BOFU', 'Rareté', 'face', 'Face caméra', 'APPEL', 3),
    reel('r-stop', 'a-salle', 'Stop suiveur ou stop fixe ? Mon avis honnête.', 'Une question que tout le monde se pose, et la promesse d’un avis tranché.', 170000, 40, 'MOFU', 'Question', 'screen', 'Écran + voix', null, 1),
  ]

  const idea = (x: Omit<StudioIdea, 'version_index' | 'edits' | 'posted_at' | 'result' | 'created_at' | 'source_reel_id'> & Partial<StudioIdea>): StudioIdea => ({
    version_index: 0, edits: {}, posted_at: null, result: null, created_at: ago(10), source_reel_id: null, ...x,
  })
  const ideas: StudioIdea[] = [
    idea({
      id: 'i-etat', source_handle: '@mental.du.trader', source_alpha: 8.2, source_hook: 'Tu ne perds pas à cause de ta stratégie.',
      funnel: 'TOFU', keyword: 'MENTAL', column: 'script',
      goal: 'Commentaire MENTAL → DM avec tes 3 questions du matin → appel coaching',
      plan: 'Face caméra, plan serré, graphique NQ flouté derrière toi',
      script_versions: [
        ['Ta stratégie n’est pas le problème. Ton état, si.', 'Je l’ai vu sur des centaines de traders : même setup, même marché. Celui qui a mal dormi perd.', 'Alors chaque matin, avant l’Open, je me pose trois questions : sommeil, forme, nouvelles.', 'Si une réponse est mauvaise, je divise mon risque par deux. Pas de discussion.', 'Commente MENTAL et je t’envoie mes trois questions.'],
        ['Ce n’est pas ton setup qui te fait perdre.', 'C’est le trader qui le prend : fatigué, énervé, pressé de se refaire.', 'Moi, avant chaque session, je fais un check-in de trente secondes.', 'Mauvaise nuit ? Risque divisé par deux. C’est écrit dans mon plan.', 'Commente MENTAL, je t’envoie mon check-in.'],
      ],
    }),
    idea({
      id: 'i-untrade', source_handle: '@nq.scalper.fr', source_alpha: 5.8, source_hook: 'J’ai pris 1 seul trade aujourd’hui. Voilà pourquoi.',
      funnel: 'MOFU', keyword: 'PLAN', column: 'idea',
      goal: 'Commentaire PLAN → DM avec ta checklist → essai ÉLITE PRO',
      plan: 'Écran : le graphique de la journée, ta voix par-dessus',
      script_versions: [
        ['Un seul trade aujourd’hui. Et c’est ma meilleure journée.', 'À l’Open, j’ai attendu le BOS, puis le retour dans le FVG.', 'Entrée en discount, stop sous l’Order Block. Une fois.', 'Le reste de la séance ? Rien ne cochait ma checklist. Donc rien.', 'Commente PLAN et je t’envoie ma checklist.'],
        ['J’ai coupé mes écrans vingt minutes après l’Open.', 'Mon plan : un setup propre à l’Open, sinon rien.', 'Il est venu : BOS, retour dans le FVG, entrée en discount.', 'Après ? Plus rien ne cochait ma checklist. Alors j’ai coupé.', 'Commente PLAN pour recevoir ma checklist.'],
      ],
    }),
    idea({
      id: 'i-refuse', source_handle: '@closer.highticket', source_alpha: 3.3, source_hook: 'Pourquoi je refuse 1 candidat sur 2.',
      funnel: 'BOFU', keyword: 'ULTRA', column: 'shot',
      goal: 'Commentaire ULTRA → DM avec le questionnaire → appel de sélection',
      plan: 'Face caméra, ton posé, au bureau',
      script_versions: [
        ['Je ne prends pas tout le monde en coaching.', 'Si tu cherches un signal à copier, ce n’est pas pour toi.', 'Je cherche des traders prêts à suivre un plan, même quand c’est ennuyeux.', 'On travaille ton journal, ton risque et ton mental, séance après séance.', 'Commente ULTRA, je t’envoie les questions de sélection.'],
        ['Mon coaching n’est pas pour tout le monde.', 'Je ne vends pas de signaux et je ne promets pas de résultats.', 'Je cherche des traders qui veulent un plan, et qui le suivent.', 'Ensemble, on travaille ton journal, ton risque et ton mental.', 'Commente ULTRA, je t’envoie les questions de sélection.'],
      ],
    }),
    idea({
      id: 'i-pause', source_handle: '@mental.du.trader', source_alpha: 4.1, source_hook: 'La règle qui m’a sauvé mon compte.',
      funnel: 'TOFU', keyword: 'MENTAL', column: 'posted',
      // Posté le samedi de la semaine dernière : ne compte pas pour cette semaine.
      posted_at: at(monday, -2, 19), result: { views: 9800, dms: 12, calls: 2 },
      goal: 'Commentaire MENTAL → DM avec ta routine → appel coaching', plan: 'Face caméra',
      script_versions: [['Deux stops ? Je coupe quinze minutes.', 'Pas pour me calmer : pour casser la spirale.', 'Je note mon état, je relis mon plan.', 'Puis je reviens, ou j’arrête là.', 'Commente MENTAL pour ma routine.']],
    }),
  ]

  // Mes réels du mois : 6 TOFU, 2 MOFU, aucun BOFU. Les 3 derniers s'affichent dans le studio.
  const mine = (id: string, n: number, title: string, funnel: MyReel['funnel'], keyword: string | null, views: number, comments: number, dms: number, calls: number): MyReel =>
    ({ id, posted_at: at(monday, -n, 19), title, funnel, keyword, views, comments, dms, calls })
  const myReels: MyReel[] = [
    mine('m-pause', 2, 'La pause des 15 minutes après 2 stops', 'TOFU', 'MENTAL', 9800, 38, 12, 2),
    mine('m-news', 5, 'Pourquoi je ne trade pas les news', 'MOFU', 'NEWS', 5600, 14, 4, 0),
    mine('m-fvg', 9, 'Mon setup FVG du matin', 'MOFU', null, 3100, 9, 0, 0),
    mine('m-sommeil', 10, 'Le jour où j’ai tradé après 4 h de sommeil', 'TOFU', 'MENTAL', 4600, 21, 5, 0),
    mine('m-journal', 11, 'Mon journal tient sur une page', 'TOFU', null, 3900, 11, 0, 0),
    mine('m-revenge', 12, 'Le revenge trade, je le vois venir comme ça', 'TOFU', 'MENTAL', 4300, 17, 3, 0),
    mine('m-ecrans', 13, 'J’ai éteint mes écrans à 10:45', 'TOFU', null, 3600, 8, 0, 0),
    mine('m-guadeloupe', 13, 'Trader le Nasdaq depuis la Guadeloupe', 'TOFU', null, 5200, 26, 2, 0),
  ]

  return {
    accounts, reels, ideas, myReels,
    myUsualViews: 4200,
    insights: [
      { value: '×2,1', text: 'Les hooks qui commencent par « Tu » font deux fois plus de vues que les autres.' },
      { value: '4/8', text: 'Des meilleurs réels montrent un graphique dès la première seconde. Les 4 autres : face caméra.' },
      { value: '12–35 s', text: 'La durée des réels qui dépassent ×4. Au-delà de 40 s, ça décroche.' },
    ],
    lastScanAt: lastScan(now),
    lastScanCount: 236,
  }
}

/** Relevé de la nuit : le dernier 04:00 à Paris. */
function lastScan(now: Date): string {
  const k = dayKeyAt(now, 'Europe/Paris')
  const t = zonedToInstant(parseDayKey(k), 4 * 60, 'Europe/Paris')
  return (t > now ? zonedToInstant(parseDayKey(shiftDay(k, -1)), 4 * 60, 'Europe/Paris') : t).toISOString()
}
