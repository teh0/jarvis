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
  /** les sections que l'agent doit écrire, dans l'ordre */
  sections: Section[]
}

/**
 * Un gabarit ne pose plus de texte dans le fichier : il décrit les sections que
 * l'agent doit écrire. Le texte d'un gabarit était une consigne adressée à lui,
 * et elle s'affichait à l'utilisateur — qui lisait le mode d'emploi au lieu du
 * ticket. Elle part donc où elle devait être : dans le prompt système.
 *
 * Le ticket est écrit à 100 % par l'agent. L'écran montre les sections attendues
 * en attente, et chacune apparaît quand elle est écrite.
 *
 * Les sections ne portent que ce dont la phase de plan a besoin. « Pourquoi
 * maintenant » et « Comment on vérifie » sont tombées : la première sert à
 * décider s'il faut faire le ticket, pas comment ; la seconde recouvrait les
 * critères. Une section qui serait toujours remplie de la même phrase ne mérite
 * pas d'exister.
 */
export type Section = { title: string; hint: string }

const FEATURE: Section[] = [
  {
    title: 'Le besoin',
    hint: "Du point de vue de l'utilisateur, une ligne par comportement observable. Ce qu'il peut faire après, qu'il ne pouvait pas avant.",
  },
  {
    title: 'Les contraintes',
    hint: "Ce qu'on ne fait pas, ce qu'on ne casse pas, ce qui est déjà fragile. Les bibliothèques qu'on n'ajoute pas, les migrations qu'on ne lance pas, le code dont on se méfie. C'est ce que l'agent ne peut pas deviner en lisant le dépôt.",
  },
  {
    title: 'Fini quand',
    hint: 'Des critères cochables, vérifiables un par un. Pas « ça marche » : ce qu\'on regarde pour le dire.',
  },
]

const BUG: Section[] = [
  {
    title: 'Le symptôme',
    hint: "Ce que l'utilisateur fait, ce qu'il voit, ce qu'il devrait voir.",
  },
  {
    title: 'Où ça se produit',
    hint: 'Le fichier et la ligne, et le mécanisme. Lu dans le code, jamais supposé. Si ce n\'est pas trouvable, écrire « non établi » plutôt qu\'une hypothèse.',
  },
  {
    title: 'Les contraintes',
    hint: "Ce qu'on ne touche pas, et ce qui est fragile autour.",
  },
  {
    title: 'Fini quand',
    hint: 'Des critères cochables : le symptôme a disparu, et rien à côté n\'a bougé.',
  },
]

export const TEMPLATES: Template[] = [
  {
    id: 'feature',
    name: 'Feature',
    label: 'enhancement',
    tint: '#4F46E5',
    hint: 'Ce qu’on veut construire, en une phrase',
    sections: FEATURE,
  },
  {
    id: 'bug',
    name: 'Bug',
    label: 'bug',
    tint: '#BE123C',
    hint: 'Ce qui ne marche pas, en une phrase',
    sections: BUG,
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
  const m = text.match(/^#[ \t]*(.*?)\r?\n/)
  if (!m) return { title: '', body: text }
  return { title: m[1].trim(), body: text.slice(m[0].length).replace(/^\s*\n/, '') }
}

export const join = (title: string, body: string): string =>
  `# ${title}\n\n${body.replace(/^\s*\n/, '')}`

/**
 * Les sections du gabarit qui manquent encore au brouillon.
 *
 * C'est le FICHIER qui dit si la normalisation est finie, pas l'agent : il peut
 * annoncer qu'il a terminé, le ticket ne l'est que si les sections y sont.
 */
export function missing(file: string, type: TicketType): Section[] {
  const body = split(file).body
  return model(type).sections.filter(
    (s) => !new RegExp(`^##[ \\t]*${s.title}[ \\t]*$`, 'im').test(body),
  )
}

/** Un ticket est prêt pour le plan quand il a un titre et toutes ses sections. */
export const readyToPlan = (file: string, type: TicketType): boolean =>
  split(file).title.trim().length > 0 && missing(file, type).length === 0

/** Les cases à cocher d'un brouillon : cochées sur le total. */
export function criteria(file: string): { done: number; total: number } {
  const all = [...file.matchAll(/^[ \t]*[-*][ \t]+\[([ xX])\]/gm)]
  return { done: all.filter((m) => m[1] !== ' ').length, total: all.length }
}
