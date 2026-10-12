# Recherche : suivre un déploiement Codemagic ou GitHub Actions depuis l'atelier

Date : 2026-10-11. Question posée par le ticket `.scratch/livraison/issues/01-codemagic-mcp-ou-api.md`.
Sources primaires seulement : docs officielles, spécification OpenAPI publiée par Codemagic, dépôts
et registres (npm, registre MCP officiel). Les numéros entre crochets renvoient à la section
« Sources ». Ce qui n'est pas écrit par l'éditeur lui-même est signalé.

## Résumé

- **Codemagic n'a pas de serveur MCP officiel.** Son organisation GitHub n'en publie aucun ; elle
  publie des *skills* pour agents, qui expliquent la configuration mais ne lisent pas les builds [1][2].
- **Il existe une demi-douzaine de serveurs MCP communautaires**, tous jeunes, à 0–13 étoiles,
  maintenus par une seule personne [3]–[8]. Le plus adapté à « suivre sans rien lancer » est
  `lexandro/codemagic-mcp` : **lecture seule par défaut**, logs résumés, jeton jamais affiché [6].
- **L'API REST officielle (v3) suffit à suivre un build sans rien lancer** : état du build, tag ou
  branche qui l'a déclenché, étapes avec leur statut (dont l'étape `publishing`), et un champ dédié
  à l'envoi App Store Connect / TestFlight [10].
- **Les logs ne sont pas dans l'API documentée.** On ne les lit que par une route de l'ancienne API
  (`GET /builds/:id/step/:stepId`), non documentée, que deux serveurs communautaires utilisent [6][7].
- **Google Play n'a pas de champ dédié** : on voit seulement si l'étape `publishing` a réussi [10].
- **Authentification Codemagic** : un jeton personnel, dans l'en-tête `x-auth-token`, dont les droits
  sont ceux du rôle de l'utilisateur dans l'équipe ; à mettre dans une variable d'environnement [9][10].
- **GitHub Actions est bien couvert** : `gh run list/view/watch` lit l'état, l'événement, le tag
  (`headBranch`) et les logs (dont « seulement les étapes en échec ») [12][13][14] ; et le serveur MCP
  officiel de GitHub a un groupe d'outils `actions`, à activer car il n'est pas dans le défaut [15].

---

## 1. Codemagic : un serveur MCP ?

### Officiel : non

- L'organisation `codemagic-ci-cd` publie la doc, `cli-tools`, CodePush, des exemples, une GitHub
  Action pour déclencher un workflow, et `codemagic-skills` — aucun serveur MCP [1].
- `codemagic-skills` est « une collection de skills pour agents » (onboarding, signature, publication,
  déclencheurs…) : ce sont des fichiers Markdown de connaissance, pas un accès aux builds [2].
- Une recherche du mot « mcp » dans le code de l'organisation ne renvoie aucun serveur [1].

### Communautaires : oui, plusieurs, aucun ne fait référence

| Serveur | Paquet / installation | Langage | Maintenance (au 2026-10-11) | Lecture utile au suivi | Logs |
|---|---|---|---|---|---|
| `lexandro/codemagic-mcp` [6] | binaire Go (`go install` ou release) | Go | créé et publié le 2026-07-26, v1.0.0, 1 étoile | `list_builds` (filtre app, workflow, branche, tag, statut), `get_build`, `list_artifacts`, `status` | `get_build_log`, centré sur l'erreur |
| `stefanoamorelli/codemagic-mcp` [3] | clone du dépôt + `uv` (pas de paquet) | Python | créé 2025-05, dernier push 2026-05-28, 13 étoiles | `get_builds`, `get_build_status`, `get_artifact` | `get_build_step_log` |
| `todah-zg/codemagic-mcp` [4] | npm `codemagic-mcp-server` 1.0.5 (2026-06-17) [11] | TypeScript | créé 2026-06, dernier push 2026-06-17, 1 étoile | `list_builds`, `get_build`, `wait_for_build` ; plus des outils App Store Connect et Google Play | `get_build_logs` (étapes en échec par défaut) |
| `AgiMaulana/CodemagicMcp` [5] | PyPI `CodemagicMcp` 0.6.2, inscrit au registre MCP officiel | Python | créé 2026-03, dernier push 2026-10-02, 2 étoiles | builds, apps, artefacts, caches | non indiqué |
| `Zfinix/codemagic_mcp` [8] | npm `codemagic_mcp` 0.1.1 (2026-05-06) [11] | — | 3 étoiles, dernier push 2026-05-08 | « 15 outils pour apps, builds, artefacts, caches et équipes » | non indiqué |
| `io.usefulapi/codemagic` [5b] | serveur **hébergé par un tiers** (`https://codemagic.usefulapi.io/mcp`) | — | v1.11.1 du 2026-10-09 | « déclencher et inspecter des builds » | non indiqué |

