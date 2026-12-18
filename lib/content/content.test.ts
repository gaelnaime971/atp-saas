import { describe, expect, it } from 'vitest'
import {
  countWords, lineDuration, scriptTiming, currentScript, lineChanged, riskParts, riskyWords, scriptChecks,
  weekGoal, moveIdea, markShot, neighborColumn, formatViews, formatAlpha, agoLabel, watchList, funnelMix,
  priorityPick, normalizeHandle,
} from './content'
import { demoContent } from './demo'
import type { StudioIdea } from './types'

const TZ = 'America/Guadeloupe'
// Vendredi 18 décembre 2026, 15:00 en Guadeloupe.
const NOW = new Date('2026-12-18T19:00:00Z')

const idea = (id: string, column: StudioIdea['column'], posted_at: string | null = null): StudioIdea => ({
  id, source_reel_id: null, source_handle: '@x', source_alpha: 2, source_hook: 'Hook', funnel: 'TOFU', keyword: 'MENTAL',
  goal: '', plan: '', column, script_versions: [['A b c.', 'Commente MENTAL.']], version_index: 0, edits: {},
  posted_at, result: null, created_at: '2026-12-01T00:00:00Z',
})

describe('timing des phrases : 2,6 mots par seconde + 0,4 s', () => {
  it('compte les mots, pas la ponctuation', () => {
    expect(countWords('Ta stratégie n’est pas le problème. Ton état, si.')).toBe(9)
    expect(countWords('Mauvaise nuit ? Risque divisé par deux.')).toBe(6)
    expect(countWords('  ')).toBe(0)
  })

  it('durée d’une phrase', () => {
    expect(lineDuration('un deux trois quatre cinq six sept huit neuf dix onze douze treize')).toBeCloseTo(13 / 2.6 + 0.4)
    // Phrase très courte : 1,5 s au moins à l'écran.
    expect(lineDuration('Go.')).toBe(1.5)
  })

  it('libellés cumulés et durée totale arrondis', () => {
    const t = scriptTiming(['un deux trois quatre cinq six sept huit neuf dix onze douze treize', 'un deux trois quatre cinq six sept huit neuf dix onze douze treize'])
    expect(t.durations).toHaveLength(2)
    expect(t.labels).toEqual(['0–5 s', '5–11 s'])
    expect(t.total).toBe(11)
  })

  it('script de la démo « Ta stratégie… » : ≈ 26 s', () => {
    const d = demoContent(NOW, TZ)
    const etat = d.ideas.find(x => x.id === 'i-etat')!
    const t = scriptTiming(currentScript(etat))
    expect(t.total).toBe(26)
    expect(t.labels[0]).toBe('0–4 s')
  })
})

describe('mots à risque', () => {
  it('repère les promesses de gains et les montants', () => {
    expect(riskyWords(['Tu vas gagner 500 € par mois.'])).toEqual(['gagner', '500 €'])
    expect(riskyWords(['Mes gains de la semaine : +2R et +30 %.'])).toEqual(['gains', '+2R', '+30 %'])
    expect(riskyWords(['Une stratégie rentable, des revenus garantis.'])).toEqual(['rentable', 'revenus', 'garantis'])
    expect(riskyWords(['La liberté financière en 3 mois, devenir riche.'])).toEqual(['liberté financière', 'riche'])
    expect(riskyWords(['$300 par jour, 2 k€ en une semaine.'])).toEqual(['$300', '2 k€'])
  })

  it('ne déclenche pas sur des phrases sans promesse', () => {
    for (const s of [
      'Si une réponse est mauvaise, je divise mon risque par deux.',
      'je divise mon risque par deux',
      'Moi, avant chaque session, je fais un check-in de trente secondes.',
      'un check-in de trente secondes',
      'J’ai pris 1 seul trade aujourd’hui.',
      'Je ne vends pas de signaux et je ne promets pas de résultats.',
      'Il faut regagner confiance, c’est enrichissant.',
      'J’ai grillé 3 comptes avant de comprendre ça.',
    ]) {
      expect(riskyWords([s]), s).toEqual([])
    }
  })

  it('isole le mot pour le souligner, le reste du texte est conservé', () => {
    const p = riskParts('Tu vas gagner 500 € par mois.')
    expect(p.map(x => x.text).join('')).toBe('Tu vas gagner 500 € par mois.')
    expect(p.filter(x => x.risky).map(x => x.text)).toEqual(['gagner', '500 €'])
  })

  it('les scripts de démo n’ont aucun mot à risque', () => {
    for (const x of demoContent(NOW, TZ).ideas) {
      for (const v of x.script_versions) expect(riskyWords(v), x.id).toEqual([])
    }
  })
})

