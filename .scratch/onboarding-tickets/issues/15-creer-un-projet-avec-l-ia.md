# 15: Créer un projet avec l'IA : la session, ses outils, l'écran branché

**What to build:** la création d'un projet de zéro menée par une **vraie session Claude**, sans encore rien créer sur le disque. Une nouvelle phase de session `creation`, lancée par Jarvis avec `methods/creation.md` dans sa consigne ; des outils MCP de **normalisation** (poser / modifier / retirer une partie, sa stack, son architecture, un choix structurant, un serveur MCP proposé, une partie du manifeste, le nom et le dépôt ; chacun avec son pourquoi) qui écrivent un **brouillon de projet** en base ; l'écran de la maquette validée (`prototype/creation`, `PrototypeCreation.tsx`) branché pour de vrai : la conversation à gauche est la vue lisible de la session (questions en cartes par `ask`), l'arbre et le détail à droite lisent le brouillon en direct ; une correction faite à droite passe la décision en « retenue » et est envoyée à la session comme un message. « Créer le projet… » montre la liste des commandes qui seraient lancées mais reste désactivé (création réelle : ticket suivant).

**Blocked by:** None (can start immediately).

**Status:** done

**Décisions :** [La mise en place menée par l'IA](../../onboarding/issues/14-la-mise-en-place-menee-par-l-ia.md), [Le manifeste vivant](../../onboarding/issues/15-le-manifeste-vivant.md), [Créer un projet de zéro : un tunnel pour itérer](../../onboarding/issues/13-creer-un-projet-en-iterant.md).

- [x] « Nouveau projet » (depuis la page Projets et ⌘K) ouvre l'écran et lance la session ; on décrit le projet dans la zone du bas.
- [x] Chaque décision écrite par la session apparaît à droite sans recharger, avec son pourquoi et son état.
- [x] Une valeur corrigée à droite devient « retenue » et la session en est prévenue.
- [x] Quitter puis revenir retrouve la session et le brouillon.
- [x] Rien n'est créé sur le disque ni sur GitHub.
- [x] Figma, dans les deux départs : la session demande s'il y a des maquettes et rattache les fichiers ou dossiers Figma du projet (lien collé si le compte n'est pas connecté ; Réglages › Comptes › Figma, ticket 09, sinon) ; une section Figma dans le détail, une ligne dans « Prêt pour un premier ticket » (facultative).
- [x] Les serveurs MCP, une étape à part (Theo, 2026-10-11) : la session propose ceux qui servent ce projet (stack, dépendances, services dont il parle), à partir du catalogue de `src/shared/mcp.ts` (proposalsFor) ; chacun avec son usage pour les agents et le nom de la variable de son jeton ; le nœud `.mcp.json` du détail les liste ; « Prêt pour un premier ticket » dit quels jetons restent à poser (présence de la variable, jamais sa valeur).