Remarques :
- Le registre MCP officiel n'a que deux entrées « codemagic », toutes deux communautaires [5][5b].
  L'entrée `usefulapi` ferait passer le jeton Codemagic par un serveur tiers.
- Le paquet npm `@daemux/codemagic-mcp` 0.3.0 (2026-02-11) existe aussi, dans un dépôt de plugins
  plus large [11].
- **Seul `lexandro` est en lecture seule par défaut** : `start_build` et `cancel_build` ne marchent
  que si `CODEMAGIC_MCP_ALLOW_BUILDS=true` ; le jeton n'est lu que dans la variable
  `CODEMAGIC_API_TOKEN`, n'est jamais un paramètre d'outil, et toute sortie passe par un filtre qui
  retire les secrets et les URL de téléchargement signées [6]. Les autres exposent aussi le
  déclenchement et l'annulation sans garde-fou annoncé [3][4].
- Plusieurs serveurs ne vivent que depuis quelques mois et ont un seul auteur : un risque d'abandon
  réel.

## 2. Codemagic : l'API REST

### Deux API

- La doc officielle annonce une transition : « We are transitioning to our new API », et renvoie à la
  spécification v3 sur `https://codemagic.io/api/v3/schema` [9].
- La spécification OpenAPI v3 est publiée (`/api/v3/schema/openapi.json`), serveur
  `https://codemagic.io/` [10].
- L'ancienne API vit sur `https://api.codemagic.io` ; sa doc ne garde plus que `POST /builds`
  (lancer) et `POST /builds/:id/cancel` [9b]. Les routes de lecture `GET /builds` et
  `GET /builds/:id` ont été retirées de la doc le 2025-09-03 (commit « Legacy API endpoints ») [9c].
- Limite : 5 000 requêtes par heure ; au-delà, réponse `429` et en-têtes `ratelimit-*` [10].

### Ce que la v3 permet de LIRE sans rien lancer [10]

| Besoin | Route | Champ |
|---|---|---|
| Retrouver le build d'une livraison | `GET /api/v3/teams/{team_id}/builds` | filtres `app_id`, `workflow_id`, `branch`, **`tag`**, `status`, `label` ; pagination par curseur |
| État d'un build | `GET /api/v3/builds/{build_id}` | `status` ∈ `initializing, queued, preparing, fetching, testing, building, publishing, finishing, finished, failed, canceled, timeout, skipped` ; `started_at`, `finished_at` |
| Ce qui l'a déclenché | idem | `tag`, `branch`, `pull_request`, `commit` (hash, message, auteur), `labels`, `workflow` |
| Envoi TestFlight / App Store Connect | idem | `app_store_connect_status` ∈ `initiated, pending, processing, finished, timeout, failed` |
| Étape de publication (TestFlight **et** Google Play) | `GET /api/v3/builds/{build_id}/actions` | liste des étapes : `name`, `type` (dont `pre_publish`, `publishing`, `post_publish`), `status` ∈ `success, failed, skipped, canceled`, horaires |
| Ce qui a été produit | `GET /api/v3/builds/{build_id}` | `artifacts` : nom, type (`ipa`, `aab`, `apk`…), `version_name`, `version_code`, URL de téléchargement courte durée |
| Notes de version | idem | `release_notes` (langue, texte) |
| Liste des apps et workflows | `GET /api/v3/user/apps`, `GET /api/v3/apps/{app_id}/workflows` | — |