describe('« Avant de tourner » : 4 vérifications', () => {
  const ok = ['Ta stratégie n’est pas le problème. Ton état, si.', 'Je l’ai vu sur des centaines de traders : même setup, même marché. Celui qui a mal dormi perd.', 'Alors chaque matin, avant l’Open, je me pose trois questions : sommeil, forme, nouvelles.', 'Si une réponse est mauvaise, je divise mon risque par deux. Pas de discussion.', 'Commente MENTAL et je t’envoie mes trois questions.']
  const byKey = (lines: string[], kw = 'MENTAL') => Object.fromEntries(scriptChecks(lines, kw).map(c => [c.key, c]))

  it('script de démo : 4 / 4', () => {
    const c = scriptChecks(ok, 'MENTAL')
    expect(c.map(x => x.ok)).toEqual([true, true, true, true])
    expect(c.map(x => x.label)).toEqual(['Aucune promesse de gains', 'Hook court', 'Mot-clé dans l’appel', 'Durée dans la zone 12–35 s'])
    expect(c.map(x => x.value)).toEqual(['', '9 mots', 'MENTAL', '≈ 26 s'])
  })

  it('promesse de gains : alerte et premier mot cité', () => {
    const lines = [...ok]
    lines[3] = 'Tu vas gagner 500 € par mois.'
    const g = byKey(lines).gains
    expect(g.ok).toBe(false)
    expect(g.label).toBe('Promesse de gains repérée')
    expect(g.hint).toBe('Retire « gagner » : montre ta méthode, pas un résultat.')
    expect(g.value).toBe('2 mots')
  })

  it('hook de plus de 10 mots', () => {
    const lines = ['Voici pourquoi tu perds encore alors que ta stratégie est vraiment bonne.', ...ok.slice(1)]
    const h = byKey(lines).hook
    expect(h.ok).toBe(false)
    expect(h.value).toBe('12 mots')
    expect(byKey(['Un deux trois quatre cinq six sept huit neuf dix.', ...ok.slice(1)]).hook.ok).toBe(true)
  })

  it('mot-clé absent de l’appel (majuscules ou non)', () => {
    expect(byKey([...ok.slice(0, 4), 'Écris-moi en DM.']).keyword).toMatchObject({ ok: false, hint: 'Ajoute « Commente MENTAL » à la dernière phrase.' })
    expect(byKey([...ok.slice(0, 4), 'commente mental.']).keyword.ok).toBe(true)
    // Pas de mot-clé prévu : rien à vérifier.
    expect(byKey(ok, '').keyword).toMatchObject({ ok: true, label: 'Pas de mot-clé prévu' })
  })

  it('durée entre 12 et 35 s', () => {
    expect(byKey(['Court.', 'Commente MENTAL.']).duration).toMatchObject({ ok: false, label: 'Très court' })
    expect(byKey([...ok, ...ok]).duration).toMatchObject({ ok: false, label: 'Trop long' })
  })
})

