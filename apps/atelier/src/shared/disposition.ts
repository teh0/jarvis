/**
 * La disposition des onglets d'un ticket : quelles vues sont ouvertes, dans
 * quelle moitié, dans quel ordre, laquelle est devant, et la pile de celles
 * qu'on a fermées (⌘⇧T les rouvre, la plus récente d'abord).
 *
 * Tout se décide ici, sans React : l'écran appelle ces fonctions et range le
 * résultat. Elles ne modifient jamais leur entrée et rendent toujours une
 * disposition valide — au moins un onglet, une ou deux moitiés, aucune vue en
 * double. Voir docs/design/langage.md, « Onglets et barre latérale ».
 */

/**
 * Une vue du ticket. Les documents ont un nom fixe ; un aperçu posé par une
 * session (outils `apercu` et `appareil`) est `vue:<id>` ; « figma »,
 * « navigateur » et « simulateur » sont les vues des outils quand il n'y a pas
 * encore d'aperçu à montrer.
 */
export type Vue = string

/** Les documents du ticket, dans l'ordre de la barre d'outils et de ⌥1…⌥6. */
export const DOCUMENTS = ['ticket', 'plan', 'journal', 'modifs', 'fichiers', 'demo'] as const
export type Document = (typeof DOCUMENTS)[number]

export const NOMS_DOCUMENTS: Record<Document, string> = {
  ticket: 'Ticket',
  plan: 'Plan',
  journal: 'Journal',
  modifs: 'Modifs',
  fichiers: 'Fichiers',
  demo: 'Démo',
}

/** ⌥1 pour le ticket, ⌥6 pour la démo. */
export const raccourciDocument = (d: Document): string => `⌥${DOCUMENTS.indexOf(d) + 1}`

export type Groupe = { onglets: Vue[]; actif: Vue }

export type Disposition = {
  /** une moitié, ou deux côte à côte (gauche, droite) */
  groupes: Groupe[]
  /** la moitié où vont les raccourcis : ⌘W, ⌥1… */
  focus: number
  /** la part de la moitié gauche, en pour cent, quand il y en a deux */
  taille: number
  /** les vues fermées, la plus récente en dernier */
  fermes: Vue[]
  /** les vues apparues une fois d'elles-mêmes : fermées, elles ne reviennent pas seules */
  connues: Vue[]
}

/** Ce qu'on ouvre la première fois : le ticket devant, puis ce qui se consulte. */
export const OUVERTES_PAR_DEFAUT: Vue[] = ['ticket', 'plan', 'modifs', 'fichiers']

/** Assez pour rouvrir tout ce qu'on a fermé dans une séance, pas plus. */
const PILE_MAX = 20

export function initiale(): Disposition {
  return {
    groupes: [{ onglets: [...OUVERTES_PAR_DEFAUT], actif: 'ticket' }],
    focus: 0,
    taille: 50,
    fermes: [],
    connues: [],
  }
}

/** Toutes les vues ouvertes, moitié gauche d'abord. */
export const ouvertes = (d: Disposition): Vue[] => d.groupes.flatMap((g) => g.onglets)

/** La moitié qui montre une vue, ou -1. */
export const groupeDe = (d: Disposition, v: Vue): number => d.groupes.findIndex((g) => g.onglets.includes(v))

/** La vue devant, dans la moitié qui a le focus. */
export const active = (d: Disposition): Vue => d.groupes[d.focus]?.actif ?? d.groupes[0].actif

/** Une vue est-elle à l'écran (ouverte ET devant dans sa moitié) ? */
export const visible = (d: Disposition, v: Vue): boolean => d.groupes.some((g) => g.actif === v)

const sansDoublon = (l: Vue[]): Vue[] => [...new Set(l)]

/**
 * Remet d'aplomb : pas de moitié vide, une vue active qui est bien dans sa
 * moitié, un focus qui existe. Toutes les opérations finissent par là.
 */
