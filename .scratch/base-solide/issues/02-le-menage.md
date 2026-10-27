# 02: Le ménage — code mort, galerie Système, shadcn libéré du bureau

**What to build:** l'interface ne garde que ce qu'elle affiche. Les fichiers inatteignables et les exports morts partent (l'ancien bureau, le gestionnaire de fenêtres et son test, les gadgets du bureau, les primitives shadcn inutilisées), la galerie « Système » et ses clés de traduction aussi. Les primitives shadcn ne dépendent plus de l'ancien bureau : l'aiguillage `desktopSurface` passe dans un module neutre, les menus ont un seul style, et les popups perdent la barre de titre XP pour un cadre façon Discord (titre, croix, sans « Fermer » écrit en dur).

**Blocked by:** 01.

**Status:** done — awaiting Theo's OK on dialogs

- [x] Les captures comparées passent à 0 pixel changé sur tous les écrans, sauf ceux qui montrent une popup.
- [ ] Les popups changées sont montrées à Theo en avant/après, et il les valide.
- [x] Les compteurs du gardien « fichiers inatteignables » et « exports morts » tombent à 0 et sont abaissés ; plus aucune primitive shadcn n'importe l'ancien bureau.
- [x] Les tests et la vérification de types passent ; l'app se lance dans le Jarvis d'essai sans erreur en console.

## Fait (2026-10-27)

- Partis : l'ancien bureau (`Desktop`, `Shade`, `TaskManager`), le gestionnaire de fenêtres (`windows.ts`) et son test, la fenêtre du bureau, les gadgets (`logoCells`, `tokensWidget`, `weekWidget`, `widgetFrame`), la galerie « Système » et ce qu'elle seule gardait en vie (`ProjectWindow`, `column`, `windowCard`, `illustrations`, deux échantillons), les primitives shadcn inutilisées (`progress`, `resizable`, `context-menu`), une trentaine d'exports morts, les règles CSS des seuls fichiers partis, les dépendances `react-rnd` et `react-resizable-panels`, 121 clés `system.*` et le bloc `taskManager.*` (les clés `system.sample.*` / `missionSample.*` restent : la mission d'exemple les lit). Environ 6 400 lignes en moins.
- `desktopSurface` devient `navigation` dans `lib/navigation.ts` (avec `AppId`, `ProjectTool`) ; les styles de menu passent dans `components/ui/menu.ts` ; le ⌘K prend le même style que les autres menus (titres de groupe sans capitales, ligne choisie éclairée comme au survol).
- La popup (`ui/dialog.tsx`) perd la barre de titre XP : un seul fond, son titre (`heading`) en haut à gauche et une croix discrète à droite, libellés par `t()` ; plus de « Fermer » ni « Annuler » écrits en dur. La bande XP des `AlertDialog` est partie aussi.
- Le gardien suivait mal un `export … from` placé après d'autres exports : corrigé (test ajouté).

Captures : 0 pixel changé partout sauf le ⌘K (voulu : « Système » retiré, titres de groupe, ligne choisie). Les sept écrans de la mission d'exemple montrent 113 × 19 px changés : la durée de la mission d'exemple, comptée depuis le chargement de la page (rechargée pour ce passage), pas une régression. Les popups à titre (mise en place d'un projet, « Tout arrêter », jeton MCP…) ne sont pas dans les captures : à regarder par Theo dans l'app.
