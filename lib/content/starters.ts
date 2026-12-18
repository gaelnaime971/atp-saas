/**
 * « Démarrer avec 3 idées prêtes » : les 3 idées de la démo qui n'étaient
 * pas encore postées, avec leurs 2 versions de script. Leur texte compte
 * comme texte de l'IA (« Revenir au texte de l'IA » marche). Le compte
 * d'origine de la démo est fictif : il n'est pas repris, seul le hook du
 * réel d'origine l'est.
 *
 * Chaque idée a une clé (starter_key, unique par admin en base) : un
 * second clic, un double clic ou un autre onglet ne crée jamais de doublon.
 */

import type { Funnel, ScriptLine, StudioIdea } from './types'

export interface StarterDef {
  key: string
  funnel: Funnel
  keyword: string
  goal: string
  plan: string
  /** Hook du réel qui a inspiré l'idée. */
  source_hook: string
  versions: string[][]
}

export const STARTERS: readonly StarterDef[] = [
  {
    key: 'etat',
    funnel: 'TOFU', keyword: 'MENTAL',
    source_hook: 'Tu ne perds pas à cause de ta stratégie.',
    goal: 'Commentaire MENTAL → DM avec tes 3 questions du matin → appel coaching',
    plan: 'Face caméra, plan serré, graphique NQ flouté derrière toi',
    versions: [
      ['Ta stratégie n’est pas le problème. Ton état, si.', 'Je l’ai vu sur des centaines de traders : même setup, même marché. Celui qui a mal dormi perd.', 'Alors chaque matin, avant l’Open, je me pose trois questions : sommeil, forme, nouvelles.', 'Si une réponse est mauvaise, je divise mon risque par deux. Pas de discussion.', 'Commente MENTAL et je t’envoie mes trois questions.'],
      ['Ce n’est pas ton setup qui te fait perdre.', 'C’est le trader qui le prend : fatigué, énervé, pressé de se refaire.', 'Moi, avant chaque session, je fais un check-in de trente secondes.', 'Mauvaise nuit ? Risque divisé par deux. C’est écrit dans mon plan.', 'Commente MENTAL, je t’envoie mon check-in.'],
    ],
  },
  {
    key: 'un-trade',
    funnel: 'MOFU', keyword: 'PLAN',
    source_hook: 'J’ai pris 1 seul trade aujourd’hui. Voilà pourquoi.',
    goal: 'Commentaire PLAN → DM avec ta checklist → essai ÉLITE PRO',
    plan: 'Écran : le graphique de la journée, ta voix par-dessus',
    versions: [
      ['Un seul trade aujourd’hui. Et c’est ma meilleure journée.', 'À l’Open, j’ai attendu le BOS, puis le retour dans le FVG.', 'Entrée en discount, stop sous l’Order Block. Une fois.', 'Le reste de la séance ? Rien ne cochait ma checklist. Donc rien.', 'Commente PLAN et je t’envoie ma checklist.'],
      ['J’ai coupé mes écrans vingt minutes après l’Open.', 'Mon plan : un setup propre à l’Open, sinon rien.', 'Il est venu : BOS, retour dans le FVG, entrée en discount.', 'Après ? Plus rien ne cochait ma checklist. Alors j’ai coupé.', 'Commente PLAN pour recevoir ma checklist.'],
    ],
  },
  {
    key: 'refuse',
    funnel: 'BOFU', keyword: 'ULTRA',
    source_hook: 'Pourquoi je refuse 1 candidat sur 2.',
    goal: 'Commentaire ULTRA → DM avec le questionnaire → appel de sélection',
    plan: 'Face caméra, ton posé, au bureau',
    versions: [
      ['Je ne prends pas tout le monde en coaching.', 'Si tu cherches un signal à copier, ce n’est pas pour toi.', 'Je cherche des traders prêts à suivre un plan, même quand c’est ennuyeux.', 'On travaille ton journal, ton risque et ton mental, séance après séance.', 'Commente ULTRA, je t’envoie les questions de sélection.'],
      ['Mon coaching n’est pas pour tout le monde.', 'Je ne vends pas de signaux et je ne promets pas de résultats.', 'Je cherche des traders qui veulent un plan, et qui le suivent.', 'Ensemble, on travaille ton journal, ton risque et ton mental.', 'Commente ULTRA, je t’envoie les questions de sélection.'],
    ],
  },
]

const aiLine = (s: string): ScriptLine => ({ ai: s, text: s })

/**
 * Idées de départ à créer : seulement celles dont la clé n'existe pas déjà
 * parmi `existing`. Elles arrivent dans « Idées », dans l'ordre, une
 * milliseconde d'écart pour garder cet ordre au rechargement.
 */
export function starterIdeas(existing: readonly Pick<StudioIdea, 'starter_key'>[], now: Date, newId: () => string): StudioIdea[] {
  const have = new Set(existing.map(x => x.starter_key).filter(Boolean))
  return STARTERS.filter(s => !have.has(s.key)).map((s, i) => ({
    id: newId(),
    hook: s.versions[0][0],
    funnel: s.funnel,
    keyword: s.keyword,
    plan: s.plan,
    goal: s.goal,
    column: 'idea',
    shot_at: null,
    posted_at: null,
    instagram_url: null,
    source: { reel_id: null, handle: null, hook: s.source_hook, alpha: null },
    script_versions: s.versions.map(v => v.map(aiLine)),
    version_index: 0,
    starter_key: s.key,
    created_at: new Date(now.getTime() + i).toISOString(),
  }))
}