function aplomb(d: Disposition): Disposition {
  const vus = new Set<Vue>()
  let groupes = d.groupes
    .map((g) => {
      const onglets = g.onglets.filter((v) => !vus.has(v) && (vus.add(v), true))
      return { onglets, actif: onglets.includes(g.actif) ? g.actif : (onglets[0] ?? '') }
    })
    .filter((g) => g.onglets.length > 0)
    .slice(0, 2)
  if (groupes.length === 0) groupes = [{ onglets: ['ticket'], actif: 'ticket' }]
  const focus = Math.min(Math.max(0, d.focus), groupes.length - 1)
  const taille = Math.min(80, Math.max(20, Number.isFinite(d.taille) ? d.taille : 50))
  const ouv = new Set(groupes.flatMap((g) => g.onglets))
  return {
    groupes,
    focus,
    taille,
    fermes: d.fermes.filter((v) => !ouv.has(v)).slice(-PILE_MAX),
    connues: sansDoublon(d.connues),
  }
}

/**
 * Ouvrir une vue, ou l'afficher si elle l'est déjà : dans la moitié qui la
 * montre, sinon dans celle qui a le focus, juste après l'onglet actif.
 */
export function ouvrir(d: Disposition, v: Vue, groupe?: number): Disposition {
  const ou = groupeDe(d, v)
  if (ou >= 0) {
    const groupes = d.groupes.map((g, i) => (i === ou ? { ...g, actif: v } : g))
    return aplomb({ ...d, groupes, focus: ou })
  }
  const cible = Math.min(groupe ?? d.focus, d.groupes.length - 1)
  const groupes = d.groupes.map((g, i) => {
    if (i !== cible) return g
    const apres = g.onglets.indexOf(g.actif) + 1
    const onglets = [...g.onglets.slice(0, apres), v, ...g.onglets.slice(apres)]
    return { onglets, actif: v }
  })
  return aplomb({ ...d, groupes, focus: cible, fermes: d.fermes.filter((x) => x !== v) })
}

/** Rendre une moitié active, et une de ses vues. */
export function activer(d: Disposition, groupe: number, v?: Vue): Disposition {
  const groupes = d.groupes.map((g, i) => (i === groupe && v && g.onglets.includes(v) ? { ...g, actif: v } : g))
  return aplomb({ ...d, groupes, focus: groupe })
}

/** Peut-on fermer cette vue ? Jamais la dernière : il reste toujours un onglet. */
export const fermable = (d: Disposition, v: Vue): boolean => ouvertes(d).length > 1 && groupeDe(d, v) >= 0

/**
 * Fermer une vue : elle quitte sa moitié et va sur la pile. Rien n'est
 * supprimé. L'onglet voisin prend sa place (celui de droite, sinon celui de
 * gauche) ; une moitié vidée disparaît, et l'autre prend toute la largeur.
 */
export function fermer(d: Disposition, v: Vue): Disposition {
  if (!fermable(d, v)) return d
  const ou = groupeDe(d, v)
  const groupes = d.groupes.map((g, i) => {
    if (i !== ou) return g
    const k = g.onglets.indexOf(v)
    const onglets = g.onglets.filter((x) => x !== v)
    const actif = g.actif === v ? (onglets[k] ?? onglets[k - 1] ?? '') : g.actif
    return { onglets, actif }
  })
  const vide = groupes[ou].onglets.length === 0
  return aplomb({
    ...d,
    groupes,
    focus: vide ? 0 : ou,
    fermes: [...d.fermes.filter((x) => x !== v), v],
  })
}

/** Ce que « fermer les autres », « à droite » ou « à gauche » d'un onglet fermerait, dans sa moitié. */
export type Voisins = 'autres' | 'droite' | 'gauche'

export function voisins(d: Disposition, v: Vue, quoi: Voisins): Vue[] {
  const g = d.groupes[groupeDe(d, v)]
  if (!g) return []
  const k = g.onglets.indexOf(v)
  if (quoi === 'droite') return g.onglets.slice(k + 1)
  if (quoi === 'gauche') return g.onglets.slice(0, k)
  return g.onglets.filter((x) => x !== v)
}

