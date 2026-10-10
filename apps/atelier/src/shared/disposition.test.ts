import { describe, expect, it } from 'vitest'
import {
  activer,
  apparaitre,
  basculerScission,
  deplacer,
  fermable,
  fermer,
  fermerVoisins,
  initiale,
  lire,
  nettoyer,
  ouvertes,
  ouvrir,
  poser,
  raccourciDocument,
  redimensionner,
  rouvrir,
  scinder,
  versAutreMoitie,
  visible,
  voisins,
  type Disposition,
} from './disposition'

const une = (onglets: string[], actif = onglets[0]): Disposition => ({
  groupes: [{ onglets, actif }],
  focus: 0,
  taille: 50,
  fermes: [],
  connues: [],
})

describe('la disposition de départ', () => {
  it('ouvre le ticket devant, puis ce qui se consulte', () => {
    const d = initiale()
    expect(d.groupes).toEqual([{ onglets: ['ticket', 'plan', 'modifs', 'fichiers'], actif: 'ticket' }])
  })
  it('donne ⌥1 au ticket et ⌥6 à la démo', () => {
    expect(raccourciDocument('ticket')).toBe('⌥1')
    expect(raccourciDocument('demo')).toBe('⌥6')
  })
})

describe('ouvrir', () => {
  it('affiche une vue déjà ouverte sans la dupliquer', () => {
    const d = ouvrir(une(['ticket', 'plan']), 'plan')
    expect(d.groupes[0]).toEqual({ onglets: ['ticket', 'plan'], actif: 'plan' })
  })
  it('pose une vue fermée juste après l’onglet actif, et la met devant', () => {
    const d = ouvrir(une(['ticket', 'plan', 'modifs'], 'plan'), 'journal')
    expect(d.groupes[0]).toEqual({ onglets: ['ticket', 'plan', 'journal', 'modifs'], actif: 'journal' })
  })
  it('va dans la moitié qui a le focus', () => {
    const d = scinder(une(['ticket', 'plan']), 'plan', 'droite')
    const e = ouvrir(d, 'modifs')
    expect(e.groupes[1].onglets).toEqual(['plan', 'modifs'])
    expect(e.focus).toBe(1)
  })
  it('donne le focus à la moitié qui montre déjà la vue', () => {
    const d = scinder(une(['ticket', 'plan']), 'plan', 'droite')
    expect(ouvrir(d, 'ticket').focus).toBe(0)
  })
  it('retire la vue de la pile des fermées', () => {
    const d = fermer(une(['ticket', 'plan']), 'plan')
    expect(ouvrir(d, 'plan').fermes).toEqual([])
  })
})

describe('fermer', () => {
  it('ne ferme jamais le dernier onglet', () => {
    const d = une(['ticket'])
    expect(fermable(d, 'ticket')).toBe(false)
    expect(fermer(d, 'ticket')).toBe(d)
  })
  it('met le voisin de droite devant, sinon celui de gauche', () => {
    expect(fermer(une(['a', 'b', 'c'], 'b'), 'b').groupes[0].actif).toBe('c')
    expect(fermer(une(['a', 'b', 'c'], 'c'), 'c').groupes[0].actif).toBe('b')
  })
  it('garde l’actif quand on ferme un autre onglet', () => {
    expect(fermer(une(['a', 'b', 'c'], 'a'), 'c').groupes[0].actif).toBe('a')
  })
  it('pose la vue sur la pile, la plus récente en dernier, sans doublon', () => {
    let d = une(['a', 'b', 'c'])
    d = fermer(d, 'b')
    d = fermer(d, 'c')
    expect(d.fermes).toEqual(['b', 'c'])
    d = fermer(ouvrir(d, 'b'), 'b')
    expect(d.fermes).toEqual(['c', 'b'])
  })
  it('referme la scission quand une moitié se vide', () => {
    const d = scinder(une(['ticket', 'plan']), 'plan', 'droite')
    const e = fermer(d, 'plan')
    expect(e.groupes).toEqual([{ onglets: ['ticket'], actif: 'ticket' }])
    expect(e.focus).toBe(0)
  })
  it('ne laisse pas fermer le dernier onglet, même scindé', () => {
    const d = scinder(une(['ticket', 'plan']), 'plan', 'droite')
    expect(fermable(fermer(d, 'ticket'), 'plan')).toBe(false)
  })
})

