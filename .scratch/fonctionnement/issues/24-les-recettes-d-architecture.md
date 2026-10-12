# Les recettes d'architecture, une par stack

Type: prototype
Status: open
Blocked by:

## Question

Theo, 2026-10-12 : pour les projets neufs, imposer une architecture (clean archi, hexagonale) à un
degré simplifié ; mieux, **une stack mène automatiquement à une architecture**, avec sa doc.
Revient sur la note de la carte « les recettes naissent de la répétition, jamais imposées » : elles
sont imposées pour les projets neufs.

Piste posée en séance : une recette par stack, dans le plugin (`recipes/<stack>/`) — `recipe.yaml`
(la stack, le degré léger ou complet, les dossiers), `architecture.md` (les couches, qui appelle
qui, pourquoi ; copié dans `.jarvis/`), `skeleton/` (posé par le scaffold), `lint/` (la règle
d'imports, branchée sur `verify` : custom_lint pour Dart, dependency-cruiser pour TS). La mise en
place d'un projet neuf prend la recette de la stack de chaque partie. À l'import, une question
fermée par partie : garder l'architecture du projet si elle est cohérente (recommandé : deux
architectures dans une partie, c'est le pire), la recette pour le code neuf, ou tout migrer d'abord.

À trancher : la première stack (recommandé : Flutter), le contenu exact de sa recette et son degré,
la forme du lint, la question à l'import. Essai : un vrai projet neuf du studio, ou une partie de
Basta en lecture.
