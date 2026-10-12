# 17: Importer un projet avec l'IA, et « Prêt pour un premier ticket »

**What to build:** le départ « importer » de la même session et du même écran que la création (15) : on choisit un dossier (la liste des dépôts trouvés et « Choisir dans le Finder… » du tunnel actuel), le projet est déclaré, la session lit le dépôt, l'arbre montre le projet tel qu'il est (la détection, dossiers et sous-projets), la session ne demande que ce que le code ne dit pas et écrit le manifeste (depuis le code), la fiche (ses parties, avec un contrôle rapide), les serveurs MCP proposés, le workflow ; « Ajouter le projet » termine. Pour les deux départs, la dernière section de l'écran est « Prêt pour un premier ticket » : une ligne par prérequis et son état. « Ajouter un projet… » ouvre ce nouvel écran ; le tunnel en étapes n'est plus proposé (son code reste tant que des projets ont une mise en place à finir : « Reprendre » les y mène).

**Blocked by:** 15.

**Status:** done

**Décisions :** [Une seule init](../../onboarding/issues/16-une-seule-init.md), [La fiche](../../onboarding/issues/12-la-fiche-texte-libre-dans-jarvis.md), [Le manifeste vivant](../../onboarding/issues/15-le-manifeste-vivant.md).

- [x] Importer pol propose une fiche et un manifeste fidèles au code, sans rien restructurer. (Graines et arbre vérifiés sur pol en lecture seule ; la session réelle reste à regarder sur un vrai run.)
- [x] La fiche proposée s'enregistre dans la fiche du projet (avec son historique) quand Theo l'accepte.
- [x] « Prêt pour un premier ticket » dit ce qui manque, dans les deux départs.
- [x] Rien n'est écrit dans le dépôt importé sans validation.
- [x] Figma, dans les deux départs : la session demande s'il y a des maquettes et rattache les fichiers ou dossiers Figma du projet (lien collé si le compte n'est pas connecté ; Réglages › Comptes › Figma, ticket 09, sinon) ; une section Figma dans le détail, une ligne dans « Prêt pour un premier ticket » (facultative).
- [x] Les serveurs MCP, une étape à part (Theo, 2026-10-11) : la session propose ceux qui servent ce projet (stack, dépendances, services dont il parle), à partir du catalogue de `src/shared/mcp.ts` (proposalsFor) ; chacun avec son usage pour les agents et le nom de la variable de son jeton ; le nœud `.mcp.json` du détail les liste ; « Prêt pour un premier ticket » dit quels jetons restent à poser (présence de la variable, jamais sa valeur).
