# 016 · Un workflow 100 % Jarvis, sans workflow tiers

**Adoptée.** 2026-10-12. Renverse [011](011-les-workflows-se-branchent-par-une-fiche.md) sur un
point : on ne branche plus de workflow tiers. Ce que 011 garde (Jarvis lit et affiche les documents
du workflow sans les traduire, Claude d'abord) reste à revoir avec le socle commun des sessions.

## Le problème
Brancher Superpowers devait nous éviter d'entretenir une méthode. La photo de l'existant
(« Jarvis sous le capot », 2026-10-12) montre ce que ça coûte vraiment :

- **la souplesse n'est pas utilisée** : un seul workflow branché, en copie figée (7.0.0), jamais
  mise à jour d'amont ; Matt Pocock n'a jamais été branché ;
- **Jarvis se protège de son propre workflow** : Superpowers pose ses questions en texte, propose
  une fusion locale, committe sa spec dans le dépôt, efface son journal ; chaque fois une consigne
  ou une exclusion pour le corriger (voir la fin de 011) ;
- **les workflows existants sont trop différents fonctionnellement** (Theo) : chacun a ses étapes,
  ses documents, sa façon de poser une question et de finir ; les faire coexister avec le parcours
  de Jarvis (le ticket, la démo, la PR, la livraison) demande un adaptateur par workflow ;
- **la session qui code ne connaît pas Jarvis** : environ 90 lignes de consigne, aucune méthode,
  tout son savoir-faire vient d'un workflow qui ignore la démo, la fiche, la fondation et la PR.

## La décision
**Jarvis a son propre workflow, écrit par le studio**, qui reprend les meilleures idées de
Superpowers et de Matt Pocock (le plan, les tests d'abord, l'entretien, la relecture, un sous-agent
neuf par tâche) **réécrites pour Jarvis**, sans les brancher. On ne branche plus de workflow tiers ;
une idée qu'on aime ailleurs, on la reprend.

## Ce qu'on accepte
**Entretenir la méthode nous-mêmes**, la raison exacte pour laquelle 011 l'avait écartée. Pour que
le temps ne reparte pas dans la méthode :

- **ne pas partir d'une page blanche** : la copie figée de Superpowers (MIT) est déjà à nous ; on la
  réécrit morceau par morceau, ce qui marche restant en place ;
- **chaque changement de méthode se juge sur de vrais tickets** (base, transcripts), pas sur le
  papier ;
- **la méthode reste petite** : ce que la machine peut vérifier va au lint et aux tests, pas au
  texte.

## Ce qui reste ouvert
La forme du workflow (ses étapes, ses skills, ce qui reste de la fiche de workflow) se décide sur la
carte « Le fonctionnement de Jarvis », avec le socle commun des sessions.
