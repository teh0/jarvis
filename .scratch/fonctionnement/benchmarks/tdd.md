# Benchmark : le skill tdd

Lus en entier : Superpowers `test-driven-development` (SKILL.md, writing-good-tests.md),
Superpowers `verification-before-completion`, Matt Pocock `tdd` (SKILL.md, tests.md, mocking.md,
agents/openai.yaml). Pour le ton : nos `plan`, `implement`, `implementer-prompt.md`, `cleanup`.

Contexte : `tdd` n'est pas une étape. L'implémenteur que `implement` lance pour chaque tâche
l'utilise ; `plan` aussi, pour le test rouge d'un bug. La plupart du temps le plan a déjà écrit le
test : le skill dit comment le faire tourner honnêtement, et comment en écrire un quand il manque.

| Ce qu'ils font | Repris | Laissé, et pourquoi |
|---|---|---|
| SP : loi d'airain, pas de code de production sans test rouge d'abord | Oui | « Du code écrit avant ? Supprime-le » : dit plus court, « recommence depuis le test » |
| SP : vérifier le rouge, il échoue (pas une erreur), pour la raison attendue | Oui, c'est le cœur : la raison écrite avant de lancer | |
| SP : un test qui passe tout de suite teste l'existant | Oui | |
| SP : vert minimal, pas d'option en plus (YAGNI) | Oui | |
| SP : refactor après le vert seulement, rester vert | Oui, court | |
| Matt : le refactor n'est pas dans la boucle, il va à la relecture | Non | Nos tâches sont petites ; un nettoyage local reste dans la tâche, le reste est à `review` |
| SP : « autres tests » veut dire la suite du projet, tout échec nommé | La commande de vérification de la tâche, l'échec nommé | La suite complète : `implement` la lance une fois à la fin |
| Matt : tester au point d'appui (seam) public, par le comportement, survit au refactor | Oui : le plus haut point d'appui qui prouve le comportement | « Faire valider les points d'appui par l'utilisateur » : le plan les a fixés, sinon l'`answerer` |
| Matt : tranches verticales, un test, un code, recommencer | Oui | |
| SP + Matt : test tautologique, valeur attendue recalculée comme le code | Oui : des littéraux | |
| SP : nommer le changement de production qui ferait échouer le test | Oui, une question avant d'écrire | La porte complète en pseudo-code |
| SP : n'affirmer jamais sur un mock ; mocker au bon niveau, structure complète | Oui, trois lignes | Les exemples MCP |
| Matt : mocker aux frontières du système seulement (API externe, temps, hasard) | Oui | Les conseils d'injection de dépendances : du design, pas du test |
| SP : pas de méthode réservée aux tests dans une classe de production | Oui, une ligne | |
| SP : test de mutation mental en fin de tâche | Oui, une ligne | |
| SP `verification-before-completion` : identifier, lancer, lire, puis affirmer | Oui : « lancer la commande et voir la sortie » | |
| SP : exceptions demandées à l'humain (prototype, config, généré) | Les cas listés | Demander à l'humain : c'est l'`answerer`, puis l'appelant |
| SP : tableau des rationalisations, signaux d'alarme | Le tableau final | Les longues explications |
| SP : « Code existant sans tests ? Ajoute des tests » | Non | Élargit la tâche ; hors périmètre du plan |

**Conclusion** : Superpowers pour la boucle et la preuve (rouge pour la raison écrite, vert vu à
l'écran), Matt pour où mettre le test (le point d'appui public, par le comportement, tranche par
tranche) ; on laisse ce qui demande un humain ou élargit la tâche.
