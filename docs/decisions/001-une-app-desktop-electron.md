# 001 · Une app desktop, en Electron

**Adoptée pour le socle.** Octobre 2026. Sa règle « l'app est une vue, les tickets restent sur GitHub » est **renversée par [013](013-ce-qui-reste-dans-latelier.md)**.

## Le besoin
Voir ce qui tourne sur tous les projets en parallèle, et réunir en un seul endroit les
demandes d'approbation. Aujourd'hui elles sont éparpillées : il faut ouvrir un onglet par
projet, et une session qui attend une décision peut y rester des jours.

**Mesuré** : deux sessions de fond trouvées à l'état `blocked` depuis plusieurs jours, mortes
avec un redémarrage, leur question perdue. `claude agents` les affichait encore comme bloquées
alors que le socket du daemon n'existait plus.

## La décision
Une application de bureau, sur le socle d'Orca : **Electron + React + Vite + Tailwind**, avec
`node-pty` et `@xterm/headless` pour les terminaux.

## Pourquoi ce socle
Orca est ouvert, sous licence MIT, et son `package.json` donne la recette : Electron 43, React
19, Vite rolldown, Tailwind 4, shadcn, `node-pty`, `@xterm/headless`, et surtout
**`@anthropic-ai/claude-agent-sdk`**. C'est le socle de VS Code, Cursor et Windsurf : très
répandu, très documenté, et on a un modèle à côté quand on bloque.

Flutter desktop avait du sens — c'est la langue du studio — mais aucun modèle open source
comparable n'existe pour ce type d'app.

## Ce qu'on accepte
C'est le premier vrai logiciel du projet. Ça casse la propriété « que des skills, ça s'installe
partout » qu'on aimait chez mattpocock. Il y aura un processus à garder vivant.

**La règle qui empêche la dérive** : l'app est une **vue**, jamais une source de vérité. Les
tickets restent sur GitHub, la config dans les dépôts, les décisions dans des fichiers. Si l'app
meurt, rien n'est perdu et la chaîne continue de tourner en ligne de commande. Le jour où l'état
vit *dans* l'app, c'est devenu une usine à gaz.