Limites :
- **Pas de log** dans la v3 : aucune route ne renvoie le texte d'une étape [10].
- **Pas de champ Google Play** : on ne sait que le statut de l'étape `publishing` [10].
- Pour les apps configurées par `codemagic.yaml`, l'API ne connaît pas les workflows avant le clonage
  du dépôt (« there is no way to retrieve workflow IDs from codemagic.yaml before triggering a
  build ») [9b] ; le build lu après coup, lui, porte bien son `workflow` [10].

### Les logs : seulement par une route non documentée

- `GET https://api.codemagic.io/builds/{build_id}/step/{step_id}` renvoie le texte brut d'une étape ;
  `step_id` est l'`_id` d'une entrée `buildActions` de l'ancienne réponse `GET /builds/{id}`. C'est
  ce qu'appellent `stefanoamorelli/codemagic-mcp` (code source) [7] et `lexandro/codemagic-mcp`, qui
  écrit : « `GET /builds`, `GET /builds/:id/step/:stepId` (the only way to read a log) […] are not in
  the published docs » [6].
- **Non vérifié auprès de Codemagic** : la route n'est pas dans sa doc ni dans sa spec v3 ; elle peut
  changer sans prévenir.

### Authentification

- Un **jeton personnel par utilisateur** ; ses droits sont ceux du rôle de l'utilisateur dans
  l'équipe [9][10].
- Où le trouver : la doc v1 dit **Account settings > API token** [9] ; la spec v3 dit **Teams >
  Personal Account > Integrations > Codemagic API > Show** [10].
- Il passe dans l'en-tête `x-auth-token` ; Codemagic recommande de le garder dans une variable
  d'environnement plutôt que dans le code [9]. On le révoque (« Revoke ») et on en regénère un depuis
  le même écran [9].
- Pas de jeton en lecture seule : le jeton a tous les droits du rôle [9][10]. La lecture seule ne
  peut donc venir que du serveur MCP (cas de `lexandro`) [6].
- Côté serveurs MCP, le nom de la variable change : `CODEMAGIC_API_TOKEN` [4][6] ou
  `CODEMAGIC_API_KEY` [3][5].

## 3. GitHub Actions

### Par `gh` (gh 2.88.1)

- `gh run list` : filtres `--branch`, `--commit`, `--event`, `--status`, `--workflow`, `--user` ;
  champs JSON `status`, `conclusion`, `event`, `headBranch`, `headSha`, `displayTitle`, `url`,
  `createdAt`, `startedAt`, `updatedAt`, `workflowName`… [12].
- `gh run view <id>` : résumé, `--verbose` pour les étapes de chaque job, `--log` pour tout le log,
  **`--log-failed` pour les seules étapes en échec**, `--exit-status` pour échouer si le run a
  échoué [13].
- `gh run watch <id>` : suit un run jusqu'à la fin, `--compact` n'affiche que les étapes utiles ou en
  échec, `--exit-status` ; **ne marche pas avec un jeton « fine-grained »** (pas de permission
  `checks:read` possible) [14].
- Le tag : pour un run déclenché par un push de tag, `headBranch` contient le nom du tag. Observé le
  2026-10-11 sur `goreleaser/goreleaser` (`event: push`, `headBranch: v2.18.3`) ; pas trouvé écrit
  noir sur blanc dans la doc.
- Publication TestFlight / Play : GitHub ne la connaît pas en tant que telle ; on la voit comme un
  job ou une étape du workflow, avec son statut (`--verbose`) [13].
- Authentification : `gh auth login` range le jeton dans le trousseau du système (à défaut, un
  fichier en clair) ; `GH_TOKEN` est recommandé pour un jeton fine-grained [16]. Le poste de Theo a
  déjà `gh` connecté.

### Le serveur MCP officiel de GitHub

- `github/github-mcp-server`, maintenu par GitHub, v2.0.2 du 2026-10-08, ~33 500 étoiles ; serveur
  distant `https://api.githubcopilot.com/mcp/` ou local (Docker `ghcr.io/github/github-mcp-server`,
  jeton dans `GITHUB_PERSONAL_ACCESS_TOKEN`) [15].
- Il couvre les runs par le groupe d'outils **`actions`** : `actions_list` (workflows, runs avec
  filtres, jobs, artefacts), `actions_get` (un run, un job, l'URL des logs), `get_job_logs` (avec
  `failed_only`, `tail_lines`, `return_content`), et `actions_run_trigger` pour lancer [15].