describe('objectif de la semaine (lundi → dimanche, fuseau de l’admin)', () => {
  it('démo : 0 / 3, du 14 au 20 déc., les 3 réels en cours du plus avancé au moins avancé', () => {
    const w = weekGoal(demoContent(NOW, TZ).ideas, NOW, TZ)
    expect(w.rangeLabel).toBe('Du 14 au 20 déc.')
    expect(w.leftLabel).toBe('encore 2 jours')
    expect(w.posted).toBe(0)
    expect(w.slots.map(s => [s.id, s.status, s.filled])).toEqual([['i-refuse', 'À poster', 3], ['i-etat', 'À tourner', 2], ['i-untrade', 'À scripter', 1]])
    expect(w.next).toBe('Prochaine étape : poster le réel tourné')
  })

  it('une carte compte pour la semaine où elle passe dans « Posté »', () => {
    const lastSunday = '2026-12-14T03:30:00Z' // dimanche 13 déc. 23:30 en Guadeloupe
    const thisMonday = '2026-12-14T04:30:00Z' // lundi 14 déc. 00:30 en Guadeloupe
    expect(weekGoal([idea('a', 'posted', lastSunday)], NOW, TZ).posted).toBe(0)
    expect(weekGoal([idea('a', 'posted', thisMonday)], NOW, TZ).posted).toBe(1)
    // Déplacée dans « Posté » maintenant : compte tout de suite.
    const moved = moveIdea([idea('a', 'shot')], 'a', 'posted', NOW)
    const w = weekGoal(moved, NOW, TZ)
    expect(w.posted).toBe(1)
    expect(w.slots[0]).toMatchObject({ id: 'a', status: 'Posté', filled: 4 })
  })

  it('3 postés : objectif atteint ; aucune idée : aller dans la veille', () => {
    const p = (id: string) => idea(id, 'posted', NOW.toISOString())
    expect(weekGoal([p('a'), p('b'), p('c'), idea('d', 'idea')], NOW, TZ)).toMatchObject({ posted: 3, next: 'Objectif atteint cette semaine' })
    expect(weekGoal([], NOW, TZ).next).toBe('Prochaine étape : trouver une idée dans la veille')
  })

  it('jours restants', () => {
    expect(weekGoal([], new Date('2026-12-20T15:00:00Z'), TZ).leftLabel).toBe('dernier jour')
    expect(weekGoal([], new Date('2026-12-19T15:00:00Z'), TZ).leftLabel).toBe('encore 1 jour')
    expect(weekGoal([], new Date('2026-12-14T15:00:00Z'), TZ).leftLabel).toBe('encore 6 jours')
    expect(weekGoal([], new Date('2026-12-30T15:00:00Z'), TZ).rangeLabel).toBe('Du 28 déc. au 3 janv.')
  })
})

describe('déplacements dans le tableau', () => {
  const list = [idea('a', 'idea'), idea('b', 'script')]

  it('change de colonne, sans toucher aux autres cartes', () => {
    const r = moveIdea(list, 'a', 'script', NOW)
    expect(r.map(x => x.column)).toEqual(['script', 'script'])
    expect(r[1]).toBe(list[1])
  })

  it('entrer dans « Posté » note l’instant, en sortir l’efface', () => {
    const p = moveIdea(list, 'b', 'posted', NOW)
    expect(p[1].posted_at).toBe(NOW.toISOString())
    expect(moveIdea(p, 'b', 'shot', NOW)[1].posted_at).toBeNull()
  })

  it('même colonne ou carte inconnue : rien ne bouge', () => {
    expect(moveIdea(list, 'a', 'idea', NOW)).toBe(list)
    expect(moveIdea(list, 'zz', 'shot', NOW)).toBe(list)
  })

  it('flèches : colonne voisine, rien au bord', () => {
    expect(neighborColumn('idea', 1)).toBe('script')
    expect(neighborColumn('script', -1)).toBe('idea')
    expect(neighborColumn('idea', -1)).toBeNull()
    expect(neighborColumn('posted', 1)).toBeNull()
  })

  it('« C’est dans la boîte » : passe dans « Tourné », jamais en arrière', () => {
    expect(markShot(list, 'b', NOW)[1].column).toBe('shot')
    const posted = moveIdea(list, 'b', 'posted', NOW)
    expect(markShot(posted, 'b', NOW)).toBe(posted)
  })
})