/**
 * Le menu du clic droit d'un onglet : fermer les autres onglets de sa moitié,
 * ou ceux à sa droite, ou à sa gauche. L'onglet reste, et passe devant ; les
 * vues fermées vont sur la pile, dans l'ordre de la barre.
 */
export function fermerVoisins(d: Disposition, v: Vue, quoi: Voisins): Disposition {
  const l = voisins(d, v, quoi)
  if (l.length === 0) return d
  const ou = groupeDe(d, v)
  const groupes = d.groupes.map((g, i) =>
    i === ou ? { onglets: g.onglets.filter((x) => !l.includes(x)), actif: v } : g,
  )
  return aplomb({
    ...d,
    groupes,
    focus: ou,
    fermes: [...d.fermes.filter((x) => !l.includes(x)), ...l],
  })
}

/** Déplacer une vue dans l'autre moitié, au bout de ses onglets. Rien sans scission. */
export function versAutreMoitie(d: Disposition, v: Vue): Disposition {
  const de = groupeDe(d, v)
  if (d.groupes.length < 2 || de < 0) return d
  const vers = 1 - de
  return deplacer(d, v, vers, d.groupes[vers].onglets.length)
}

/** ⌘⇧T : rouvrir la dernière vue fermée qui ne l'est pas déjà de nouveau. */
export function rouvrir(d: Disposition, existe: (v: Vue) => boolean = () => true): Disposition {
  const pile = d.fermes.filter((v) => groupeDe(d, v) < 0 && existe(v))
  const v = pile.at(-1)
  if (!v) return d
  return ouvrir({ ...d, fermes: d.fermes.filter((x) => x !== v) }, v)
}

/**
 * Glisser un onglet : à une place dans une moitié (la sienne ou l'autre). La
 * moitié qu'il quitte disparaît si elle se vide.
 */
export function deplacer(d: Disposition, v: Vue, groupe: number, index: number): Disposition {
  const de = groupeDe(d, v)
  if (de < 0 || groupe < 0 || groupe >= d.groupes.length) return d
  const sans = d.groupes.map((g) => ({ ...g, onglets: g.onglets.filter((x) => x !== v) }))
  // L'index se lit dans la liste SANS la vue : glisser vers la droite dans sa
  // propre moitié décale d'un cran ce qui suit.
  const cible = sans[groupe]
  const i = Math.max(0, Math.min(index, cible.onglets.length))
  sans[groupe] = { onglets: [...cible.onglets.slice(0, i), v, ...cible.onglets.slice(i)], actif: v }
  if (de !== groupe && d.groupes[de].actif === v) {
    const k = d.groupes[de].onglets.indexOf(v)
    const reste = sans[de].onglets
    sans[de] = { ...sans[de], actif: reste[k] ?? reste[k - 1] ?? '' }
  }
  const vide = sans[de].onglets.length === 0
  const focus = vide && de < groupe ? groupe - 1 : groupe
  return aplomb({ ...d, groupes: sans, focus })
}

/**
 * Poser une vue à une place précise — un onglet ou une icône de la barre
 * d'outils lâchés sur une barre d'onglets. Une vue fermée s'ouvre au passage.
 */
export function poser(d: Disposition, v: Vue, groupe: number, index: number): Disposition {
  if (groupe < 0 || groupe >= d.groupes.length) return d
  const ouverte = groupeDe(d, v) >= 0 ? d : ouvrir(d, v, groupe)
  return deplacer(ouverte, v, groupe, index)
}

/**
 * Scinder : poser une vue dans la moitié gauche ou droite. Avec une seule
 * moitié, la vue part dans une nouvelle moitié de ce côté — pourvu qu'il en
 * reste une autre derrière elle ; une vue fermée s'ouvre au passage.
 */