- **`actions` n'est pas dans le défaut** (`context, repos, issues, pull_requests, users`) : il faut
  l'ajouter (`--toolsets default,actions` ou `GITHUB_TOOLSETS`) [15].
- Mode **`--read-only`** : seuls les outils de lecture sont offerts, même si un outil d'écriture est
  demandé explicitement [15].

## 4. Ce que ça veut dire pour l'atelier

- **Codemagic** : aucun serveur officiel à brancher. Deux voies :
  1. brancher `lexandro/codemagic-mcp` dans Connexions, sans `CODEMAGIC_MCP_ALLOW_BUILDS` : lecture
     seule, logs résumés, mais un seul auteur depuis juillet 2026 ;
  2. ne rien brancher et laisser l'agent appeler l'API v3 lui-même (`curl` + `x-auth-token`) : tout
     le suivi est documenté, sauf les logs.
- **GitHub Actions** : `gh` suffit et est déjà là ; le MCP officiel est une option propre (groupe
  `actions`, `--read-only`) si l'on veut tout passer par Connexions.
- Dans les deux cas, le jeton vit dans une variable d'environnement passée au serveur MCP (bloc `env`
  de la connexion), jamais dans la fiche projet.

---

## Sources

- [1] Dépôts de l'organisation Codemagic : https://github.com/codemagic-ci-cd (liste via l'API GitHub, 2026-10-11)
- [2] `codemagic-skills`, README : https://github.com/codemagic-ci-cd/codemagic-skills
- [3] `stefanoamorelli/codemagic-mcp`, README : https://github.com/stefanoamorelli/codemagic-mcp
- [4] `todah-zg/codemagic-mcp`, README : https://github.com/todah-zg/codemagic-mcp
- [5] Registre MCP officiel, entrée `io.github.AgiMaulana/CodemagicMcp` : https://registry.modelcontextprotocol.io/v0/servers?search=codemagic — dépôt https://github.com/AgiMaulana/CodemagicMcp
- [5b] Registre MCP officiel, entrée `io.usefulapi/codemagic` (même URL) — dépôt https://github.com/m190/usefulapi-mcp
- [6] `lexandro/codemagic-mcp`, README (outils, variables, « Known Codemagic quirks ») : https://github.com/lexandro/codemagic-mcp
- [7] `stefanoamorelli/codemagic-mcp`, `codemagic_mcp/server.py`, fonction `get_build_step_log` : https://github.com/stefanoamorelli/codemagic-mcp/blob/HEAD/codemagic_mcp/server.py
- [8] `Zfinix/codemagic_mcp` : https://github.com/Zfinix/codemagic_mcp
- [9] Doc Codemagic, « API Overview » (authentification) : https://docs.codemagic.io/rest-api/codemagic-rest-api/ — source https://github.com/codemagic-ci-cd/codemagic-docs/blob/HEAD/content/rest-api/codemagic-rest-api.md
- [9b] Doc Codemagic, « Builds API » : https://docs.codemagic.io/rest-api/builds/ — source https://github.com/codemagic-ci-cd/codemagic-docs/blob/HEAD/content/rest-api/builds.md
- [9c] Commit `4f98d64db7` « Legacy API endpoints (#3226) », 2025-09-03 : https://github.com/codemagic-ci-cd/codemagic-docs/commit/4f98d64db7
- [10] Spécification OpenAPI Codemagic v3 : https://codemagic.io/api/v3/schema (page) et https://codemagic.io/api/v3/schema/openapi.json (JSON lu le 2026-10-11)
- [11] Registre npm, recherche « codemagic » : https://registry.npmjs.org/-/v1/search?text=codemagic
- [12] `gh run list --help` (gh 2.88.1) — https://cli.github.com/manual/gh_run_list
- [13] `gh run view --help` — https://cli.github.com/manual/gh_run_view
- [14] `gh run watch --help` — https://cli.github.com/manual/gh_run_watch
- [15] `github/github-mcp-server`, README (toolsets, Actions, read-only) : https://github.com/github/github-mcp-server
- [16] `gh auth login --help`, `gh help environment` — https://cli.github.com/manual/gh_auth_login
