# 18: Figma : plusieurs comptes, l'affichage, l'accès MCP par Framelink

**What to build:** la brique Figma, selon la décision « Figma : l'affichage et l'accès MCP » et la recherche `docs/recherche/figma-framelink-et-affichage.md` (branche `research/figma-framelink`, section « Recommandation pour l'implémentation », qui fait foi pour les détails techniques) :
1. **Réglages › Comptes › Figma** : une liste de comptes (nom, ex. « Les Ignobles », « Basta »). Pour chacun deux lignes : **« Affichage »** (connexion web dans la partition `persist:figma-<compte>` ; « Se connecter… » ouvre figma.com/login dans cette partition ; aide « e-mail et mot de passe ; la connexion Google ne marche pas dans Jarvis » ; état « Connecté » / « Se connecter… », détecté par l'absence de redirection vers /login) et **« Accès MCP »** (jeton personnel collé, portées écrites en clair — file_content:read, current_user:read —, testé par GET /v1/me, chiffré par `safeStorage`, jamais en clair ; « Jeton de <handle> · expire dans N j » ; date notée à l'ajout ; un 403 = « à refaire » ; description grise « Framelink : les sessions lisent les maquettes de ce compte »).
2. **Les maquettes d'un projet** gardent leur compte : onglet Figma du projet et brouillon d'init (les outils `creation_figma_*` existants) — chaque lien Figma est rattaché à un compte (choix du compte à l'ajout, deviné quand un seul compte existe).
3. **Framelink branché par Jarvis** : pour chaque session (init, workflow, démo, livraison) d'un projet qui a des maquettes, une entrée `figma-<compte>` par compte concerné dans le fichier MCP de la session (`draft.mcpConfig`) : `npx -y figma-developer-mcp@0.13.2 --stdio --env=/dev/null --no-telemetry --skip-image-downloads`, `env: { FIGMA_API_KEY: "${JARVIS_FIGMA_TOKEN_<COMPTE>}" }`, la variable mise seulement dans l'environnement du processus `claude` (jamais dans un fichier ni un argument) ; la consigne de la session dit quel serveur sert quel fichier.
4. **L'onglet Figma d'un ticket** charge directement `https://www.figma.com/design/<clé>/…?node-id=…` dans la `<webview>` de la partition du bon compte (la clé React inclut le compte) ; une barre pour passer d'une maquette du projet à l'autre ; « Se connecter à Figma » dans l'onglet si redirigé vers /login ; popups figma.com dans la même partition, le reste dehors ; `did-navigate` / `did-navigate-in-page` → `node-id` gardé par onglet et donné à l'agent avec le `fileKey` (un outil MCP de Jarvis `figma_current` qui rend le fichier et l'écran que Theo regarde).
5. **L'init demande le Figma en premier** : `methods/creation.md` — juste après la description, la session demande s'il y a des maquettes ; si oui, elle les lit (Framelink, compte choisi) avant de proposer les parties ; la session d'init reçoit Framelink dès qu'un lien est rattaché.

**Blocked by:** None.

**Status:** done

**Décisions :** [Figma : l'affichage et l'accès MCP](../../onboarding/issues/17-figma-affichage-et-acces-mcp.md).

- [ ] Deux comptes Figma, l'un avec affichage seulement, l'autre avec jeton seulement : chacun dit son état. (Données et états testés ; l'écran n'a pas été lancé.)
- [x] Le jeton n'apparaît dans aucun fichier, aucun argument de processus, aucun journal.
- [x] Une session d'un projet avec maquettes a Framelink (`get_figma_data`) avec le bon jeton.
- [ ] L'onglet Figma s'ouvre dans la connexion du bon compte ; l'écran regardé est lisible par l'agent. (Compte de chaque maquette et `figma_current` testés ; la `<webview>` n'a pas été lancée.)
- [x] L'init pose la question Figma juste après la description.
- [ ] Reste à faire par Theo avec le compte du studio (3 essais de la recherche) : l'URL suit-elle la sélection d'un cadre, quel signal prouve la connexion, un compte Google peut-il se donner un mot de passe Figma.
