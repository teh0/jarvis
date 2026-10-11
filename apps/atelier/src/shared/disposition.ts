/**
 * La disposition des onglets d'un ticket : quelles vues sont ouvertes, dans
 * quelle moitié, dans quel ordre, laquelle est devant, et la pile de celles
 * qu'on a fermées (⌘⇧T les rouvre, la plus récente d'abord).
 *
 * Tout se décide ici, sans React : l'écran appelle ces fonctions et range le
 * résultat. Elles ne modifient jamais leur entrée et rendent toujours une
 * disposition valide — au moins un onglet, une ou deux moitiés, aucune vue en
 * double. Voir docs/design/langage.md, « Onglets et dock ».
 */

/**
 * Une vue du ticket. Les documents ont un nom fixe ; un aperçu posé par une
 * session (outils `apercu` et `appareil`) est `vue:<id>` ; « figma »,
 * « navigateur » et « simulateur » sont les vues des outils quand il n'y a pas
 * encore d'aperçu à montrer.
 */
export type View = string

/** Les documents du ticket, dans l'ordre de la barre d'outils et de ⌥1…⌥6. */
export const DOCUMENTS = ['ticket', 'plan', 'journal', 'modifs', 'fichiers', 'demo'] as const
export type Document = (typeof DOCUMENTS)[number]

export const DOCUMENT_NAMES: Record<Document, string> = {
  ticket: 'Ticket',
  plan: 'Plan',
  journal: 'Journal',
  modifs: 'Modifs',
  fichiers: 'Fichiers',
  demo: 'Démo',
}

/** ⌥1 pour le ticket, ⌥6 pour la démo. */
export const documentShortcut = (d: Document): string => `⌥${DOCUMENTS.indexOf(d) + 1}`

export type Pane = { tabs: View[]; active: View }

export type Layout = {
  /** une moitié, ou deux côte à côte (gauche, droite) */
  panes: Pane[]
  /** la moitié où vont les raccourcis : ⌘W, ⌥1… */
  focus: number
  /** la part de la moitié gauche, en pour cent, quand il y en a deux */
  size: number
  /** les vues fermées, la plus récente en dernier */
  closed: View[]
  /** les vues apparues une fois d'elles-mêmes : fermées, elles ne reviennent pas seules */
  known: View[]
}

/** Ce qu'on ouvre la première fois : le ticket devant, puis ce qui se consulte. */
export const DEFAULT_OPEN_VIEWS: View[] = ['ticket', 'plan', 'modifs', 'fichiers']

/** Assez pour rouvrir tout ce qu'on a fermé dans une séance, pas plus. */
const CLOSED_STACK_MAX = 20

export function initialLayout(): Layout {
  return {
    panes: [{ tabs: [...DEFAULT_OPEN_VIEWS], active: 'ticket' }],
    focus: 0,
    size: 50,
    closed: [],
    known: [],
  }
}

/** Toutes les vues ouvertes, moitié gauche d'abord. */
export const openViews = (d: Layout): View[] => d.panes.flatMap((g) => g.tabs)

/** La moitié qui montre une vue, ou -1. */
export const paneOf = (d: Layout, v: View): number => d.panes.findIndex((g) => g.tabs.includes(v))

/** La vue devant, dans la moitié qui a le focus. */
export const active = (d: Layout): View => d.panes[d.focus]?.active ?? d.panes[0].active

/** Une vue est-elle à l'écran (ouverte ET devant dans sa moitié) ? */
export const visible = (d: Layout, v: View): boolean => d.panes.some((g) => g.active === v)

const dedupe = (l: View[]): View[] => [...new Set(l)]

/**
 * Remet d'aplomb : pas de moitié vide, une vue active qui est bien dans sa
 * moitié, un focus qui existe. Toutes les opérations finissent par là.
 */
function normalizeLayout(d: Layout): Layout {
  const seen = new Set<View>()
  let panes = d.panes
    .map((g) => {
      const tabs = g.tabs.filter((v) => !seen.has(v) && (seen.add(v), true))
      return { tabs: tabs, active: tabs.includes(g.active) ? g.active : (tabs[0] ?? '') }
    })
    .filter((g) => g.tabs.length > 0)
    .slice(0, 2)
  if (panes.length === 0) panes = [{ tabs: ['ticket'], active: 'ticket' }]
  const focus = Math.min(Math.max(0, d.focus), panes.length - 1)
  const size = Math.min(80, Math.max(20, Number.isFinite(d.size) ? d.size : 50))
  const openSet = new Set(panes.flatMap((g) => g.tabs))
  return {
    panes: panes,
    focus,
    size: size,
    closed: d.closed.filter((v) => !openSet.has(v)).slice(-CLOSED_STACK_MAX),
    known: dedupe(d.known),
  }
}

/**
 * Ouvrir une vue, ou l'afficher si elle l'est déjà : dans la moitié qui la
 * montre, sinon dans celle qui a le focus, juste après l'onglet actif.
 */
