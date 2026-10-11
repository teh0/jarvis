import { describe, expect, it } from 'vitest'
import {
  activatePane,
  autoOpen,
  toggleSplit,
  moveView,
  closable,
  closeView,
  closeNeighbors,
  initialLayout,
  readLayout,
  pruneViews,
  openViews,
  openView,
  placeView,
  documentShortcut,
  resizePanes,
  reopenView,
  splitView,
  moveToOtherPane,
  visible,
  neighbors,
  type Layout,
} from './disposition'

const single = (tabs: string[], active = tabs[0]): Layout => ({
  panes: [{ tabs: tabs, active: active }],
  focus: 0,
  size: 50,
  closed: [],
  known: [],
})

describe('la disposition de départ', () => {
  it('ouvre le ticket devant, puis ce qui se consulte', () => {
    const d = initialLayout()
    expect(d.panes).toEqual([{ tabs: ['ticket', 'plan', 'modifs', 'fichiers'], active: 'ticket' }])
  })
  it('donne ⌥1 au ticket et ⌥6 à la démo', () => {
    expect(documentShortcut('ticket')).toBe('⌥1')
    expect(documentShortcut('demo')).toBe('⌥6')
  })
})

describe('ouvrir', () => {
  it('affiche une vue déjà ouverte sans la dupliquer', () => {
    const d = openView(single(['ticket', 'plan']), 'plan')
    expect(d.panes[0]).toEqual({ tabs: ['ticket', 'plan'], active: 'plan' })
  })
  it('pose une vue fermée juste après l’onglet actif, et la met devant', () => {
    const d = openView(single(['ticket', 'plan', 'modifs'], 'plan'), 'journal')
    expect(d.panes[0]).toEqual({ tabs: ['ticket', 'plan', 'journal', 'modifs'], active: 'journal' })
  })
  it('va dans la moitié qui a le focus', () => {
    const d = splitView(single(['ticket', 'plan']), 'plan', 'droite')
    const e = openView(d, 'modifs')
    expect(e.panes[1].tabs).toEqual(['plan', 'modifs'])
    expect(e.focus).toBe(1)
  })
  it('donne le focus à la moitié qui montre déjà la vue', () => {
    const d = splitView(single(['ticket', 'plan']), 'plan', 'droite')
    expect(openView(d, 'ticket').focus).toBe(0)
  })
  it('retire la vue de la pile des fermées', () => {
    const d = closeView(single(['ticket', 'plan']), 'plan')
    expect(openView(d, 'plan').closed).toEqual([])
  })
})

describe('fermer', () => {
  it('ne ferme jamais le dernier onglet', () => {
    const d = single(['ticket'])
    expect(closable(d, 'ticket')).toBe(false)
    expect(closeView(d, 'ticket')).toBe(d)
  })
  it('met le voisin de droite devant, sinon celui de gauche', () => {
    expect(closeView(single(['a', 'b', 'c'], 'b'), 'b').panes[0].active).toBe('c')
    expect(closeView(single(['a', 'b', 'c'], 'c'), 'c').panes[0].active).toBe('b')
  })
  it('garde l’actif quand on ferme un autre onglet', () => {
    expect(closeView(single(['a', 'b', 'c'], 'a'), 'c').panes[0].active).toBe('a')
  })
  it('pose la vue sur la pile, la plus récente en dernier, sans doublon', () => {
    let d = single(['a', 'b', 'c'])
    d = closeView(d, 'b')
    d = closeView(d, 'c')
    expect(d.closed).toEqual(['b', 'c'])
    d = closeView(openView(d, 'b'), 'b')
    expect(d.closed).toEqual(['c', 'b'])
  })
  it('referme la scission quand une moitié se vide', () => {
    const d = splitView(single(['ticket', 'plan']), 'plan', 'droite')
    const e = closeView(d, 'plan')
    expect(e.panes).toEqual([{ tabs: ['ticket'], active: 'ticket' }])
    expect(e.focus).toBe(0)
  })
  it('ne laisse pas fermer le dernier onglet, même scindé', () => {
    const d = splitView(single(['ticket', 'plan']), 'plan', 'droite')
    expect(closable(closeView(d, 'ticket'), 'plan')).toBe(false)
  })
})

