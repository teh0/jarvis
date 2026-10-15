# 025 · Une pièce, un skill

**Adoptée.** 2026-10-15. Remplace en partie [022](022-la-fondation-s-ecrit-les-mains-dans-le-code.md) :
la mise en place interroge dès le départ, et chaque pièce de la fondation a un seul skill qui l'écrit.

## Le problème
La 022 repoussait la plupart des pièces au premier besoin pour ne pas les deviner. La refonte de la
mise en place (un entretien mené par Jarvis, écran par écran) montre l'autre face : beaucoup de ce
que ces pièces disent, la personne le sait dès le départ — le coût surveillé, ce qui est à elle de
décider, l'ordre d'une livraison, le compte de test. Et chaque étape qui écrivait une pièce « au
premier besoin » avait sa propre façon de l'écrire : `demo` pour la connexion, `release` pour la
livraison, `foundation-update` pour les garde-fous et l'architecture. Quatre méthodes, qui divergeaient.

Les tests faits le 2026-10-15 sur Basta (une IA rédige chaque pièce sans skill, puis avec) montrent
où une IA seule se trompe : elle érige une habitude du code en règle, cite un outil qu'elle n'a pas
lancé, invente un compte ou une procédure faite à la main, oublie ce que seule l'équipe sait, et
recopie les ADR.

## La décision
**Chaque pièce a un seul skill qui l'écrit**, et tous ceux qui en ont besoin l'appellent :

| Pièce | Skill | Appelé par |
|---|---|---|
| `product.md` | `foundation-product` | la mise en place |
| `glossary.md` | `domain-modeling` | la mise en place, le plan |
| `guardrails.md` | `foundation-guardrails` | la mise en place, `foundation-update` |
| `architecture.md` | `foundation-architecture` | la mise en place, `foundation-update` |
| `jarvis.yaml` (les autres dépôts, les maquettes) | `foundation`, `foundation-product` | la mise en place, `foundation-update` |
| `sign-in.md` | `foundation-sign-in` | la mise en place, `demo` |
| `release.md` | `foundation-release` | la mise en place, `release` |
| le ménage, `AGENTS.md` | `foundation-tidy-up` | la mise en place, en dernier |

**La mise en place interroge dès le départ** sur ce que la personne sait (`foundation`, la carte des
pièces). **Ce que personne ne sait reste « À compléter »** : jamais deviné, il est rempli par
l'étape qui le rencontre, avec le même skill.

**Chaque skill de pièce est testé avant d'être écrit** : une IA le fait sans lui sur un vrai projet,
ses erreurs deviennent ce que le skill corrige, puis le même test repasse avec lui.

## Ce qu'on accepte
- L'entretien est plus long qu'une mise en place de quatre pièces. Il remplace des pièces devinées
  par des réponses, et des « À compléter » assumés.
- Créer le code d'un projet neuf (`scaffold`) n'a pas encore son skill : la mise en place montre
  les commandes et les lance sur un oui.
