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
  body: string
}

/**
 * Les gabarits ne portent QUE les sections de la phase de normalisation : ce
 * qu'on veut, où, et comment on saura que c'est fait. Le « comment on s'y
 * prend » appartient à la phase de plan, et il vit dans son propre file,
 * pas dans le body de l'issue.
 *
 * Une section qu'on ne sait pas fill se marque « non établi ». Un trou nommé
 * vaut mieux qu'une réponse inventée pour can s'arrêter.
 */
const FEATURE = `# 

## Ce qu'on construit

Du point de vue de l'utilisateur, une ligne par comportement observable.

- je …
- je …

## Pourquoi maintenant

Le constat qui justifie ce travail : une mesure, une plainte, une dette qui
coûte. Si rien ne le justifie aujourd'hui, ce ticket peut attendre.

## Ce qu'on ne fait pas

Ce qui est proche, et volontairement laissé de côté. Cette section évite la
moitié des dérives.

## Critères d'acceptation

- [ ] …
- [ ] …

## Comment on vérifie

Ce qu'on regarde pour dire que c'est fait : un écran, un test, une requête en
base. Nommer le compte ou la donnée de test quand il en faut un.
`

const BUG = `# 

## Ce qu'on observe

Le symptôme vu de l'utilisateur : ce qu'il fait, ce qu'il voit, ce qu'il
devrait voir.

## Où ça se produit

Le fichier et la ligne, et le mécanisme. Lu dans le code, pas supposé.

## Depuis quand

Ce qui l'a introduit, ou la preuve que ça préexiste. « Non établi » est une
réponse acceptable : tout n'est pas datable.

## Piste

Si le correctif est évident sans avoir à concevoir quoi que ce soit, l'écrire
ici. Sinon laisser vide — c'est le travail de la phase de plan.

## Critères d'acceptation

- [ ] …
- [ ] …

## Comment on vérifie

Comment on constate que c'est réparé, et qu'on n'a rien cassé à côté.
`

export const TEMPLATES: Template[] = [
  {
    id: 'feature',
    name: 'Feature',
    label: 'enhancement',
    tint: '#4F46E5',
    hint: 'Ce qu’on veut construire, en une phrase',
    body: FEATURE,
  },
  {
    id: 'bug',
    name: 'Bug',
    label: 'bug',
    tint: '#BE123C',
    hint: 'Ce qui ne marche pas, en une phrase',
    body: BUG,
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
