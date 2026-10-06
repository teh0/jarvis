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

const FEATURE = `## Ce qu'on construit

Du point de vue de l'utilisateur, une ligne par comportement observable.

- je …
- je …

## Pourquoi maintenant

Le constat qui justifie ce travail : une mesure, une plainte, une dette qui
coûte. Si rien ne le justifie aujourd'hui, ce ticket peut attendre.

## Notes d'implémentation

Les contraintes connues, le préfactoring à inclure — et surtout ce qu'on ne
fait pas, quand la tentation est proche.

## Le plan

Les étapes, dans l'ordre. Chacune finit par un commit qui laisse la base verte,
et chacune peut partir en sous-agent avec une fenêtre neuve.

1. …
2. …

## Critères d'acceptation

- [ ] …
- [ ] …

## Vérification

Comment on constate que c'est fait : un test, un écran, une requête en base.
`

const BUG = `## Ce qu'on observe

Le symptôme vu de l'utilisateur : ce qu'il fait, ce qu'il voit, ce qu'il
devrait voir.

## Où ça se produit

Le fichier et la ligne, et le mécanisme exact. Pas une hypothèse : la lecture
du code.

## Depuis quand

Ce qui l'a introduit, ou la preuve que ça préexiste.

## Correctif attendu

Ce qu'on change. Et ce qu'on ne change pas.

## Critères d'acceptation

- [ ] …
- [ ] …

## Vérification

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
