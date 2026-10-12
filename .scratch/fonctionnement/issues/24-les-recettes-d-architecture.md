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

Précisé avec Theo (2026-10-12) : une recette est **un couple stack × architecture**, une base du
studio ; on ne couvre pas tout. Premier catalogue : **Flutter × Clean archi** (léger :
presentation → domain ← data), **SwiftUI × MVVM** (léger : View → ViewModel → Service), **Next.js ×
?** (recommandé : par features, comme le back-office de Basta). Hors catalogue : la règle de la
création (une architecture reconnue en une phrase, ou « À concevoir ») ; une base naît quand on
refait deux fois la même chose. Chaque base se pose comme un skill : benchmark des références lues
en entier (Flutter : Very Good Ventures, la doc d'architecture de Flutter ; SwiftUI : Apple,
Point-Free ; Next.js : la doc, bulletproof-react), la recette (texte, squelette, lint), un essai
sur un projet neuf mené par le parcours. Une base à la fois, Flutter d'abord.

Theo, 2026-10-12 : on appelle ça un **pack** (une stack et son architecture). L'architecture de
chaque pack est **ce qui se fait le mieux pour la stack**, établi par une recherche sur les
références de la communauté, pas par goût. Recherches lancées : Flutter, SwiftUI, Next.js
(`.scratch/fonctionnement/research/`).

Recherches rendues (`.scratch/fonctionnement/research/`) : Flutter (guide officiel, Riverpod 3,
go_router, freezed, import_lint + un test d'architecture), SwiftUI (MVVM allégé avec @Observable,
package Swift local pour la frontière, SwiftLint), Next.js (par features, data.ts serveur,
eslint-plugin-boundaries + server-only). Pas de MCP qui donne des architectures normalisées par
stack (vérifié le 2026-10-12) : les packs restent au studio. **Chaque pack déclare le MCP officiel
de sa stack**, proposé à la mise en place dans `.mcp.json` : `dart mcp-server` (Flutter), le
serveur MCP d'Xcode (SwiftUI), celui de Next.js ; Context7 pour la doc.