export function openView(d: Layout, v: View, pane?: number): Layout {
  const paneIndex = paneOf(d, v)
  if (paneIndex >= 0) {
    const panes = d.panes.map((g, i) => (i === paneIndex ? { ...g, active: v } : g))
    return normalizeLayout({ ...d, panes: panes, focus: paneIndex })
  }
  const target = Math.min(pane ?? d.focus, d.panes.length - 1)
  const panes = d.panes.map((g, i) => {
    if (i !== target) return g
    const after = g.tabs.indexOf(g.active) + 1
    const tabs = [...g.tabs.slice(0, after), v, ...g.tabs.slice(after)]
    return { tabs: tabs, active: v }
  })
  return normalizeLayout({ ...d, panes: panes, focus: target, closed: d.closed.filter((x) => x !== v) })
}

/** Rendre une moitié active, et une de ses vues. */
export function activatePane(d: Layout, pane: number, v?: View): Layout {
  const panes = d.panes.map((g, i) => (i === pane && v && g.tabs.includes(v) ? { ...g, active: v } : g))
  return normalizeLayout({ ...d, panes: panes, focus: pane })
}

/** Peut-on fermer cette vue ? Jamais la dernière : il reste toujours un onglet. */
export const closable = (d: Layout, v: View): boolean => openViews(d).length > 1 && paneOf(d, v) >= 0

/**
 * Fermer une vue : elle quitte sa moitié et va sur la pile. Rien n'est
 * supprimé. L'onglet voisin prend sa place (celui de droite, sinon celui de
 * gauche) ; une moitié vidée disparaît, et l'autre prend toute la largeur.
 */
export function closeView(d: Layout, v: View): Layout {
  if (!closable(d, v)) return d
  const paneIndex = paneOf(d, v)
  const panes = d.panes.map((g, i) => {
    if (i !== paneIndex) return g
    const k = g.tabs.indexOf(v)
    const tabs = g.tabs.filter((x) => x !== v)
    const active = g.active === v ? (tabs[k] ?? tabs[k - 1] ?? '') : g.active
    return { tabs: tabs, active: active }
  })
  const emptied = panes[paneIndex].tabs.length === 0
  return normalizeLayout({
    ...d,
    panes: panes,
    focus: emptied ? 0 : paneIndex,
    closed: [...d.closed.filter((x) => x !== v), v],
  })
}

/** Ce que « fermer les autres », « à droite » ou « à gauche » d'un onglet fermerait, dans sa moitié. */
export type Neighbors = 'autres' | 'droite' | 'gauche'

export function neighbors(d: Layout, v: View, which: Neighbors): View[] {
  const g = d.panes[paneOf(d, v)]
  if (!g) return []
  const k = g.tabs.indexOf(v)
  if (which === 'droite') return g.tabs.slice(k + 1)
  if (which === 'gauche') return g.tabs.slice(0, k)
  return g.tabs.filter((x) => x !== v)
}

/**
 * Le menu du clic droit d'un onglet : fermer les autres onglets de sa moitié,
 * ou ceux à sa droite, ou à sa gauche. L'onglet reste, et passe devant ; les
 * vues fermées vont sur la pile, dans l'ordre de la barre.
 */
export function closeNeighbors(d: Layout, v: View, which: Neighbors): Layout {
  const l = neighbors(d, v, which)
  if (l.length === 0) return d
  const paneIndex = paneOf(d, v)
  const panes = d.panes.map((g, i) =>
    i === paneIndex ? { tabs: g.tabs.filter((x) => !l.includes(x)), active: v } : g,
  )
  return normalizeLayout({
    ...d,
    panes: panes,
    focus: paneIndex,
    closed: [...d.closed.filter((x) => !l.includes(x)), ...l],
  })
}

/** Déplacer une vue dans l'autre moitié, au bout de ses onglets. Rien sans scission. */
export function moveToOtherPane(d: Layout, v: View): Layout {
  const from = paneOf(d, v)
  if (d.panes.length < 2 || from < 0) return d
  const to = 1 - from
  return moveView(d, v, to, d.panes[to].tabs.length)
}

/** ⌘⇧T : rouvrir la dernière vue fermée qui ne l'est pas déjà de nouveau. */
export function reopenView(d: Layout, exists: (v: View) => boolean = () => true): Layout {
  const stack = d.closed.filter((v) => paneOf(d, v) < 0 && exists(v))
  const v = stack.at(-1)
  if (!v) return d
  return openView({ ...d, closed: d.closed.filter((x) => x !== v) }, v)
}

/**
 * Glisser un onglet : à une place dans une moitié (la sienne ou l'autre). La
 * moitié qu'il quitte disparaît si elle se vide.
 */
export function moveView(d: Layout, v: View, pane: number, index: number): Layout {
  const from = paneOf(d, v)
  if (from < 0 || pane < 0 || pane >= d.panes.length) return d
  const without = d.panes.map((g) => ({ ...g, tabs: g.tabs.filter((x) => x !== v) }))
  // L'index se lit dans la liste SANS la vue : glisser vers la droite dans sa
  // propre moitié décale d'un cran ce qui suit.
  const target = without[pane]
  const i = Math.max(0, Math.min(index, target.tabs.length))
  without[pane] = { tabs: [...target.tabs.slice(0, i), v, ...target.tabs.slice(i)], active: v }
  if (from !== pane && d.panes[from].active === v) {
    const k = d.panes[from].tabs.indexOf(v)
    const rest = without[from].tabs
    without[from] = { ...without[from], active: rest[k] ?? rest[k - 1] ?? '' }
  }
  const emptied = without[from].tabs.length === 0
  const focus = emptied && from < pane ? pane - 1 : pane
  return normalizeLayout({ ...d, panes: without, focus })
}

