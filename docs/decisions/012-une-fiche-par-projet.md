# 012 · Une fiche par projet, écrite avec l'IA et testée à l'import

> **Remplacée** par la fondation `.jarvis/` ([018](018-lia-deduit-la-fondation-prescrit.md), [022](022-la-fondation-s-ecrit-les-mains-dans-le-code.md)) ; la fiche projet a disparu du code avec [023](023-la-session-porte-le-ticket.md).

**Adoptée.** 2026-10-10. Complète [005](005-variables-par-projet.md).

## Le problème
Pour prouver qu'un ticket est réglé, l'IA doit lancer l'application, s'y connecter et refaire le
parcours. Sur un projet mobile, c'est le point dur : quel simulateur, quel compte de test, quel
environnement. Sans ces réponses, la démo n'a jamais lieu.

L'exemple qui l'a montré : un client choisit 4 repas et 1 petit-déjeuner, et la liste affiche un
petit-déjeuner de plus, à 0. La preuve par un test unitaire ne demande rien. La preuve à l'écran
demande un simulateur, un compte, et des données proches de celles du client.

## La décision
**Chaque projet a une fiche**, écrite une fois, que l'IA lit pour la démo. Elle répond à des
questions que tout projet peut se poser, pas à des questions de mobile :

| Question | App Flutter | Back-office web | API |
|---|---|---|---|
| Comment je le lance ? | `flutter run` | `pnpm dev` | `pnpm start:dev` |
| Où je vois le résultat ? | simulateur | navigateur | terminal |
| Comment j'y entre ? | compte de test | compte admin de dev | jeton d'API |
| Comment je vérifie que rien n'est cassé ? | `flutter test` | `pnpm test` | `pnpm test:e2e` |
| Ce que je ne touche jamais | la prod | les paiements | la base partagée |

Chaque réponse peut être sautée. Une librairie n'a pas de « où je vois ».

**La fiche se remplit à l'import du projet, et c'est l'IA qui mène l'échange.** Elle lit le dépôt
d'abord, et ne te pose que ce que le code ne dit pas, en cartes dans l'atelier, avec sa
recommandation.

**La fiche est testée avant d'être acceptée.** L'IA lance l'app, se connecte et fait une capture.
Une fiche jamais essayée tombe en panne le jour du premier vrai ticket, quand personne n'est là.

**Aucun secret dans la fiche.** Le mot de passe du compte de test reste dans un `.env` du projet ou
dans le trousseau. La fiche dit où le trouver.

## Ce qu'on accepte
Le déploiement n'y est pas encore. Il viendra avec la sortie du ticket.

## Complément du 2026-10-11 : les monorepos

Toujours **une fiche par projet**, même pour un monorepo : les champs en texte libre ont un
paragraphe par sous-projet (« App : `flutter run` dans `apps/mobile` … Back-office : `pnpm dev` dans
`apps/admin` … »). Les garde-fous et la livraison restent au niveau du projet. Seul changement :
**« Voir » devient une liste** (simulateur iOS + navigateur chez pol) ; l'agent de démo choisit
selon ce que touche le ticket, et l'atelier ouvre le panneau qui va avec.

## Complément du 2026-10-11 : l'essai, allégé

« Essayée avant d'être gardée » coûtait un build et un simulateur pendant la mise en place. Dans
le tunnel, l'agent fait un **contrôle rapide** sans rien construire : la commande de lancement
existe, les fichiers cités sont là, l'endroit du mot de passe de test existe (sans le lire). L'**essai
complet** (lancer, voir, entrer, capture) part sur le bouton « Essayer la fiche », sinon à la
première démo, comme aujourd'hui.
