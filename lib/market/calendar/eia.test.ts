import { describe, expect, it } from 'vitest'
import { eiaFigure, parseEiaTable1 } from './eia'

// Extrait du fichier officiel de l'EIA (table1.csv, semaine du 20/11/2026).
const CSV = `"STUB_1","11/20/26","11/13/26","Difference","Percent Change","11/21/25","Difference","Percent Change"
"Crude Oil","692.371","694.158","-1.786","-0.300","838.353","-145.982","-17.400"
"Commercial (Excluding SPR)","418.906","417.797","1.110","0.300","426.929","-8.023","-1.900"
"Strategic Petroleum Reserve (SPR)","273.465","276.361","-2.896","-1.000","411.424","-137.959","-33.500"
`

describe('stocks EIA', () => {
  it('lit la semaine et les stocks commerciaux de brut', () => {
    expect(parseEiaTable1(CSV)).toEqual({ weekEnding: '2026-11-20', level: 418.906, previousLevel: 417.797 })
  })
  it('chiffre publié pour la publication qui suit la semaine, sinon en attente', () => {
    const d = parseEiaTable1(CSV)
    const f = eiaFigure(d, '2026-11-25')
    expect(f.status).toBe('published')
    if (f.status === 'published') expect(f.actual).toBeCloseTo(1.109, 3)
    expect(eiaFigure(d, '2026-12-02')).toEqual({ status: 'pending' })
  })
  it('fichier inattendu → erreur', () => {
    expect(() => parseEiaTable1('"STUB_1","x"\n"Autre","1","2"')).toThrow()
  })
})