/**
 * Poser une vue à une place précise — un onglet ou une icône de la barre
 * d'outils lâchés sur une barre d'onglets. Une vue fermée s'ouvre au passage.
 */
export function placeView(d: Layout, v: View, pane: number, index: number): Layout {
  if (pane < 0 || pane >= d.panes.length) return d
  const opened = paneOf(d, v) >= 0 ? d : openView(d, v, pane)
  return moveView(opened, v, pane, index)
}

/**
 * Scinder : poser une vue dans la moitié gauche ou droite. Avec une seule
 * moitié, la vue part dans une nouvelle moitié de ce côté — pourvu qu'il en
 * reste une autre derrière elle ; une vue fermée s'ouvre au passage.
 */
export function splitView(d: Layout, v: View, side: 'gauche' | 'droite'): Layout {
  const from = paneOf(d, v)
  if (d.panes.length === 2) {
    const target = side === 'gauche' ? 0 : 1
    if (from < 0) return openView(d, v, target)
    return from === target ? activatePane(d, target, v) : moveView(d, v, target, d.panes[target].tabs.length)
  }
  const only = d.panes[0]
  // Une seule vue en tout, déjà ouverte : rien à mettre de l'autre côté.
  if (from >= 0 && only.tabs.length < 2) return d
  const rest = only.tabs.filter((x) => x !== v)
  const k = only.tabs.indexOf(v)
  const remaining: Pane = {
    tabs: rest,
    active: only.active === v ? (rest[k] ?? rest[k - 1] ?? rest[0]) : only.active,
  }
  const newPane: Pane = { tabs: [v], active: v }
  return normalizeLayout({
    ...d,
    panes: side === 'gauche' ? [newPane, remaining] : [remaining, newPane],
    focus: side === 'gauche' ? 0 : 1,
    closed: d.closed.filter((x) => x !== v),
  })
}

/**
 * ⌘\ : scinder la vue active à droite, ou, déjà scindé, tout ramener dans une
 * seule moitié (la gauche d'abord, puis la droite, l'actif de la moitié qui
 * avait le focus devant).
 */
export function toggleSplit(d: Layout): Layout {
  if (d.panes.length === 1) return splitView(d, d.panes[0].active, 'droite')
  const activeView = active(d)
  return normalizeLayout({
    ...d,
    panes: [{ tabs: openViews(d), active: activeView }],
    focus: 0,
  })
}

/** Ce qu'on retient de la largeur des moitiés. */
export const resizePanes = (d: Layout, size: number): Layout => normalizeLayout({ ...d, size: size })

/**
 * Une vue apparaît d'elle-même — un aperçu que la session vient de poser, le
 * journal ou la démo quand ils commencent : elle s'ouvre une fois, sans passer
 * devant. Fermée ensuite, elle ne revient pas seule.
 */
export function autoOpen(d: Layout, v: View, toFront = false): Layout {
  if (d.known.includes(v)) return d
  const withKnown = { ...d, known: [...d.known, v] }
  if (paneOf(d, v) >= 0) return toFront ? openView(withKnown, v) : withKnown
  if (toFront) return openView(withKnown, v)
  const target = d.focus
  const panes = withKnown.panes.map((g, i) => (i === target ? { ...g, tabs: [...g.tabs, v] } : g))
  return normalizeLayout({ ...withKnown, panes: panes })
}

/** Retirer les vues qui n'existent plus (un aperçu effacé). Le ticket reste toujours. */
export function pruneViews(d: Layout, exists: (v: View) => boolean): Layout {
  const keep = (v: View): boolean => v === 'ticket' || exists(v)
  return normalizeLayout({
    ...d,
    panes: d.panes.map((g) => ({ ...g, tabs: g.tabs.filter(keep) })),
    closed: d.closed.filter(keep),
  })
}

/** Relire une disposition retenue ; n'importe quoi d'illisible rend la disposition de départ. */
export function readLayout(raw: string | null | undefined): Layout {
  if (!raw) return initialLayout()
  try {
    const o = JSON.parse(raw) as Partial<Layout>
    const stringList = (l: unknown): View[] =>
      Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string' && x !== '') : []
    const panes = Array.isArray(o.panes)
      ? o.panes.map((g) => ({ tabs: stringList(g?.tabs), active: typeof g?.active === 'string' ? g.active : '' }))
      : []
    if (panes.every((g) => g.tabs.length === 0)) return initialLayout()
    return normalizeLayout({
      panes: panes,
      focus: typeof o.focus === 'number' ? o.focus : 0,
      size: typeof o.size === 'number' ? o.size : 50,
      closed: stringList(o.closed),
      known: stringList(o.known),
    })
  } catch {
    return initialLayout()
  }
}