export function scinder(d: Disposition, v: Vue, cote: 'gauche' | 'droite'): Disposition {
  const de = groupeDe(d, v)
  if (d.groupes.length === 2) {
    const cible = cote === 'gauche' ? 0 : 1
    if (de < 0) return ouvrir(d, v, cible)
    return de === cible ? activer(d, cible, v) : deplacer(d, v, cible, d.groupes[cible].onglets.length)
  }
  const seul = d.groupes[0]
  // Une seule vue en tout, déjà ouverte : rien à mettre de l'autre côté.
  if (de >= 0 && seul.onglets.length < 2) return d
  const reste = seul.onglets.filter((x) => x !== v)
  const k = seul.onglets.indexOf(v)
  const restant: Groupe = {
    onglets: reste,
    actif: seul.actif === v ? (reste[k] ?? reste[k - 1] ?? reste[0]) : seul.actif,
  }
  const neuf: Groupe = { onglets: [v], actif: v }
  return aplomb({
    ...d,
    groupes: cote === 'gauche' ? [neuf, restant] : [restant, neuf],
    focus: cote === 'gauche' ? 0 : 1,
    fermes: d.fermes.filter((x) => x !== v),
  })
}

/**
 * ⌘\ : scinder la vue active à droite, ou, déjà scindé, tout ramener dans une
 * seule moitié (la gauche d'abord, puis la droite, l'actif de la moitié qui
 * avait le focus devant).
 */
export function basculerScission(d: Disposition): Disposition {
  if (d.groupes.length === 1) return scinder(d, d.groupes[0].actif, 'droite')
  const actif = active(d)
  return aplomb({
    ...d,
    groupes: [{ onglets: ouvertes(d), actif }],
    focus: 0,
  })
}

/** Ce qu'on retient de la largeur des moitiés. */
export const redimensionner = (d: Disposition, taille: number): Disposition => aplomb({ ...d, taille })

/**
 * Une vue apparaît d'elle-même — un aperçu que la session vient de poser, le
 * journal ou la démo quand ils commencent : elle s'ouvre une fois, sans passer
 * devant. Fermée ensuite, elle ne revient pas seule.
 */
export function apparaitre(d: Disposition, v: Vue, devant = false): Disposition {
  if (d.connues.includes(v)) return d
  const connue = { ...d, connues: [...d.connues, v] }
  if (groupeDe(d, v) >= 0) return devant ? ouvrir(connue, v) : connue
  if (devant) return ouvrir(connue, v)
  const cible = d.focus
  const groupes = connue.groupes.map((g, i) => (i === cible ? { ...g, onglets: [...g.onglets, v] } : g))
  return aplomb({ ...connue, groupes })
}

/** Retirer les vues qui n'existent plus (un aperçu effacé). Le ticket reste toujours. */
export function nettoyer(d: Disposition, existe: (v: Vue) => boolean): Disposition {
  const garde = (v: Vue): boolean => v === 'ticket' || existe(v)
  return aplomb({
    ...d,
    groupes: d.groupes.map((g) => ({ ...g, onglets: g.onglets.filter(garde) })),
    fermes: d.fermes.filter(garde),
  })
}

/** Relire une disposition retenue ; n'importe quoi d'illisible rend la disposition de départ. */
export function lire(brut: string | null | undefined): Disposition {
  if (!brut) return initiale()
  try {
    const o = JSON.parse(brut) as Partial<Disposition>
    const chaines = (l: unknown): Vue[] =>
      Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string' && x !== '') : []
    const groupes = Array.isArray(o.groupes)
      ? o.groupes.map((g) => ({ onglets: chaines(g?.onglets), actif: typeof g?.actif === 'string' ? g.actif : '' }))
      : []
    if (groupes.every((g) => g.onglets.length === 0)) return initiale()
    return aplomb({
      groupes,
      focus: typeof o.focus === 'number' ? o.focus : 0,
      taille: typeof o.taille === 'number' ? o.taille : 50,
      fermes: chaines(o.fermes),
      connues: chaines(o.connues),
    })
  } catch {
    return initiale()
  }
}