describe('rouvrir (⌘⇧T)', () => {
  it('rouvre la dernière fermée, puis l’avant-dernière', () => {
    let d = single(['a', 'b', 'c'])
    d = closeView(closeView(d, 'b'), 'c')
    d = reopenView(d)
    expect(openViews(d)).toContain('c')
    expect(openViews(d)).not.toContain('b')
    d = reopenView(d)
    expect(openViews(d)).toContain('b')
    expect(reopenView(d)).toEqual(d)
  })
  it('saute une vue qui n’existe plus', () => {
    const d = closeView(closeView(single(['a', 'b', 'vue:3']), 'b'), 'vue:3')
    const e = reopenView(d, (v) => v !== 'vue:3')
    expect(openViews(e)).toContain('b')
  })
})

describe('réordonner en glissant', () => {
  it('déplace un onglet dans sa moitié', () => {
    const d = moveView(single(['a', 'b', 'c']), 'a', 0, 2)
    expect(d.panes[0].tabs).toEqual(['b', 'c', 'a'])
    expect(d.panes[0].active).toBe('a')
  })
  it('passe un onglet dans l’autre moitié, à la place voulue', () => {
    const d = splitView(single(['a', 'b', 'c']), 'c', 'droite')
    const e = moveView(d, 'a', 1, 0)
    expect(e.panes[0].tabs).toEqual(['b'])
    expect(e.panes[1].tabs).toEqual(['a', 'c'])
    expect(e.focus).toBe(1)
  })
  it('referme la moitié laissée vide, et suit le focus', () => {
    const d = splitView(single(['a', 'b']), 'a', 'gauche')
    const e = moveView(d, 'a', 1, 0)
    expect(e.panes).toEqual([{ tabs: ['a', 'b'], active: 'a' }])
    expect(e.focus).toBe(0)
  })
})

describe('scinder', () => {
  it('pose la vue dans une nouvelle moitié du côté voulu', () => {
    const d = splitView(single(['a', 'b', 'c'], 'b'), 'b', 'droite')
    expect(d.panes).toEqual([
      { tabs: ['a', 'c'], active: 'c' },
      { tabs: ['b'], active: 'b' },
    ])
    const g = splitView(single(['a', 'b', 'c'], 'a'), 'c', 'gauche')
    expect(g.panes[0]).toEqual({ tabs: ['c'], active: 'c' })
    expect(g.panes[1].active).toBe('a')
    expect(g.focus).toBe(0)
  })
  it('ne scinde pas un onglet seul', () => {
    const d = single(['a'])
    expect(splitView(d, 'a', 'droite')).toBe(d)
  })
  it('ouvre de ce côté une vue fermée', () => {
    const d = splitView(single(['a']), 'plan', 'droite')
    expect(d.panes).toEqual([
      { tabs: ['a'], active: 'a' },
      { tabs: ['plan'], active: 'plan' },
    ])
  })
  it('déjà scindé, déplace la vue dans la moitié visée', () => {
    const d = splitView(single(['a', 'b', 'c']), 'c', 'droite')
    const e = splitView(d, 'a', 'droite')
    expect(e.panes[1].tabs).toEqual(['c', 'a'])
  })
  it('⌘\\ scinde l’onglet actif à droite, puis rassemble tout', () => {
    const d = toggleSplit(single(['a', 'b', 'c'], 'b'))
    expect(d.panes.map((g) => g.tabs)).toEqual([['a', 'c'], ['b']])
    const e = toggleSplit(d)
    expect(e.panes).toEqual([{ tabs: ['a', 'c', 'b'], active: 'b' }])
  })
  it('garde une largeur raisonnable aux deux moitiés', () => {
    expect(resizePanes(initialLayout(), 95).size).toBe(80)
    expect(resizePanes(initialLayout(), 5).size).toBe(20)
  })
})

describe('les vues qui apparaissent seules', () => {
  it('s’ouvrent une fois sans passer devant', () => {
    const d = autoOpen(single(['ticket']), 'vue:4')
    expect(d.panes[0]).toEqual({ tabs: ['ticket', 'vue:4'], active: 'ticket' })
  })
  it('ne reviennent pas une fois fermées', () => {
    const d = closeView(autoOpen(single(['ticket']), 'vue:4'), 'vue:4')
    expect(openViews(autoOpen(d, 'vue:4'))).toEqual(['ticket'])
  })
  it('passent devant quand on le demande', () => {
    expect(visible(autoOpen(single(['ticket']), 'demo', true), 'demo')).toBe(true)
  })
})

