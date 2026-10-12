# Recherche : connecter un compte Figma et cocher ses projets

Date : 2026-10-11. Ticket : `.scratch/onboarding/issues/09-l-api-et-le-mcp-de-figma.md`. Sources : la documentation officielle de Figma (developers.figma.com, help.figma.com), sa spécification OpenAPI publique (github.com/figma/rest-api-spec), le forum officiel, la documentation d'Electron. Les numéros entre crochets renvoient à la section « Sources ». Ce qui n'a pas pu être vérifié à la source est marqué **non vérifié**. Aucune API Figma n'a été appelée.

## Résumé

- **Les « projets » Figma s'appellent désormais des « dossiers »** (annonce du 3 août 2026). Les anciens appels `GET /v1/teams/:team_id/projects` et `GET /v1/projects/:project_id/files` sont dépréciés au profit de `GET /v2/teams/:team_id/folders` et `GET /v2/folders/:folder_id/files`, avec la portée `folders:read`. Les dossiers peuvent s'imbriquer [1][2][3]. L'atelier doit coder contre les dossiers dès le départ.
- **Aucune API ne liste les équipes d'un compte.** `/v1/me` ne rend que l'identité (id, nom, e-mail, photo). Figma l'écrit noir sur blanc : « It is not possible to programmatically obtain team IDs ». L'identifiant d'équipe se lit dans le lien de la page de l'équipe [2][4].
- **Lister les dossiers et leurs fichiers est interdit aux applications OAuth publiques.** Ça marche avec un jeton personnel ou une application OAuth *privée* (réservée aux membres de l'équipe ou de l'organisation qui l'a créée) [2][6].
- **Le jeton personnel expire au plus tard au bout de 90 jours** (1, 7, 30 ou 90 jours ; « sans expiration » a été supprimé). Le jeton OAuth expire aussi au bout de 90 jours, mais se renouvelle tout seul avec le jeton de rafraîchissement [5][6][7].
- **Le serveur MCP officiel ne liste ni équipes, ni dossiers, ni fichiers.** Il lit une maquette à partir d'un lien (code, capture, variables, structure). Il se connecte par OAuth, seulement depuis un client agréé (Claude Code, Cursor, VS Code), et ne remplace donc pas l'API pour le tunnel. Il reste l'outil des agents pour lire les maquettes [8][9][10].
- **Le jeton se range avec `safeStorage` d'Electron**, qui chiffre avec une clé gardée dans le trousseau macOS. L'app ne garde sur disque que le texte chiffré [11].
- **Recommandation** : un jeton personnel en lecture seule, collé une fois dans les réglages, chiffré par `safeStorage` ; les équipes ajoutées en collant leur lien ; le tunnel liste les dossiers puis les fichiers par l'API v2 ; les agents lisent les maquettes par le MCP distant de Figma, branché sur Claude Code. Voir la dernière section.

---

## 1. Se connecter depuis une app de bureau

### Le jeton personnel (PAT)

- Il se crée dans Figma : Réglages > Sécurité > « Generate new token ». On choisit un nom, une durée et des portées. Il ne s'affiche qu'une fois [5][7].
- Il donne accès au compte « comme si l'on était l'utilisateur » qui l'a créé, dans la limite des portées choisies [5].
- Durée : 1, 7, 30 ou 90 jours au maximum. L'option « sans expiration » a disparu, ce qui a suscité des plaintes sur le forum (jeton à refaire tous les 90 jours) [12]. La page officielle dit seulement « Set the expiration and scopes » sans donner les valeurs : les valeurs exactes viennent du forum, **à confirmer en créant un jeton**.
- Il s'envoie dans l'en-tête `X-Figma-Token` [5].
- On le révoque à tout moment, avec effet immédiat, et Figma affiche quand il a servi pour la dernière fois [5].

### OAuth 2

- Adresse d'autorisation : `https://www.figma.com/oauth?client_id=…&redirect_uri=…&scope=…&state=…&response_type=code`. Échange du code : `POST https://api.figma.com/v1/oauth/token`. Renouvellement : `POST https://api.figma.com/v1/oauth/refresh` [6].
- **PKCE** : « optionnel mais fortement recommandé », méthode S256 uniquement [6].
- **Le secret client reste obligatoire**, même avec PKCE : l'échange se fait en authentification HTTP Basic avec `client_id` et `client_secret` [6]. Une app de bureau ne peut pas cacher ce secret : il finirait dans le paquet de l'app. Il faudrait donc un petit serveur à nous pour faire l'échange, ou accepter que le secret soit lisible.
- **Navigateur obligatoire** : l'utilisateur doit ouvrir l'adresse d'autorisation « dans un navigateur, pas dans une WebView intégrée » [6]. Pour l'atelier, ça veut dire `shell.openExternal`, puis une adresse de retour.
- **Adresse de retour** : Figma n'accepte l'échange qu'avec les adresses déclarées à l'avance [6]. La doc ne dit pas si `http://127.0.0.1:<port>/callback` ou un schéma maison (`atelier://`) sont acceptés. Des outils tiers déclarent `http://localhost:9400/callback` [13], donc une adresse locale à port fixe semble marcher : **non vérifié** dans la doc de Figma. Le port doit être fixe, puisque l'adresse est déclarée à l'avance.
- **Durée** : le jeton d'accès expire au bout de 90 jours ; le code d'autorisation au bout de 30 secondes. La doc ne dit pas si le jeton de rafraîchissement expire [6].
- **Applications publiques ou privées** : une app privée sert seulement aux membres de l'équipe ou de l'organisation où elle a été créée, sans revue de Figma. Une app publique peut servir à tout le monde, mais passe par une revue de Figma [6]. Et surtout, **les appels `folders:read` (lister les dossiers et leurs fichiers) ne marchent pas avec une app publique** [2]. La doc ne dit pas quels plans peuvent créer une app privée : **non vérifié**.

### Les portées utiles, toutes en lecture seule [3][14]

| Portée | Ce qu'elle ouvre | Pour l'atelier |
|---|---|---|
| `current_user:read` | nom, e-mail, photo (`/v1/me`) | afficher « Connecté en tant que … », tester le jeton |
| `folders:read` | lister les dossiers d'une équipe, leurs sous-dossiers, leurs fichiers | le tunnel |
| `file_metadata:read` | métadonnées d'un fichier (`/v1/files/:key/meta`) | vérifier qu'un fichier rattaché existe encore |
| `file_content:read` | contenu d'un fichier, nœuds, rendus d'images | lecture des maquettes par l'API, si besoin |
| `folder_metadata:read` | nom, miniature, nombre de fichiers d'un dossier | facultatif, et pas proposé aux jetons personnels (voir plus bas) |

`projects:read` et `project_metadata:read` sont dépréciés ; le forum signale qu'ils n'apparaissent plus quand on crée un jeton personnel [3][15]. `files:read` est déprécié lui aussi [14].

## 2. L'API REST

### Les équipes

- `GET /v1/me` (portée `current_user:read`) rend `id`, `handle` (le nom), `img_url` et `email`. **Pas d'équipes** [4][14].
- Aucun appel ne liste les équipes d'un compte. La doc : « It is not possible to programmatically obtain team IDs. To obtain a team ID, navigate to the team page in the Figma file browser. The team ID is present in the URL after the word team. » Exemple donné : dans `https://www.figma.com/files/181033233908053158/team/1535685101263221741`, l'identifiant d'équipe est `1535685101263221741` [2][14].
- Conséquence pour les réglages : l'utilisateur colle le lien de chaque équipe, l'atelier en extrait le nombre qui suit `/team/`, puis appelle `GET /v2/teams/:team_id/folders` pour vérifier le lien et récupérer **le nom de l'équipe**, que la réponse contient [14].

### Dossiers et fichiers (ex-projets) [2][14]

| Appel | Portée | Palier | Rend |
|---|---|---|---|
| `GET /v2/teams/:team_id/folders` | `folders:read` | 2 | `name` (nom de l'équipe), `folders[]` : `id`, `name`, `parent_folder_id` (nul au premier niveau) |
| `GET /v2/folders/:folder_id/folders` | `folders:read` | 2 | `name` (dossier parent), `folders[]` (sous-dossiers directs) |
| `GET /v2/folders/:folder_id/files` | `folders:read` | 2 | `name` (dossier), `files[]` : `key`, `name`, `thumbnail_url`, `last_modified` ; `branches[]` si `branch_data=true` |
| `GET /v2/folders/:folder_id/meta` | `folder_metadata:read` | 3 | `id`, `name`, `thumbnail_url` (nul si vide), `file_count`, `updated_at`, `created_at` |

- Fichiers : la clé (`key`) suffit à rebâtir le lien `https://www.figma.com/design/<key>` que les agents passent au MCP. La miniature et la date de modification sont fournies, de quoi afficher une liste lisible dans le tunnel.
- `/meta` d'un dossier : la spécification OpenAPI ne l'ouvre qu'aux applications OAuth et aux jetons de plan (Enterprise), pas aux jetons personnels [14] ; la page web dit l'inverse (« OAuth apps + PATs ») [2] : **contradictoire, non vérifié**. Avec un jeton personnel, on obtient le nombre de fichiers et la miniature en listant les fichiers.
- Dossiers imbriqués : `/teams/:id/folders` ne rend que le premier niveau. Pour tout montrer, il faut descendre dossier par dossier, avec un appel par dossier [1][2].
- Pagination : la doc n'en mentionne aucune sur ces appels.
- Les anciens appels v1 (`/v1/teams/:id/projects`, `/v1/projects/:id/files`) répondent encore, mais exigent `projects:read`, qu'on ne peut plus cocher sur un nouveau jeton personnel : un développeur a eu un 403 en août 2026 [15]. **Ne pas les utiliser.**

### Limites de débit [16]

Elles dépendent du plan **et du siège** de la personne qui détient le jeton :

| Palier | Siège View / Collab | Dev / Full : Starter | Professional | Organization | Enterprise |
|---|---|---|---|---|---|
| 1 (contenu de fichier, images) | jusqu'à 20 par mois | 10/min | 15/min | 20/min | sans limite |
| 2 (dossiers, fichiers d'un dossier) | jusqu'à 5/min | 25/min | 50/min | 100/min | sans limite |
| 3 (métadonnées, `/v1/me`) | jusqu'à 10/min | 50/min | 100/min | 150/min | sans limite |

- Dépassement : réponse `429` avec `Retry-After` (en secondes) et d'autres en-têtes (`X-Figma-Rate-Limit-Type`, `X-Figma-Plan-Tier`, `X-Figma-Upgrade-Link`) [16].
- Pour le tunnel (palier 2), même un siège View tient : 5 appels par minute suffisent pour une équipe et quelques dossiers, à condition de mettre la liste en cache. En revanche, **lire le contenu d'un fichier par l'API (palier 1) est presque impossible avec un siège View/Collab** : 20 appels par mois.
- Plans : rien n'interdit de lister les dossiers sur le plan gratuit (Starter), mais ce plan est limité à une équipe et peu de fichiers (**non vérifié** pour les chiffres actuels). Le résumé de la page des limites laisse entendre que Starter serait plafonné aux valeurs View/Collab quel que soit le siège : **ambigu, non vérifié**.

## 3. Le serveur MCP officiel de Figma

### Deux serveurs [8][9][10]

- **Distant** (recommandé par Figma) : `https://mcp.figma.com/mcp`. Connexion par OAuth dans le navigateur, gérée par le client MCP. **Seuls les clients du « Figma MCP Catalog » sont admis** (Claude Code, Cursor, VS Code…) [9]. Il n'accepte pas de jeton fixe, même pas un jeton personnel ; une demande en ce sens attend sur le forum depuis le 29 août 2026 [17].
- **Bureau** : `http://127.0.0.1:3845/mcp`. Exige l'application Figma de bureau ouverte, avec le Dev Mode (Maj+D). Il marche avec une sélection dans Figma ou un lien collé. Figma « recommande fortement » le distant, qui a plus d'outils [10]. Les anciennes docs réservaient ce serveur aux sièges Dev/Full des plans payants : **non vérifié** sur la doc actuelle.

### Ce qu'il donne aux agents [8]

- Lecture : `get_design_context` (la maquette traduite en code, React + Tailwind par défaut), `get_metadata` (plan en XML de la sélection), `get_screenshot` (image PNG), `get_variable_defs` (variables et styles), `get_motion_context`, `get_figjam`, `download_assets` (distant seulement).
- Système de design : `get_libraries`, `search_design_system` (distant seulement), et les outils Code Connect.
- Écriture (distant seulement) : `use_figma`, `generate_figma_design`, `create_new_file`, `upload_assets`, `generate_diagram`, etc.
- Compte : `whoami` (identité, plans, sièges).
- **Aucun outil ne liste les équipes, les dossiers ou les fichiers.** On lui donne un lien vers un fichier ou un nœud (`node-id`) [8][9].

### Ses limites [16b]

| Siège | Starter | Professional | Organization | Enterprise |
|---|---|---|---|---|
| View, Collab | jusqu'à 20 par mois | 20 par mois | 20 par mois | 20 par mois |
| Dev, Full | 200 par jour, 10/min | 200 par jour, 15/min | 600 par jour, 20/min | 600 par jour, 20/min |

Certains outils, dont `whoami` et les outils d'écriture, ne sont pas comptés [16b].

### Peut-il remplacer l'API pour l'atelier ?

- **Pour le tunnel, non** : il ne liste rien, il faut un client du catalogue, et l'atelier n'en est pas un. L'atelier ne peut pas s'en servir directement pour remplir la liste à cocher.
- **Pour la lecture des maquettes par les agents, oui, et c'est mieux que l'API** : il rend du code, des captures et les variables, prêts pour un agent. L'agent (Claude Code) s'y connecte avec son propre OAuth ; l'atelier lui passe seulement les liens des fichiers cochés. L'API REST `file_content:read` n'est utile qu'en secours.
- Attention au siège de la personne : avec un siège View ou Collab, les agents n'ont que 20 appels par mois, ce qui ne suffit pas pour du travail réel. Il faut un siège Dev ou Full sur un plan payant.

## 4. Où ranger le jeton sur macOS

- **`safeStorage` d'Electron** [11] : `encryptString(texte)` rend un tampon chiffré, `decryptString(tampon)` le relit. La clé de chiffrement est gardée dans le trousseau macOS, « d'une manière qui empêche les autres applications de la charger sans l'accord de l'utilisateur ». L'app doit ranger elle-même le tampon chiffré (fichier de réglages ou base locale) : le jeton n'est donc **jamais écrit en clair**, seul le texte chiffré l'est.
- `isEncryptionAvailable()` à vérifier avant usage ; utilisable après `app.ready`. Les appels peuvent bloquer le temps que macOS demande l'accord de l'utilisateur [11].
- **Signature de code** : sans signature stable, macOS peut prendre chaque nouvelle version de l'app pour une autre app et redemander l'accès au trousseau à chaque mise à jour [11]. À prévoir avec la distribution de l'atelier.
- **La commande `security`** (`security add-generic-password -s … -a … -w <jeton>`) range le jeton directement dans le trousseau, mais le jeton passe en argument de commande, visible un instant dans la liste des processus. À éviter quand `safeStorage` est disponible. La bibliothèque `keytar`, souvent citée, est archivée : à éviter aussi (**non vérifié** sur son état exact aujourd'hui).
- Ne jamais transmettre le jeton au processus de rendu (renderer) : le garder dans le processus principal, et n'exposer au renderer que des fonctions du type « lister les dossiers de l'équipe X ».

## Recommandation pour l'atelier

1. **Connexion : un jeton personnel, pas OAuth, pour commencer.** OAuth demanderait un secret client impossible à cacher dans une app de bureau (donc un serveur à nous), une adresse de retour locale non documentée, et une app privée, la seule à pouvoir lister les dossiers. Le jeton personnel marche tout de suite. Dans les réglages : un lien « Créer un jeton dans Figma », un champ pour le coller, les portées à cocher écrites en clair (`current_user:read`, `folders:read`, `file_metadata:read`, et `file_content:read` si l'on veut un secours sans MCP), la durée de 90 jours conseillée. L'atelier vérifie le jeton par `/v1/me` et affiche « Connecté en tant que <nom> ».
2. **Rangement** : jeton chiffré par `safeStorage` dans le processus principal ; seul le tampon chiffré va sur disque. On garde aussi la date d'expiration choisie, pour prévenir quelques jours avant, et on traite un 403 comme « jeton expiré ou révoqué, à refaire ».
3. **Équipes** : l'utilisateur colle le lien de chaque équipe. L'atelier extrait l'identifiant après `/team/`, appelle `GET /v2/teams/:id/folders`, et affiche le nom de l'équipe que rend l'API. Pas d'autre moyen : Figma ne liste pas les équipes.
4. **Tunnel** : pour les équipes connues, lister les dossiers (avec les sous-dossiers, dépliés à la demande) ; quand on coche un dossier, `GET /v2/folders/:id/files` donne la clé, le nom, la miniature et la date de chaque fichier, qu'on rattache au projet. Garder la liste en cache et respecter `Retry-After` sur un 429. Utiliser le vocabulaire de Figma, « dossier », dans l'interface, puisque c'est ce que l'utilisateur voit maintenant dans Figma.
5. **Agents** : ils lisent les maquettes par le **MCP distant de Figma**, branché sur Claude Code avec son propre OAuth (une connexion de plus pour l'utilisateur, à faire une fois). L'atelier leur fournit les liens `https://www.figma.com/design/<key>` des fichiers rattachés. Prévenir que cette lecture demande un siège Dev ou Full sur un plan payant, sinon 20 appels par mois.
6. **Plus tard, si l'atelier sert à d'autres comptes que celui du studio** : passer à une app OAuth privée (créée dans l'organisation Figma du studio) avec un petit serveur pour l'échange du code. Avant ça, vérifier dans un essai réel si Figma accepte une adresse de retour `http://127.0.0.1:<port>`.

## Sources

1. Figma Forum, « Rolling out: Projects become folders », 3 août 2026 — https://forum.figma.com/share-your-feedback-26/rolling-out-projects-become-folders-56675
2. Figma, Folders endpoints — https://developers.figma.com/docs/rest-api/folders-endpoints/ ; Projects endpoints (dépréciés) — https://developers.figma.com/docs/rest-api/projects-endpoints/
3. Figma, Scopes — https://developers.figma.com/docs/rest-api/scopes/
4. Figma, Users endpoints et types — https://developers.figma.com/docs/rest-api/users-endpoints/ , https://developers.figma.com/docs/rest-api/users-types/
5. Figma, Personal access tokens — https://developers.figma.com/docs/rest-api/personal-access-tokens/ ; Authentication — https://developers.figma.com/docs/rest-api/authentication/
6. Figma, OAuth apps — https://developers.figma.com/docs/rest-api/oauth-apps/
7. Figma Help, Manage personal access tokens — https://help.figma.com/hc/en-us/articles/8085703771159-Manage-personal-access-tokens
8. Figma, MCP server tools and prompts — https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/
9. Figma, Remote server installation — https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/ ; présentation — https://developers.figma.com/docs/figma-mcp-server/
10. Figma, Local (desktop) server installation — https://developers.figma.com/docs/figma-mcp-server/local-server-installation/
11. Electron, safeStorage — https://www.electronjs.org/docs/latest/api/safe-storage
12. Figma Forum, « Extended / no expiration personal access tokens » — https://forum.figma.com/suggest-a-feature-11/extended-no-expiration-personal-access-tokens-40595
13. Better Auth, Figma provider (exemple d'adresse de retour locale, source tierce) — https://better-auth.com/docs/authentication/figma
14. Figma, spécification OpenAPI de l'API REST — https://github.com/figma/rest-api-spec (fichier `openapi/openapi.yaml`, lu le 2026-10-11)
15. Figma Forum, « REST API 403 error on v1/teams/:id/projects », 14 août 2026 — https://forum.figma.com/report-a-problem-6/rest-api-403-error-on-v1-teams-id-projects-due-to-conflicting-scope-validation-rules-56990
16. Figma, Rate limits (API REST) — https://developers.figma.com/docs/rest-api/rate-limits/
16b. Figma, MCP server rate limits & access — https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/
17. Figma Forum, « Remote Figma MCP server: let a static token authenticate », 29 août 2026 — https://forum.figma.com/suggest-a-feature-11/remote-figma-mcp-server-let-a-static-token-authenticate-as-an-alternative-to-oauth-57343
