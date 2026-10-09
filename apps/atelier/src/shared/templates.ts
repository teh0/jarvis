/**
 * Nos gabarits de ticket. Ils ne viennent pas de mattpocock : ils sont relevés
 * sur les tickets qui ont bien marché chez nous — #8, #9, #18, #20 de basta —
 * et gardent leurs sections, celles qui portaient vraiment de l'information.
 *
 * Un ticket est une unité de travail, et une unité de travail est une pull
 * request. Il n'y a pas de sous-ticket : le découpage vit dans « Le plan », et
 * chaque étape du plan part en sous-agent avec une fenêtre de contexte neuve.
 * C'est la même garantie que des issues filles, sans l'arborescence.
 */
export type TicketType = 'feature' | 'bug'

export type Template = {
  id: TicketType
  name: string
  /** le label GitHub qui le children — ceux-là existent déjà sur all nos dépôts */
  label: string
  tint: string
  hint: string
}

/**
 * Il n'y a PLUS DE GABARIT.
 *
 * Un ticket portait quatre sections imposées, que la normalisation devait
 * remplir. Deux d'entre elles — les contraintes, les critères — demandaient de
 * lire le code et de poser des questions, donc elles appartenaient au plan ; et
 * les imposer obligeait la normalisation à faire un travail qu'elle ne pouvait
 * pas faire, ou à écrire des titres vides.
 *
 * Ne reste du type que ce qui sert vraiment : un nom, une couleur sur le
 * tableau, et l'étiquette GitHub correspondante.
 */

export const TEMPLATES: Template[] = [
  {
    id: 'feature',
    name: 'Feature',
    label: 'enhancement',
    tint: '#4F46E5',
    hint: 'Ce qu’on veut construire, en une phrase',
  },
  {
    id: 'bug',
    name: 'Bug',
    label: 'bug',
    tint: '#BE123C',
    hint: 'Ce qui ne marche pas, en une phrase',
  },
]

export const model = (id: TicketType): Template => TEMPLATES.find((m) => m.id === id) ?? TEMPLATES[0]

/** Le type d'un ticket, lu sur ses labels. */
export function typeFromLabels(labels: string[]): TicketType | null {
  if (labels.includes('bug')) return 'bug'
  if (labels.includes('enhancement')) return 'feature'
  return null
}

/**
 * Le title vit dans le fichier, en première row, au format markdown. C'est ce
 * qui permet à l'agent de le rédiger avec les mêmes outils que le buffer : s'il
 * était un champ de l'interface, lui seul lui serait inaccessible.
 */
export function split(text: string): { title: string; body: string } {
  // UN SEUL dièse, suivi d'une espace. Sans ça, « ## Le symptôme » passait pour
  // un titre et rendait « # Le symptôme » — ce qui est arrivé le jour où le
  // corps a perdu sa première ligne.
  const m = text.match(/^#(?!#)[ \t]+(.*?)\r?\n/)
  if (!m) return { title: '', body: text }
  return { title: m[1].trim(), body: text.slice(m[0].length).replace(/^\s*\n/, '') }
}

export const join = (title: string, body: string): string =>
  `# ${title}\n\n${body.replace(/^\s*\n/, '')}`

/** Les cases à cocher d'un brouillon : cochées sur le total. */
export function criteria(file: string): { done: number; total: number } {
  const all = [...file.matchAll(/^[ \t]*[-*][ \t]+\[([ xX])\]/gm)]
  return { done: all.filter((m) => m[1] !== ' ').length, total: all.length }
}