describe('script : versions et modifications', () => {
  const x = { script_versions: [['A.', 'B.'], ['C.', 'D.']], version_index: 1, edits: { 1: { 0: 'C modifiée.' }, 0: { 1: 'B.' } } }
  it('version choisie + mes modifications', () => {
    expect(currentScript(x)).toEqual(['C modifiée.', 'D.'])
    expect(lineChanged(x, 0)).toBe(true)
    expect(lineChanged({ ...x, version_index: 0 }, 1)).toBe(false) // identique au texte de l'IA
    expect(currentScript({ script_versions: [], version_index: 0, edits: {} })).toEqual([])
  })
})

describe('veille', () => {
  const d = demoContent(NOW, TZ)
  it('formats', () => {
    expect(formatViews(74000)).toBe('74 k')
    expect(formatViews(9800)).toBe('9,8 k')
    expect(formatViews(9000)).toBe('9 k')
    expect(formatViews(1_250_000)).toBe('1,3 M')
    expect(formatAlpha(74 / 9)).toBe('×8,2')
    expect(agoLabel(new Date('2026-12-17T20:00:00Z').toISOString(), NOW, TZ)).toBe('hier')
  })

  it('8 réels sur 7 jours, classés par alpha, filtres', () => {
    const all = watchList(d.reels, d.accounts, { niche: 'Tout', funnel: 'Tout', sort: 'alpha' }, NOW, TZ)
    expect(all).toHaveLength(8)
    expect(formatAlpha(all[0].alpha)).toBe('×8,2')
    expect(watchList(d.reels, d.accounts, { niche: 'Mental', funnel: 'Tout', sort: 'alpha' }, NOW, TZ)).toHaveLength(1)
    expect(watchList(d.reels, d.accounts, { niche: 'Tout', funnel: 'BOFU', sort: 'alpha' }, NOW, TZ)).toHaveLength(2)
    expect(watchList(d.reels, d.accounts, { niche: 'Tout', funnel: 'Tout', sort: 'views' }, NOW, TZ)[0].reel.id).toBe('r-open')
    expect(watchList(d.reels, d.accounts, { niche: 'Tout', funnel: 'Tout', sort: 'recent' }, NOW, TZ)[0].reel.id).toBe('r-stop')
  })

  it('équilibre du mois et réel à tourner en priorité', () => {
    const mix = funnelMix(d.myReels, NOW, TZ)
    expect(mix.total).toBe(8)
    expect(mix.rows.map(r => r.count)).toEqual([6, 2, 0])
    const p = priorityPick(mix, watchList(d.reels, d.accounts, { niche: 'Tout', funnel: 'Tout', sort: 'alpha' }, NOW, TZ))
    expect(p.funnel).toBe('BOFU')
    expect(p.text).toBe('Aucun réel BOFU ce mois-ci : rien ne pousse vers le coaching. Le plus fort de la semaine dans cette étape : « Pourquoi je refuse 1 candidat sur 2 » (×3,3).')
  })

  it('compte à suivre : format @nom', () => {
    expect(normalizeHandle('@Mental.Du.Trader')).toEqual({ ok: true, handle: '@mental.du.trader' })
    expect(normalizeHandle(' prop_firm ')).toEqual({ ok: true, handle: '@prop_firm' })
    for (const bad of ['', '@', 'nom avec espace', '@.point', 'point.', 'a..b', 'é', 'https://instagram.com/x', 'a'.repeat(31)]) {
      expect(normalizeHandle(bad).ok, bad).toBe(false)
    }
  })
})