describe('rouvrir (⌘⇧T)', () => {
  it('rouvre la dernière fermée, puis l’avant-dernière', () => {
    let d = une(['a', 'b', 'c'])
    d = fermer(fermer(d, 'b'), 'c')
    d = rouvrir(d)
    expect(ouvertes(d)).toContain('c')
    expect(ouvertes(d)).not.toContain('b')
    d = rouvrir(d)
    expect(ouvertes(d)).toContain('b')
    expect(rouvrir(d)).toEqual(d)
  })
  it('saute une vue qui n’existe plus', () => {
    const d = fermer(fermer(une(['a', 'b', 'vue:3']), 'b'), 'vue:3')
    const e = rouvrir(d, (v) => v !== 'vue:3')
    expect(ouvertes(e)).toContain('b')
  })
})

describe('réordonner en glissant', () => {
  it('déplace un onglet dans sa moitié', () => {
    const d = deplacer(une(['a', 'b', 'c']), 'a', 0, 2)
    expect(d.groupes[0].onglets).toEqual(['b', 'c', 'a'])
    expect(d.groupes[0].actif).toBe('a')
  })
  it('passe un onglet dans l’autre moitié, à la place voulue', () => {
    const d = scinder(une(['a', 'b', 'c']), 'c', 'droite')
    const e = deplacer(d, 'a', 1, 0)
    expect(e.groupes[0].onglets).toEqual(['b'])
    expect(e.groupes[1].onglets).toEqual(['a', 'c'])
    expect(e.focus).toBe(1)
  })
  it('referme la moitié laissée vide, et suit le focus', () => {
    const d = scinder(une(['a', 'b']), 'a', 'gauche')
    const e = deplacer(d, 'a', 1, 0)
    expect(e.groupes).toEqual([{ onglets: ['a', 'b'], actif: 'a' }])
    expect(e.focus).toBe(0)
  })
})

describe('scinder', () => {
  it('pose la vue dans une nouvelle moitié du côté voulu', () => {
    const d = scinder(une(['a', 'b', 'c'], 'b'), 'b', 'droite')
    expect(d.groupes).toEqual([
      { onglets: ['a', 'c'], actif: 'c' },
      { onglets: ['b'], actif: 'b' },
    ])
    const g = scinder(une(['a', 'b', 'c'], 'a'), 'c', 'gauche')
    expect(g.groupes[0]).toEqual({ onglets: ['c'], actif: 'c' })
    expect(g.groupes[1].actif).toBe('a')
    expect(g.focus).toBe(0)
  })
  it('ne scinde pas un onglet seul', () => {
    const d = une(['a'])
    expect(scinder(d, 'a', 'droite')).toBe(d)
  })
  it('ouvre de ce côté une vue fermée', () => {
    const d = scinder(une(['a']), 'plan', 'droite')
    expect(d.groupes).toEqual([
      { onglets: ['a'], actif: 'a' },
      { onglets: ['plan'], actif: 'plan' },
    ])
  })
  it('déjà scindé, déplace la vue dans la moitié visée', () => {
    const d = scinder(une(['a', 'b', 'c']), 'c', 'droite')
    const e = scinder(d, 'a', 'droite')
    expect(e.groupes[1].onglets).toEqual(['c', 'a'])
  })
  it('⌘\\ scinde l’onglet actif à droite, puis rassemble tout', () => {
    const d = basculerScission(une(['a', 'b', 'c'], 'b'))
    expect(d.groupes.map((g) => g.onglets)).toEqual([['a', 'c'], ['b']])
    const e = basculerScission(d)
    expect(e.groupes).toEqual([{ onglets: ['a', 'c', 'b'], actif: 'b' }])
  })
  it('garde une largeur raisonnable aux deux moitiés', () => {
    expect(redimensionner(initiale(), 95).taille).toBe(80)
    expect(redimensionner(initiale(), 5).taille).toBe(20)
  })
})

describe('les vues qui apparaissent seules', () => {
  it('s’ouvrent une fois sans passer devant', () => {
    const d = apparaitre(une(['ticket']), 'vue:4')
    expect(d.groupes[0]).toEqual({ onglets: ['ticket', 'vue:4'], actif: 'ticket' })
  })
  it('ne reviennent pas une fois fermées', () => {
    const d = fermer(apparaitre(une(['ticket']), 'vue:4'), 'vue:4')
    expect(ouvertes(apparaitre(d, 'vue:4'))).toEqual(['ticket'])
  })
  it('passent devant quand on le demande', () => {
    expect(visible(apparaitre(une(['ticket']), 'demo', true), 'demo')).toBe(true)
  })
})

