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
export type TypeTicket = 'feature' | 'bug'

export type Modele = {
  id: TypeTicket
  nom: string
  /** le label GitHub qui le porte — ceux-là existent déjà sur tous nos dépôts */
  label: string
  teinte: string
  amorce: string
  corps: string
}

/**
 * Les gabarits ne portent QUE les sections de la phase de normalisation : ce
 * qu'on veut, où, et comment on saura que c'est fait. Le « comment on s'y
 * prend » appartient à la phase de plan, et il vit dans son propre fichier,
 * pas dans le corps de l'issue.
 *
 * Une section qu'on ne sait pas remplir se marque « non établi ». Un trou nommé
 * vaut mieux qu'une réponse inventée pour pouvoir s'arrêter.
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

export const MODELES: Modele[] = [
  {
    id: 'feature',
    nom: 'Feature',
    label: 'enhancement',
    teinte: '#4F46E5',
    amorce: 'Ce qu’on veut construire, en une phrase',
    corps: FEATURE,
  },
  {
    id: 'bug',
    nom: 'Bug',
    label: 'bug',
    teinte: '#BE123C',
    amorce: 'Ce qui ne marche pas, en une phrase',
    corps: BUG,
  },
]

export const modele = (id: TypeTicket): Modele => MODELES.find((m) => m.id === id) ?? MODELES[0]

/** Le type d'un ticket, lu sur ses labels. */
export function typeDe(labels: string[]): TypeTicket | null {
  if (labels.includes('bug')) return 'bug'
  if (labels.includes('enhancement')) return 'feature'
  return null
}

/**
 * Le titre vit dans le fichier, en première ligne, au format markdown. C'est ce
 * qui permet à l'agent de le rédiger avec les mêmes outils que le reste : s'il
 * était un champ de l'interface, lui seul lui serait inaccessible.
 */
export function decoupe(texte: string): { titre: string; corps: string } {
  const m = texte.match(/^#[ \t]*(.*?)\r?\n/)
  if (!m) return { titre: '', corps: texte }
  return { titre: m[1].trim(), corps: texte.slice(m[0].length).replace(/^\s*\n/, '') }
}

export const assemble = (titre: string, corps: string): string =>
  `# ${titre}\n\n${corps.replace(/^\s*\n/, '')}`
