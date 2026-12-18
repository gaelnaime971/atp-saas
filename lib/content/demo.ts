/**
 * Données de démo de la page « Contenu RS » (maquette-contenu-rs.html),
 * affichées avec un badge « Démo » jusqu'à la connexion Instagram : réels
 * de la veille (et leurs comptes fictifs), mes réels du mois, constats.
 * Les idées du studio et les comptes suivis sont en base (./sync) ; les
 * idées de départ sont dans ./starters. Les dates sont relatives au jour
 * affiché (« il y a 3 j », mois en cours…).
 */

import { dayKeyAt, mondayOf, parseDayKey, shiftDay } from '@/lib/productivity/store'
import { zonedToInstant } from '@/lib/productivity/time'
import type { ContentData, FollowedAccount, MyReel, WatchReel } from './types'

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
    accounts, reels, myReels,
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