describe('retenir et relire', () => {
  it('relit ce qu’elle a écrit', () => {
    const d = activer(scinder(une(['a', 'b']), 'b', 'droite'), 0)
    expect(lire(JSON.stringify(d))).toEqual(d)
  })
  it('rend la disposition de départ pour n’importe quoi d’illisible', () => {
    expect(lire('{pas du json')).toEqual(initiale())
    expect(lire(null)).toEqual(initiale())
    expect(lire('{"groupes":[]}')).toEqual(initiale())
  })
  it('remet d’aplomb une disposition abîmée : doublons, actif absent', () => {
    const d = lire(JSON.stringify({ groupes: [{ onglets: ['a', 'a', 'b'], actif: 'z' }, { onglets: ['b'] }], focus: 4 }))
    expect(d.groupes).toEqual([{ onglets: ['a', 'b'], actif: 'a' }])
    expect(d.focus).toBe(0)
  })
  it('oublie les aperçus effacés, jamais le ticket', () => {
    const d = nettoyer(une(['ticket', 'vue:1', 'vue:2'], 'vue:1'), (v) => v !== 'vue:1')
    expect(d.groupes[0]).toEqual({ onglets: ['ticket', 'vue:2'], actif: 'ticket' })
    expect(nettoyer(une(['vue:1']), () => false).groupes[0].onglets).toEqual(['ticket'])
  })
})

describe('poser', () => {
  it('ouvre une vue fermée à la place voulue', () => {
    const d = poser(une(['a', 'b']), 'plan', 0, 1)
    expect(d.groupes[0]).toEqual({ onglets: ['a', 'plan', 'b'], actif: 'plan' })
  })
  it('déplace une vue déjà ouverte', () => {
    const d = poser(une(['a', 'b', 'c']), 'c', 0, 0)
    expect(d.groupes[0].onglets).toEqual(['c', 'a', 'b'])
  })
})

describe('le menu du clic droit', () => {
  const deux = (): Disposition => ({
    ...une(['ticket', 'plan']),
    groupes: [
      { onglets: ['ticket', 'plan'], actif: 'ticket' },
      { onglets: ['modifs', 'fichiers'], actif: 'modifs' },
    ],
  })

  it('ferme les autres onglets de la moitié, et met celui-ci devant', () => {
    const d = fermerVoisins(une(['ticket', 'plan', 'modifs'], 'ticket'), 'plan', 'autres')
    expect(d.groupes).toEqual([{ onglets: ['plan'], actif: 'plan' }])
    expect(d.fermes).toEqual(['ticket', 'modifs'])
  })

  it('ferme à droite ou à gauche seulement', () => {
    const base = une(['ticket', 'plan', 'modifs', 'fichiers'], 'fichiers')
    expect(ouvertes(fermerVoisins(base, 'plan', 'droite'))).toEqual(['ticket', 'plan'])
    expect(ouvertes(fermerVoisins(base, 'modifs', 'gauche'))).toEqual(['modifs', 'fichiers'])
  })

  it('ne touche pas à l’autre moitié', () => {
    const d = fermerVoisins(deux(), 'plan', 'autres')
    expect(d.groupes).toEqual([
      { onglets: ['plan'], actif: 'plan' },
      { onglets: ['modifs', 'fichiers'], actif: 'modifs' },
    ])
  })

  it('ne fait rien quand il n’y a rien à fermer', () => {
    const base = une(['ticket', 'plan'])
    expect(voisins(base, 'plan', 'droite')).toEqual([])
    expect(fermerVoisins(base, 'plan', 'droite')).toBe(base)
  })

  it('déplace un onglet dans l’autre moitié, au bout', () => {
    const d = versAutreMoitie(deux(), 'plan')
    expect(d.groupes[0].onglets).toEqual(['ticket'])
    expect(d.groupes[1]).toEqual({ onglets: ['modifs', 'fichiers', 'plan'], actif: 'plan' })
    expect(d.focus).toBe(1)
  })

  it('referme la scission si la moitié quittée se vide', () => {
    const base = deux()
    const d = versAutreMoitie(versAutreMoitie(base, 'plan'), 'ticket')
    expect(d.groupes).toHaveLength(1)
    expect(d.groupes[0].onglets).toEqual(['modifs', 'fichiers', 'plan', 'ticket'])
  })

  it('ne déplace rien sans scission', () => {
    const base = une(['ticket', 'plan'])
    expect(versAutreMoitie(base, 'plan')).toBe(base)
  })
})