describe('retenir et relire', () => {
  it('relit ce qu’elle a écrit', () => {
    const d = activatePane(splitView(single(['a', 'b']), 'b', 'droite'), 0)
    expect(readLayout(JSON.stringify(d))).toEqual(d)
  })
  it('rend la disposition de départ pour n’importe quoi d’illisible', () => {
    expect(readLayout('{pas du json')).toEqual(initialLayout())
    expect(readLayout(null)).toEqual(initialLayout())
    expect(readLayout('{"groupes":[]}')).toEqual(initialLayout())
  })
  it('remet d’aplomb une disposition abîmée : doublons, actif absent', () => {
    const d = readLayout(JSON.stringify({ panes: [{ tabs: ['a', 'a', 'b'], active: 'z' }, { tabs: ['b'] }], focus: 4 }))
    expect(d.panes).toEqual([{ tabs: ['a', 'b'], active: 'a' }])
    expect(d.focus).toBe(0)
  })
  it('oublie les aperçus effacés, jamais le ticket', () => {
    const d = pruneViews(single(['ticket', 'vue:1', 'vue:2'], 'vue:1'), (v) => v !== 'vue:1')
    expect(d.panes[0]).toEqual({ tabs: ['ticket', 'vue:2'], active: 'ticket' })
    expect(pruneViews(single(['vue:1']), () => false).panes[0].tabs).toEqual(['ticket'])
  })
})

describe('poser', () => {
  it('ouvre une vue fermée à la place voulue', () => {
    const d = placeView(single(['a', 'b']), 'plan', 0, 1)
    expect(d.panes[0]).toEqual({ tabs: ['a', 'plan', 'b'], active: 'plan' })
  })
  it('déplace une vue déjà ouverte', () => {
    const d = placeView(single(['a', 'b', 'c']), 'c', 0, 0)
    expect(d.panes[0].tabs).toEqual(['c', 'a', 'b'])
  })
})

describe('le menu du clic droit', () => {
  const twoPanes = (): Layout => ({
    ...single(['ticket', 'plan']),
    panes: [
      { tabs: ['ticket', 'plan'], active: 'ticket' },
      { tabs: ['modifs', 'fichiers'], active: 'modifs' },
    ],
  })

  it('ferme les autres onglets de la moitié, et met celui-ci devant', () => {
    const d = closeNeighbors(single(['ticket', 'plan', 'modifs'], 'ticket'), 'plan', 'autres')
    expect(d.panes).toEqual([{ tabs: ['plan'], active: 'plan' }])
    expect(d.closed).toEqual(['ticket', 'modifs'])
  })

  it('ferme à droite ou à gauche seulement', () => {
    const base = single(['ticket', 'plan', 'modifs', 'fichiers'], 'fichiers')
    expect(openViews(closeNeighbors(base, 'plan', 'droite'))).toEqual(['ticket', 'plan'])
    expect(openViews(closeNeighbors(base, 'modifs', 'gauche'))).toEqual(['modifs', 'fichiers'])
  })

  it('ne touche pas à l’autre moitié', () => {
    const d = closeNeighbors(twoPanes(), 'plan', 'autres')
    expect(d.panes).toEqual([
      { tabs: ['plan'], active: 'plan' },
      { tabs: ['modifs', 'fichiers'], active: 'modifs' },
    ])
  })

  it('ne fait rien quand il n’y a rien à fermer', () => {
    const base = single(['ticket', 'plan'])
    expect(neighbors(base, 'plan', 'droite')).toEqual([])
    expect(closeNeighbors(base, 'plan', 'droite')).toBe(base)
  })

  it('déplace un onglet dans l’autre moitié, au bout', () => {
    const d = moveToOtherPane(twoPanes(), 'plan')
    expect(d.panes[0].tabs).toEqual(['ticket'])
    expect(d.panes[1]).toEqual({ tabs: ['modifs', 'fichiers', 'plan'], active: 'plan' })
    expect(d.focus).toBe(1)
  })

  it('referme la scission si la moitié quittée se vide', () => {
    const base = twoPanes()
    const d = moveToOtherPane(moveToOtherPane(base, 'plan'), 'ticket')
    expect(d.panes).toHaveLength(1)
    expect(d.panes[0].tabs).toEqual(['modifs', 'fichiers', 'plan', 'ticket'])
  })

  it('ne déplace rien sans scission', () => {
    const base = single(['ticket', 'plan'])
    expect(moveToOtherPane(base, 'plan')).toBe(base)
  })
})
