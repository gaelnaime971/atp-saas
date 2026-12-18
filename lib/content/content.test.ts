import { describe, expect, it } from 'vitest'
import {
  countWords, lineDuration, scriptTiming, currentScript, lineChanged, riskParts, riskyWords, scriptChecks,
  weekGoal, moveIdea, markShot, neighborColumn, formatViews, formatAlpha, agoLabel, watchList, funnelMix,
  priorityPick, normalizeHandle, setLineText, revertLine, addLine, removeLine, lineKey, isPersonal,
  checkNewIdea, newIdea, normalizeKeyword, normalizeInstagramUrl, SCRIPT_MAX_LINES, SCRIPT_MIN_LINES,
} from './content'
import { demoContent } from './demo'
import { STARTERS, starterIdeas } from './starters'
import type { ScriptLine, StudioIdea } from './types'

const TZ = 'America/Guadeloupe'
// Vendredi 18 décembre 2026, 15:00 en Guadeloupe.
const NOW = new Date('2026-12-18T19:00:00Z')

const ai = (s: string): ScriptLine => ({ ai: s, text: s })
const idea = (id: string, column: StudioIdea['column'], posted_at: string | null = null, created_at = '2026-12-01T00:00:00Z'): StudioIdea => ({
  id, hook: 'Hook', funnel: 'TOFU', keyword: 'MENTAL', goal: '', plan: '', column,
  shot_at: null, posted_at, instagram_url: null,
  source: { reel_id: null, handle: '@x', hook: 'Hook', alpha: 2 },
  script_versions: [['A b c.', 'D e.', 'Commente MENTAL.'].map(ai)], version_index: 0, starter_key: null, created_at,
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

  it('idée de départ « Ta stratégie… » : ≈ 26 s', () => {
    const etat = starterIdeas([], NOW, () => 'x').find(x => x.starter_key === 'etat')!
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

  it('les scripts des idées de départ n’ont aucun mot à risque', () => {
    for (const x of STARTERS) {
      for (const v of x.versions) expect(riskyWords(v), x.key).toEqual([])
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
  it('0 / 3, du 14 au 20 déc., les 3 réels en cours du plus avancé au moins avancé', () => {
    const lastWeek = '2026-12-12T22:00:00Z'
    const w = weekGoal([idea('untrade', 'idea'), idea('etat', 'script'), idea('refuse', 'shot'), idea('pause', 'posted', lastWeek)], NOW, TZ)
    expect(w.rangeLabel).toBe('Du 14 au 20 déc.')
    expect(w.leftLabel).toBe('encore 2 jours')
    expect(w.posted).toBe(0)
    expect(w.slots.map(s => [s.id, s.status, s.filled])).toEqual([['refuse', 'À poster', 3], ['etat', 'À tourner', 2], ['untrade', 'À scripter', 1]])
    expect(w.next).toBe('Prochaine étape : poster le réel tourné')
  })

  it('compte les cartes postées cette semaine d’après leur date de publication', () => {
    // Créée le mois dernier, publiée mercredi : compte.
    const old = idea('a', 'posted', '2026-12-16T23:00:00Z', '2026-11-02T10:00:00Z')
    // Créée cette semaine, publiée la semaine dernière (carte relue de la base) : ne compte pas.
    const prev = idea('b', 'posted', '2026-12-13T12:00:00Z', '2026-12-15T10:00:00Z')
    // Dans « Posté » sans date de publication : ne compte pas.
    const noDate = idea('c', 'posted', null)
    // Date de publication restée sur une carte revenue en arrière : ne compte pas.
    const back = { ...idea('d', 'shot'), posted_at: '2026-12-16T12:00:00Z' }
    const w = weekGoal([old, prev, noDate, back], NOW, TZ)
    expect(w.posted).toBe(1)
    expect(w.slots[0]).toMatchObject({ id: 'a', status: 'Posté' })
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
    expect(weekGoal([], NOW, TZ).next).toBe('Prochaine étape : noter une nouvelle idée')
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

  it('entrer dans « Posté » note la date de publication, en sortir l’efface', () => {
    const p = moveIdea(list, 'b', 'posted', NOW)
    expect(p[1].posted_at).toBe(NOW.toISOString())
    expect(moveIdea(p, 'b', 'shot', NOW)[1].posted_at).toBeNull()
  })

  it('date de tournage : notée en entrant dans « Tourné » (ou plus loin), gardée ensuite, effacée en revenant avant', () => {
    const later = new Date(NOW.getTime() + 3600_000)
    const shot = moveIdea(list, 'b', 'shot', NOW)
    expect(shot[1].shot_at).toBe(NOW.toISOString())
    const posted = moveIdea(shot, 'b', 'posted', later)
    expect(posted[1].shot_at).toBe(NOW.toISOString())
    expect(posted[1].posted_at).toBe(later.toISOString())
    // Directement de « Idées » à « Posté » (glisser) : tournée et publiée à cet instant.
    expect(moveIdea(list, 'a', 'posted', NOW)[0]).toMatchObject({ shot_at: NOW.toISOString(), posted_at: NOW.toISOString() })
    expect(moveIdea(posted, 'b', 'script', later)[1]).toMatchObject({ shot_at: null, posted_at: null })
  })

  it('le lien Instagram est gardé si la carte revient en arrière', () => {
    const p = moveIdea(list, 'b', 'posted', NOW).map(x => (x.id === 'b' ? { ...x, instagram_url: 'https://www.instagram.com/reel/abc/' } : x))
    expect(moveIdea(p, 'b', 'shot', NOW)[1].instagram_url).toBe('https://www.instagram.com/reel/abc/')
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
  const x = {
    script_versions: [
      [ai('A.'), ai('B.'), ai('C.')],
      [{ ai: 'D.', text: 'D modifiée.' }, ai('E.'), { ai: null, text: 'Ajoutée.' }],
    ],
    version_index: 1,
  }

  it('version choisie, texte actuel de chaque phrase', () => {
    expect(currentScript(x)).toEqual(['D modifiée.', 'E.', 'Ajoutée.'])
    expect(currentScript({ ...x, version_index: 0 })).toEqual(['A.', 'B.', 'C.'])
    expect(currentScript({ script_versions: [], version_index: 0 })).toEqual([])
  })

  it('« Revenir au texte de l’IA », phrase par phrase', () => {
    expect(lineChanged(x, 0)).toBe(true)
    expect(lineChanged(x, 1)).toBe(false)
    // Phrase écrite par moi : pas de texte de l'IA, rien à rétablir.
    expect(lineChanged(x, 2)).toBe(false)
    const back = revertLine(x, 0)
    expect(currentScript(back)).toEqual(['D.', 'E.', 'Ajoutée.'])
    expect(back.script_versions[0]).toBe(x.script_versions[0])
    expect(revertLine(x, 2)).toBe(x)
  })

  it('modifier une phrase garde le texte de l’IA', () => {
    const y = setLineText(x, 1, 'E changée.')
    expect(y.script_versions[1][1]).toEqual({ ai: 'E.', text: 'E changée.' })
    expect(lineChanged(y, 1)).toBe(true)
    // Les autres versions ne bougent pas.
    expect(y.script_versions[0]).toBe(x.script_versions[0])
    expect(setLineText(x, 9, 'hors script')).toBe(x)
    expect(setLineText(x, 0, 'a'.repeat(400)).script_versions[1][0].text).toHaveLength(300)
  })

  it('noms des phrases : HOOK, 1, 2…, APPEL', () => {
    expect([0, 1, 2, 3, 4].map(i => lineKey(i, 5))).toEqual(['HOOK', '1', '2', '3', 'APPEL'])
    expect([0, 1, 2].map(i => lineKey(i, 3))).toEqual(['HOOK', '1', 'APPEL'])
  })
})

describe('ajouter et retirer des phrases : de 3 à 8', () => {
  const lines = (n: number) => ({ script_versions: [Array.from({ length: n }, (_, i) => ai(`P${i}.`))], version_index: 0 })

  it('ajoute une phrase vide juste avant l’appel, jusqu’à 8', () => {
    const y = addLine(lines(5))!
    expect(currentScript(y)).toEqual(['P0.', 'P1.', 'P2.', 'P3.', '', 'P4.'])
    expect(y.script_versions[0][4]).toEqual({ ai: null, text: '' })
    expect(addLine(lines(7))!.script_versions[0]).toHaveLength(SCRIPT_MAX_LINES)
    expect(addLine(lines(8))).toBeNull()
  })

  it('retire une phrase du milieu, jamais le hook ni l’appel, et pas sous 3', () => {
    expect(currentScript(removeLine(lines(5), 2)!)).toEqual(['P0.', 'P1.', 'P3.', 'P4.'])
    expect(removeLine(lines(5), 0)).toBeNull()
    expect(removeLine(lines(5), 4)).toBeNull()
    expect(removeLine(lines(SCRIPT_MIN_LINES), 1)).toBeNull()
    expect(removeLine(lines(4), 1)!.script_versions[0]).toHaveLength(SCRIPT_MIN_LINES)
  })

  it('agit sur la version choisie seulement', () => {
    const two = { script_versions: [lines(5).script_versions[0], lines(3).script_versions[0]], version_index: 1 }
    const y = addLine(two)!
    expect(y.script_versions[0]).toBe(two.script_versions[0])
    expect(y.script_versions[1]).toHaveLength(4)
  })

  it('le timing et les 4 vérifications suivent le nombre de phrases', () => {
    const base = ['Ta stratégie n’est pas le problème. Ton état, si.', 'Je l’ai vu sur des centaines de traders : même setup, même marché.', 'Alors chaque matin, je me pose trois questions.', 'Commente MENTAL et je t’envoie mes trois questions.']
    const x = { script_versions: [base.map(ai)], version_index: 0 }
    const more = setLineText(addLine(x)!, 3, 'Si une réponse est mauvaise, je divise mon risque par deux. Pas de discussion du tout, jamais.')
    expect(scriptTiming(currentScript(more)).labels).toHaveLength(5)
    expect(scriptTiming(currentScript(more)).total).toBeGreaterThan(scriptTiming(currentScript(x)).total)
    // L'appel reste la dernière phrase : la vérification du mot-clé la lit toujours.
    expect(scriptChecks(currentScript(more), 'MENTAL').find(c => c.key === 'keyword')!.ok).toBe(true)
    const fewer = removeLine(x, 2)!
    expect(scriptChecks(currentScript(fewer), 'MENTAL').map(c => c.key)).toEqual(['gains', 'hook', 'keyword', 'duration'])
  })
})

describe('« Nouvelle idée »', () => {
  const form = { hook: 'Ta stratégie n’est pas le problème.', funnel: 'TOFU' as const, keyword: 'MENTAL', plan: '', goal: '' }

  it('valide : hook, étape, mot-clé ; plan et objectif facultatifs', () => {
    expect(checkNewIdea(form)).toMatchObject({ ok: true, hookWords: 6, hookLong: false, errors: {} })
    const empty = checkNewIdea({ hook: '  ', funnel: null, keyword: '', plan: '', goal: '' })
    expect(empty.ok).toBe(false)
    expect(Object.keys(empty.errors).sort()).toEqual(['funnel', 'hook', 'keyword'])
    expect(checkNewIdea({ ...form, plan: 'x'.repeat(201) }).errors.plan).toBeTruthy()
    expect(checkNewIdea({ ...form, goal: 'x'.repeat(201) }).errors.goal).toBeTruthy()
    expect(checkNewIdea({ ...form, hook: 'x'.repeat(201) }).errors.hook).toBeTruthy()
  })

  it('compte les mots du hook, alerte au-delà de 10 sans bloquer', () => {
    const ten = checkNewIdea({ ...form, hook: 'un deux trois quatre cinq six sept huit neuf dix' })
    expect(ten).toMatchObject({ hookWords: 10, hookLong: false })
    const eleven = checkNewIdea({ ...form, hook: 'un deux trois quatre cinq six sept huit neuf dix onze' })
    expect(eleven).toMatchObject({ hookWords: 11, hookLong: true, ok: true })
  })

  it('mot-clé en majuscules, sans espace ni ponctuation', () => {
    expect(normalizeKeyword('mental')).toBe('MENTAL')
    expect(normalizeKeyword(' plan b ')).toBe('PLANB')
    expect(normalizeKeyword('élite-pro!')).toBe('ÉLITEPRO')
    expect(normalizeKeyword('a'.repeat(30))).toHaveLength(24)
    expect(checkNewIdea({ ...form, keyword: 'mental' }).errors.keyword).toBeTruthy()
    expect(checkNewIdea({ ...form, keyword: '!!' }).errors.keyword).toBeTruthy()
  })

  it('crée une idée perso dans « Idées », script vide de 5 phrases, le hook en premier', () => {
    const x = newIdea({ ...form, hook: '  Ton état, pas ta stratégie.  ', plan: ' Face caméra ' }, 'id-1', NOW)
    expect(x).toMatchObject({ id: 'id-1', column: 'idea', funnel: 'TOFU', keyword: 'MENTAL', plan: 'Face caméra', goal: '', source: null, version_index: 0, starter_key: null, posted_at: null, shot_at: null })
    expect(x.script_versions).toHaveLength(1)
    expect(x.script_versions[0]).toEqual([
      { ai: null, text: 'Ton état, pas ta stratégie.' }, { ai: null, text: '' }, { ai: null, text: '' }, { ai: null, text: '' }, { ai: null, text: '' },
    ])
    expect(currentScript(x).map((_, i, a) => lineKey(i, a.length))).toEqual(['HOOK', '1', '2', '3', 'APPEL'])
    expect(isPersonal(x)).toBe(true)
    // Pas de texte de l'IA : jamais « Revenir au texte de l'IA ».
    expect(lineChanged(setLineText(x, 1, 'Écrit par moi.'), 1)).toBe(false)
    expect(() => newIdea({ ...form, funnel: null }, 'id', NOW)).toThrow()
  })
})

describe('« Démarrer avec 3 idées prêtes »', () => {
  let n = 0
  const id = () => `s-${++n}`

  it('les 3 idées de la démo pas encore postées, 2 versions chacune, texte de l’IA, sans compte fictif', () => {
    const list = starterIdeas([], NOW, id)
    expect(list.map(x => x.starter_key)).toEqual(['etat', 'un-trade', 'refuse'])
    expect(list.map(x => x.funnel)).toEqual(['TOFU', 'MOFU', 'BOFU'])
    for (const x of list) {
      expect(x.column).toBe('idea')
      expect(x.script_versions).toHaveLength(2)
      for (const v of x.script_versions) for (const l of v) expect(l.ai).toBe(l.text)
      expect(x.source).toMatchObject({ handle: null, alpha: null, reel_id: null })
      expect(x.source!.hook).toBeTruthy()
      expect(isPersonal(x)).toBe(false)
      expect(x.hook).toBe(x.script_versions[0][0].text)
    }
    // Ordre gardé au rechargement (tri par date de création).
    expect([...list].sort((a, b) => a.created_at.localeCompare(b.created_at)).map(x => x.starter_key)).toEqual(['etat', 'un-trade', 'refuse'])
    // Aucun compte de la démo n'est repris.
    const handles = demoContent(NOW, TZ).accounts.map(a => a.handle)
    expect(JSON.stringify(list).match(/@[a-z0-9._]+/g) ?? []).toEqual([])
    expect(handles.length).toBeGreaterThan(0)
  })

  it('jamais de doublon : un second clic ne crée rien, il ne recrée que ce qui manque', () => {
    const first = starterIdeas([], NOW, id)
    expect(starterIdeas(first, NOW, id)).toEqual([])
    const withoutOne = first.filter(x => x.starter_key !== 'un-trade')
    expect(starterIdeas(withoutOne, NOW, id).map(x => x.starter_key)).toEqual(['un-trade'])
    // Mes idées perso ne comptent pas comme idées de départ.
    expect(starterIdeas([{ starter_key: null }, { starter_key: null }], NOW, id)).toHaveLength(3)
    // Des ids neufs à chaque fois.
    const ids = [...first, ...starterIdeas([], NOW, id)].map(x => x.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('lien du réel Instagram', () => {
  it('accepte un lien Instagram, avec ou sans https://', () => {
    expect(normalizeInstagramUrl('https://www.instagram.com/reel/C1aB2c3/')).toEqual({ ok: true, url: 'https://www.instagram.com/reel/C1aB2c3/' })
    expect(normalizeInstagramUrl(' instagram.com/reel/C1aB2c3 ')).toEqual({ ok: true, url: 'https://www.instagram.com/reel/C1aB2c3' })
    expect(normalizeInstagramUrl('http://instagram.com/p/xyz')).toEqual({ ok: true, url: 'https://www.instagram.com/p/xyz' })
    expect(normalizeInstagramUrl('')).toEqual({ ok: true, url: null })
  })

  it('refuse un autre site ou un lien vide de chemin', () => {
    for (const bad of ['https://evil.com/instagram.com/reel/x', 'https://instagram.com.evil.com/reel', 'https://www.instagram.com/', 'https://www.instagram.com', 'reel/abc', `https://www.instagram.com/${'a'.repeat(300)}`, 'https://www.instagram.com/reel/a b']) {
      expect(normalizeInstagramUrl(bad).ok, bad).toBe(false)
    }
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
