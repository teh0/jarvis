# Recherche : Framelink, le jeton Figma et l'affichage dans Jarvis

Date : 2026-10-11. Ticket : `.scratch/onboarding/issues/17-figma-affichage-et-acces-mcp.md`. Suite de
`docs/recherche/figma-compte-et-projets.md` (branche `research/figma-compte-et-projets`).

Méthode : le code publié de Framelink (paquet npm `figma-developer-mcp` 0.13.2, lu fichier par fichier),
la spécification OpenAPI de Figma, la doc officielle de Figma (embeds, jetons) et d'Electron, le code
des outils open source qui affichent Figma. Un seul essai réel : un fichier **public** de la doc
Figma ouvert dans un navigateur, sans compte (section 3). Aucun jeton ni compte Figma utilisé. Les
numéros entre crochets renvoient aux sources. **Non vérifié** = pas confirmé à la source ni par un
essai.

## En bref

- **Framelink** lit le jeton dans la variable d'environnement `FIGMA_API_KEY`. Pas besoin de
  l'écrire en argument. Un processus sert un seul jeton, donc un compte. Deux outils :
  `get_figma_data` et `download_figma_images`. Une seule portée nécessaire : `file_content:read`.
  Deux pièges : il charge le `.env` du projet **en écrasant** les variables reçues, et il envoie des
  statistiques d'usage par défaut.
- **Le jeton** : `GET /v1/me` dit à qui il appartient (id, nom, e-mail, photo). **Sa date
  d'expiration n'est exposée nulle part** : il faut la noter à l'ajout.
- **L'affichage** : l'URL d'embed que Jarvis charge dans sa `<webview>` **n'affiche pas
  l'embed**. Ouverte comme page principale, elle **redirige vers l'éditeur complet**
  `www.figma.com/design/…` (constaté ce jour). Jarvis montre donc déjà le vrai Figma web. C'est une
  bonne nouvelle : pas d'iframe, donc pas de cookies tiers ni de `X-Frame-Options`, et la connexion
  est celle de figma.com. Une connexion par compte = une partition `persist:figma-<compte>`.
- **La connexion Google** est bloquée par Google dans les navigateurs intégrés, Electron compris.
  E-mail + mot de passe passe sans problème. Pour Google, voir les contournements en section 3.
- **L'écran regardé** : l'éditeur écrit `node-id` dans l'URL. Jarvis le lit avec
  `did-navigate-in-page`. Les événements `postMessage` de l'Embed API ne concernent que les
  prototypes dans une iframe, avec une app OAuth déclarée : inutile ici.

---

## 1. Framelink (`figma-developer-mcp`)

Source : le paquet npm 0.13.2, publié le 18 juin 2026, dépôt GLips/Figma-Context-MCP [1][2]. Les
noms ci-dessous viennent du code (`dist/bin.js`, `dist/chunk-BMERTI2I.js`).

### La commande

```
npx -y figma-developer-mcp --stdio
```

Le README donne `--figma-api-key=YOUR-KEY --stdio` en argument. Il ajoute : « Or you can set
`FIGMA_API_KEY` and `PORT` in the `env` field » [1]. Pour Jarvis, il vaut mieux figer la version
(`figma-developer-mcp@0.13.2`) plutôt que de laisser `npx` prendre la dernière.

### Passer le jeton sans l'écrire en argument

L'ordre de priorité est dans le code (fonction `P(cli, env, défaut)`) : **l'argument CLI d'abord,
puis la variable d'environnement, puis rien**.

| Réglage | Argument | Variable d'environnement |
|---|---|---|
| Jeton personnel (envoyé en `X-Figma-Token`) | `--figma-api-key` | `FIGMA_API_KEY` |
| Jeton OAuth (envoyé en `Authorization: Bearer`) ; gagne s'il est présent | `--figma-oauth-token` | `FIGMA_OAUTH_TOKEN` |
| Fichier `.env` à charger | `--env <chemin>` | — (par défaut `<cwd>/.env`) |
| Transport stdio | `--stdio` | `NODE_ENV=cli` |
| Dossier où écrire les images | `--image-dir` | `IMAGE_DIR` (défaut : le dossier courant) |
| Ne pas exposer l'outil d'images | `--skip-image-downloads` | `SKIP_IMAGE_DOWNLOADS=true` |
| Format de sortie | `--format tree\|yaml\|json` | `OUTPUT_FORMAT` (défaut `tree`) |
| Statistiques d'usage | `--no-telemetry` | `FRAMELINK_TELEMETRY=off` ou `DO_NOT_TRACK=1` |
| Mode HTTP | `--port`, `--host` | `FRAMELINK_PORT`/`PORT`, `FRAMELINK_HOST` |

**Piège 1, le `.env`.** Au démarrage, Framelink charge `.env` avec `dotenv`, **avec
`override: true`**. Par défaut, ce `.env` est celui du **dossier courant**, c'est-à-dire le dépôt du
projet où tourne la session. Si ce `.env` contient un `FIGMA_API_KEY` (ancien, ou celui d'un autre
compte), il **remplace** le jeton passé par Jarvis. Contournement : passer `--env=/dev/null`, ou un
chemin vide à nous.

**Piège 2, les statistiques d'usage.** Elles sont actives par défaut et partent vers PostHog
(`us.i.posthog.com`). Le jeton est masqué dans les erreurs envoyées. Jarvis passe `--no-telemetry`.

**Piège 3, les images.** `download_figma_images` écrit dans le dossier courant si on ne précise
rien. Le serveur prévient lui-même sur stderr. Jarvis passe `--image-dir=<dépôt du projet>`, ou
`--skip-image-downloads` si l'agent n'a pas à écrire d'images.

**Dans Claude Code.** Jarvis écrit déjà, pour chaque session, un fichier MCP fusionné
(`mcpConfig` dans `apps/atelier/src/main/draft.ts`, passé en `--mcp-config` avec
`--strict-mcp-config`). Claude Code y remplace `${VAR}` dans `command`, `args` et `env` [5]. Le
jeton reste donc hors du fichier :

```json
"figma-studio": {
  "command": "npx",
  "args": ["-y", "figma-developer-mcp@0.13.2", "--stdio", "--env=/dev/null", "--no-telemetry", "--skip-image-downloads"],
  "env": { "FIGMA_API_KEY": "${JARVIS_FIGMA_TOKEN_STUDIO}" }
}
```

Jarvis met `JARVIS_FIGMA_TOKEN_STUDIO` dans l'environnement du processus `claude` qu'il lance,
déchiffré par `safeStorage` juste avant. Le fichier sur disque ne contient que `${…}`. Le
remplacement de `${VAR}` est documenté [5]. **Non vérifié** : si un serveur stdio hérite aussi de tout
l'environnement de Claude Code sans le déclarer. On ne compte pas dessus, on déclare `env`.

### Les outils exposés

| Outil | Entrée | Ce qu'il rend | Appels Figma |
|---|---|---|---|
| `get_figma_data` (lecture seule) | `fileKey` (obligatoire), `nodeId` (`1234:5678` ou `1234-5678`), `depth` (à éviter, dit la description) | du texte : la maquette simplifiée (mise en page, styles, textes, composants), au format `tree` par défaut (`yaml`/`json` en option) | `GET /v1/files/:key` ou `GET /v1/files/:key/nodes?ids=…` |
| `download_figma_images` | `fileKey`, `nodes[]` (`nodeId`, `imageRef` ou `gifRef`, `fileName` en `.png/.svg/.gif`, options de recadrage), `pngScale` (2 par défaut), `localPath` (relatif au dossier d'images) | un texte qui liste les fichiers écrits et leurs dimensions | `GET /v1/images/:key`, `GET /v1/files/:key/images` |

Il existe aussi une commande hors MCP : `figma-developer-mcp fetch <url>` imprime le même résultat
que `get_figma_data`. Elle peut servir à un test rapide d'un jeton depuis Jarvis.

### Les portées

Les quatre appels ci-dessus demandent **`file_content:read`** et rien d'autre (spécification OpenAPI,
champ `security`) [3]. Pour Jarvis, ajouter `current_user:read` (voir section 2).

**Attention aux quotas** (rappel de la recherche précédente) : `GET /v1/files` est au palier 1. Avec
un siège View ou Collab, c'est **20 appels par mois**. Avec un siège Dev ou Full : de 10 à 20 par
minute selon le plan [4]. Un compte client où le studio n'a qu'un siège View sera vite bloqué
(réponse 429).

### Un jeton par processus

**Oui, en stdio** : le jeton est lu une fois au démarrage, dans l'argument ou l'environnement. Donc
**un processus Framelink par compte**, une entrée par compte dans le fichier MCP de la session
(`figma-studio`, `figma-<client>`). Un projet dont les maquettes viennent de deux comptes a deux
entrées.

Le mode HTTP fait autrement : un seul serveur peut servir plusieurs comptes. Chaque requête porte son
propre `X-Figma-Token` ou `Authorization: Bearer`, qui remplace le jeton du serveur (fonctions
`ao`/`lo`/`so` du code). Claude Code saurait le faire (`"type": "http"`, `headers` avec `${VAR}`).
Mais il faudrait un serveur toujours allumé sur un port local, que n'importe quel programme de la
machine pourrait appeler. Le stdio est plus simple et suffit.

Framelink accepte aussi un jeton OAuth (`FIGMA_OAUTH_TOKEN`), mais il ne fait pas lui-même la
connexion OAuth. Sans objet ici, puisque le ticket 17 écarte OAuth.

## 2. Le jeton personnel de Figma

- **À qui il appartient** : `GET https://api.figma.com/v1/me` avec l'en-tête `X-Figma-Token` [3][6].
  La réponse contient `id` (stable), `handle` (le nom affiché), `img_url` et `email`. Il faut la
  portée `current_user:read`. C'est palier 3, donc peu coûteux. Jarvis s'en sert pour écrire
  « Jeton de <handle> » et pour vérifier le jeton à l'ajout.
- **Sa date d'expiration n'est exposée nulle part.** La spécification OpenAPI n'a aucun champ ni
  appel pour la lire. La page « Personal access tokens » dit seulement « Set the expiration and
  scopes for the token » [3][6]. Jarvis demande donc la durée choisie à l'ajout : une liste « 1, 7,
  30, 90 jours » ; ces valeurs viennent du forum, **non vérifié** sur la page officielle. Il calcule
  « expire dans N j » à partir de cette durée. Ensuite, une réponse **403** sur `/v1/me` vaut « jeton
  expiré ou révoqué, à refaire ».
- **Les portées en lecture seule utiles, noms à jour** [3] :

| Portée | Pour |
|---|---|
| `file_content:read` | Framelink : contenu des fichiers, nœuds, rendus d'images |
| `current_user:read` | `/v1/me` : « à qui est ce jeton » |
| `file_metadata:read` | facultatif : vérifier qu'un fichier lié existe encore (`/v1/files/:key/meta`) |
| `folders:read` | facultatif : lister les dossiers d'une équipe (choix des maquettes, recherche précédente) |

- **Déprécié, à ne plus proposer** : `files:read` (« Deprecated » dans la spec) ; `projects:read` et
  `project_metadata:read`, remplacés par `folders:read` et `folder_metadata:read` depuis que les
  projets sont devenus des dossiers (août 2026) [3].
- La portée `file_variables:read` est réservée aux organisations Enterprise [3]. Framelink ne
  l'utilise pas.

## 3. L'affichage dans Electron

### Ce que dit Figma sur l'intégration

- **Deux formats d'URL** [7][8] :
  - Embed Kit 1.0 : `https://www.figma.com/embed?embed_host=<nom>&url=<lien encodé>`. C'est celui
    qu'utilise Jarvis aujourd'hui (`embedUrl` dans `src/shared/figma.ts`, `embed_host=atelier`).
    « Supporté indéfiniment ».
  - Embed Kit 2.0 : `https://embed.figma.com/design/<clé>?embed-host=<nom>`. On l'obtient en
    remplaçant `www` par `embed` dans le lien. Options : `node-id`, `mode=dev`, `footer`,
    `viewport-controls`, `page-selector`, `theme=light|dark|system`.
- **`embed-host` n'est qu'une étiquette**, une chaîne libre qui nomme le site hôte. Rien à déclarer
  pour un fichier. Seul l'Embed API (prototypes) exige une app OAuth et ses origines déclarées [9].
- **Fichier privé** : l'embed respecte les droits du fichier. La personne doit être connectée à
  Figma avec un compte qui a accès au fichier ; sinon Figma montre son écran de connexion [10].
  L'Embed Kit 2.0 s'appuie sur la Storage Access API quand les cookies tiers sont bloqués [7][11].
  C'est le cas d'une **iframe** dans un site tiers. La doc d'aide prévient aussi : « You may be
  redirected to the browser to log in » [12].

### Ce que fait vraiment la `<webview>` de Jarvis (constaté le 2026-10-11)

Jarvis ne met pas l'embed dans une iframe : il charge l'URL d'embed **comme page principale** de la
`<webview>`. Essai sur un fichier public de la doc Figma (`nrPSsILSYjesyc5UHjYYa4`), dans un
navigateur sans compte :

- `https://www.figma.com/embed?embed_host=atelier&url=…` et `https://embed.figma.com/design/…?embed-host=…`
  passent tous deux par `/embed/interstitial`, puis **arrivent sur l'éditeur complet**
  `https://www.figma.com/design/nrPSsILSYjesyc5UHjYYa4/Embed-Kit-2.0-examples?node-id=5-620&p=f`.
  Cet éditeur a la barre d'outils, le partage, « Présenter ».
- Ce qu'on en tire :
  1. Le paramètre `embed_host` ne sert à rien dans ce montage. Charger directement le lien
     `www.figma.com/design/…` donne la même chose, avec un détour en moins.
  2. Les cookies sont ceux de figma.com en **première partie** : pas de cookies tiers ni de Storage
     Access API.
  3. `figma.com/design` envoie `X-Frame-Options: SAMEORIGIN` et
     `frame-ancestors 'self' vscode-webview: vscode-file:` (vu dans les en-têtes). Ça interdit de le
     mettre dans une **iframe**. Une `<webview>` n'est pas une iframe : ces en-têtes ne la gênent
     pas.
  4. Figma ajoute de lui-même `node-id` (et `p=f`) dans l'URL.
- **Non vérifié** : le comportement sur un fichier privé avec une vraie session (pas de compte
  utilisé). Le même passage par l'éditeur est probable.

### Une connexion par compte

- **Une partition par compte** : `persist:figma-<idDuCompte>`. Aujourd'hui, `FigmaView` utilise
  `partition="persist:figma"`, partagée entre tous. Le préfixe `persist:` garde la session sur disque
  entre deux lancements ; sans lui, elle reste en mémoire [13][14].
- **Elle se fixe avant la première navigation et ne change plus** [13]. Dans React, il faut mettre
  le compte dans la `key` de la `<webview>` (`key={compte + lien}`) pour qu'elle soit recréée quand on
  change de compte.
- **Le processus principal** accède à la même session par `session.fromPartition('persist:figma-<id>')` :
  cookies (`ses.cookies`), `ses.fetch()` (requête avec les cookies de la session) [14]. « Se
  déconnecter » dans Réglages = `ses.clearStorageData()` sur cette partition.
- **Ouvrir la connexion** : charger `https://www.figma.com/login` dans une `<webview>` (ou une petite
  fenêtre `BrowserWindow` avec `webPreferences.partition`) **de la même partition**. Dès que la
  navigation quitte `/login` pour `/files` ou un fichier, c'est connecté : on ferme.

### Savoir qu'on est connecté

- **Pas par la simple présence d'un cookie `figma.session`** : Figma le pose **même sans être
  connecté** (vu dans les en-têtes d'une requête anonyme). figma-linux s'en sert pourtant comme test
  (voir section 5). Le nom du cookie qui prouve la connexion n'est pas documenté : **non vérifié**.
- **Méthode sûre, sans API privée** : ouvrir un fichier ou `https://www.figma.com/files` dans la
  partition et regarder où l'on arrive. Une redirection vers `/login` veut dire « pas connecté ».
  Dans l'onglet, `did-navigate` vers `/login` suffit pour afficher « Se connecter à Figma ».
- **« Connecté en tant que … »** : Figma n'a pas d'API publique qui lise la session web.
  `https://www.figma.com/api/user/state` existe (il répond 202 sans session), mais c'est un appel
  interne, non documenté, qui peut changer : **non vérifié**, à essayer par `ses.fetch` avec un vrai
  compte. Si le compte a aussi un jeton, `/v1/me` donne le nom de façon officielle. On peut aussi
  demander le nom à l'ajout du compte.

### Ce qui bloque, et les contournements

- **Connexion Google** : depuis le 4 janvier 2021, Google refuse la connexion dans les navigateurs
  intégrés (CEF, webviews). Il répond `disallowed_useragent` ou « Ce navigateur n'est peut-être pas
  sécurisé ». Il demande d'utiliser le navigateur du système [15][16]. Electron est concerné.
  Contournements, du plus propre au moins propre :
  1. **E-mail + mot de passe Figma** dans la webview. Un compte Figma créé avec Google peut-il se
     donner un mot de passe ? **Non vérifié**.
  2. **SSO de l'organisation** (SAML), si le client en a un : il passe en général dans une webview.
     **Non vérifié**.
  3. **Le passage par le navigateur du système**, comme le fait Figma Desktop. figma-linux le
     reproduit (section 5) : `shell.openExternal` vers une page de Figma, puis retour par un lien
     `figma://` qui porte un secret, remis à la page. Ça marche avec Google, mais ça repose sur une
     interface **interne** de Figma (`window.__figmaDesktop`, `startAppAuth`/`finishAppAuth`) et sur
     le schéma `figma://`. Ce schéma appartient à l'app Figma Desktop si elle est installée chez
     Theo : conflit probable. **Fragile, à éviter.**
  4. Changer l'agent utilisateur de la partition (`ses.setUserAgent`) pour retirer `Electron/…`.
     Ça passe parfois, mais c'est contourner exprès une protection de Google, et Google peut le
     détecter autrement. **À ne pas faire.**
- **`X-Frame-Options` / `frame-ancestors`** : ne concernent que les iframes. Dans une `<webview>`,
  on n'en a pas besoin.
- **Les fenêtres surgissantes** (popups) : sans l'attribut `allowpopups`, `window.open` est refusé
  dans la webview [13]. La connexion Google de Figma ouvre une popup. Les liens « ouvrir dans
  Figma » aussi. Il faut décider au cas par cas : `setWindowOpenHandler` côté principal, qui ouvre
  `figma.com/*` dans la même partition et le reste dans le navigateur du système.
- **Le conseil d'Electron** : « We currently recommend to not use the `webview` tag » ; il propose
  `WebContentsView` à la place [13]. `<webview>` marche et Jarvis l'utilise déjà pour les aperçus.
  Rester dessus est acceptable ; la partition et les événements sont les mêmes avec
  `WebContentsView`.

## 4. Savoir quel écran Theo regarde

- **Par l'URL, c'est la bonne voie.** L'éditeur écrit `node-id=<page ou cadre>` dans l'adresse
  (constaté : `?node-id=5-620&p=f` dès l'ouverture). La `<webview>` émet `did-navigate-in-page`
  (`url`, `isMainFrame`) quand l'adresse change sans recharger la page [13]. Jarvis lit `node-id`
  (`5-620` → `5:620` pour Framelink) et le range comme « écran regardé » de l'onglet. L'agent le
  reçoit par le serveur MCP `atelier`, ou dans le contexte de la session.
- **Non vérifié** : si l'URL suit **chaque sélection** de cadre, ou seulement le changement de
  page. Sans compte, l'éditeur ne laisse pas sélectionner, l'essai n'a pas pu le dire. Si l'URL ne
  suit que la page, il reste deux appuis : le lien ouvert par Jarvis (qui a déjà un `node-id` pour
  l'écran d'un ticket), et la commande Figma « Copier le lien de la sélection », que Jarvis peut lire
  dans le presse-papiers. **À tester en dix minutes avec le compte du studio.**
- **`postMessage` de l'Embed API : non.** Les événements (`INITIAL_LOAD`, `PRESENTED_NODE_CHANGED`
  avec `presentedNodeId`, `NEW_STATE`, `MOUSE_PRESS_OR_RELEASE`, `REQUEST_CLOSE`,
  `LOGIN_SCREEN_SHOWN`, `PASSWORD_SCREEN_SHOWN`) sont réservés aux **prototypes**
  (`embed.figma.com/proto/…`). Ils exigent une app OAuth et ses origines déclarées (`client-id`),
  et ils sont envoyés à la **page parente d'une iframe** [9][17]. Dans la webview de Jarvis, il n'y a
  ni iframe ni parent. Aucun événement n'est documenté pour un fichier `design`.
- **À éviter** : injecter un script de préchargement (`preload`) dans figma.com pour lire l'état
  interne de l'éditeur. Ça marcherait peut-être, mais ça casserait à la prochaine mise à jour de
  Figma.

## 5. Ce que font les outils open source

Seul figma-linux affiche vraiment Figma dans une app de bureau. Les autres pistes de la liste soit
n'affichent pas Figma, soit ne sont pas open source. Code lu sur GitHub sans compte ni jeton.

| Outil | Méthode | Connexion | Suivi de l'écran |
|---|---|---|---|
| **figma-linux** [18] (client Electron non officiel, actif en 2026) | un `BrowserView` par onglet, qui charge `https://www.figma.com` directement (`src/main/Ui/Tab.ts`, `src/main/Ui/MainTab.ts`) | Il se fait passer pour Figma Desktop : ajoute `Figma/<ver>` à l'agent utilisateur (`src/main/Session.ts`) et expose `window.__figmaDesktop` par un preload (`src/renderer/DesktopAPI/webBinding.ts`). La connexion part dans le navigateur du système (`shell.openExternal` vers `…?desktop_protocol=figma`), revient par un lien `figma://…g_secret=…`, remis à la page (`src/main/Ui/WindowManager.ts`, l. ~266-284). Google n'est donc jamais ouvert dans Electron. « Connecté » = cookie `figma.session` présent (`Session.ts`). Pas de partitions : tout dans `defaultSession`, et c'est le multi-compte de Figma (`?fuid=`) qui distingue les comptes. | Aucun : il lit `getURL()` pour restaurer les onglets, jamais `node-id`. |
| **figma/embed-kit-2.0-example** [17] (exemple officiel) | iframe `embed.figma.com/proto/<clé>?node-id=…&embed-host=…&client-id=…` (`index.html`, `script.js`) | Pas traitée (prototype public) | `postMessage` : `PRESENTED_NODE_CHANGED` → `data.presentedNodeId` ; commandes `NAVIGATE_FORWARD`, `NAVIGATE_BACKWARD`, `RESTART`. Prototypes seulement. |
| **SpeedyOrc-C/Figma-Prototype-Wrapper** [19] | fabrique des URL d'iframe `embed.figma.com/proto/…` à partir d'un lien collé (`src/lib/FigmaProject.ts`) | aucune | aucun |
| **AnimaApp/anima-sdk** [20] (sans licence) | API REST, n'affiche rien (`sdk/src/FigmaRestApi.ts`) | jeton `figd_…` en `X-FIGMA-TOKEN`, ou `figu_…` en `Bearer` | `sdk/src/utils/figma.ts` lit `fileKey` et `node-id` dans un lien (`-` → `:`), comme `nameFromLink`/`targetsFrame` de Jarvis |

Pistes vérifiées et écartées :

- **Onlook** n'intègre pas Figma : sa doc dit d'exporter en SVG ou PNG, puis d'importer à la main
  (`docs/content/docs/tutorials/figma-to-onlook.mdx`) [21].
- **figma/code-connect** relie des composants de code à Figma, sans visionneuse.
- **BuilderIO/figma-html** convertit un site en Figma : c'est le sens inverse.
- **L'extension VS Code officielle de Figma** n'est pas open source. Elle explique pourtant le
  `frame-ancestors … vscode-webview:` vu sur figma.com : Figma autorise les webviews de VS Code à
  l'encadrer.
- Aucune extension VS Code ni app Tauri open source avec une webview Figma n'a été trouvée.
  **Penpot** n'a pas été examiné.

Ce qu'on en retient pour Jarvis : charger figma.com directement, comme figma-linux, c'est ce qui
marche. Le reste de sa méthode (se faire passer pour Figma Desktop) est à ne pas copier. Aucun outil
ne suit `node-id` : la lecture de l'URL proposée en section 4 est à nous.

## Recommandation pour l'implémentation

1. **Accès MCP (Framelink)**
   - Pour chaque compte qui a un jeton, et dont un projet a des maquettes, une entrée
     `figma-<compte>` dans le fichier MCP de la session (`mcpConfig`) :
     `npx -y figma-developer-mcp@0.13.2 --stdio --env=/dev/null --no-telemetry` plus
     `--image-dir=<dépôt>` (ou `--skip-image-downloads`), avec
     `env: { FIGMA_API_KEY: "${JARVIS_FIGMA_TOKEN_<COMPTE>}" }`.
   - Le jeton est déchiffré par `safeStorage` dans le processus principal et mis seulement dans
     l'environnement du processus `claude`. Jamais dans un fichier, jamais dans les arguments.
   - Dire à l'agent, dans le contexte, quel serveur sert quel fichier (`figma-studio` pour
     `abc123`…).
2. **Ajout d'un jeton**
   - Le lien « Créer un jeton dans Figma », avec les portées à cocher écrites en clair :
     `file_content:read`, `current_user:read`, et `file_metadata:read` en option.
   - Le champ pour coller le jeton, et la durée choisie (90 jours conseillés).
   - Test par `GET /v1/me` : on affiche « Jeton de <handle> · expire dans N j ».
   - Jarvis range la date d'expiration lui-même ; un 403 = « à refaire ».
   - Prévenir si le siège est View/Collab : 20 lectures par mois.
3. **Affichage**
   - Charger directement le lien `https://www.figma.com/design/<clé>/…?node-id=…` dans la
     `<webview>`, sans passer par `/embed`, puisque l'embed y mène de toute façon.
   - Partition `persist:figma-<compte>` ; le compte entre dans la `key` React.
   - Le lien de chaque maquette garde son compte (ticket 17). « Se connecter… » ouvre
     `https://www.figma.com/login` dans la même partition. On détecte « pas connecté » par une
     redirection vers `/login`.
   - Popups : `setWindowOpenHandler`, figma.com dans la même partition, le reste dehors.
   - Dans Réglages, l'aide de « Se connecter… » dit : « e-mail et mot de passe ; Google ne marche
     pas dans Jarvis ».
4. **Écran regardé** : écouter `did-navigate` et `did-navigate-in-page`, extraire `node-id`, le
   garder par onglet, et le donner à l'agent avec le `fileKey`.
5. **Trois essais de dix minutes avec le compte du studio**, avant de coder plus loin :
   - l'URL suit-elle chaque sélection de cadre ?
   - quel cookie, ou quel appel (`/api/user/state`), prouve la connexion et donne le nom ?
   - un compte Google peut-il se donner un mot de passe Figma ?

## Sources

1. Framelink, README et paquet npm `figma-developer-mcp` 0.13.2 (lu dans le tarball : `README.md`, `dist/bin.js`, `dist/chunk-BMERTI2I.js`) — https://www.npmjs.com/package/figma-developer-mcp
2. Dépôt GitHub GLips/Figma-Context-MCP — https://github.com/GLips/Figma-Context-MCP
3. Figma, spécification OpenAPI de l'API REST (`openapi/openapi.yaml`, lu le 2026-10-11 : `security` de chaque appel, portées, schéma `User`) — https://github.com/figma/rest-api-spec ; Scopes — https://developers.figma.com/docs/rest-api/scopes/
4. Figma, Rate limits — https://developers.figma.com/docs/rest-api/rate-limits/
5. Claude Code, MCP (remplacement `${VAR}` dans `.mcp.json`, `--strict-mcp-config`) — https://code.claude.com/docs/en/mcp
6. Figma, Personal access tokens — https://developers.figma.com/docs/rest-api/personal-access-tokens/ ; Users endpoints — https://developers.figma.com/docs/rest-api/users-endpoints/
7. Figma, Embed Kit 2.0 — https://developers.figma.com/docs/embeds/embed-kit-2.0/
8. Figma, Embed a Figma file — https://developers.figma.com/docs/embeds/embed-figma-file/
9. Figma, Embed API — https://developers.figma.com/docs/embeds/embed-api/
10. Figma, Security and access (embeds) — https://developers.figma.com/docs/embeds/security-access/ ; Help Center, Embed files and prototypes — https://help.figma.com/hc/en-us/articles/360039827134
11. Figma, Troubleshooting (embeds, Storage Access API) — https://developers.figma.com/docs/embeds/troubleshooting/
12. Figma Help Center, Interact with embeds (cité par la recherche web : « You may be redirected to the browser to log in ») — https://help.figma.com/hc/en-us/articles/360051741274
13. Electron, `<webview>` tag — https://www.electronjs.org/docs/latest/api/webview-tag
14. Electron, session — https://www.electronjs.org/docs/latest/api/session
15. Google Developers Blog, « Guidance to developers affected by our effort to block less secure browsers and applications » (2020) — https://developers.googleblog.com/2020/08/guidance-for-our-effort-to-block-less-secure-browser-and-apps.html
16. Google Developers Blog, « Upcoming security changes to Google's OAuth 2.0 authorization endpoint in embedded webviews » — https://developers.googleblog.com/en/upcoming-security-changes-to-googles-oauth-20-authorization-endpoint-in-embedded-webviews/
17. figma/embed-kit-2.0-example — https://github.com/figma/embed-kit-2.0-example
18. Figma-Linux/figma-linux (branche `dev`) — https://github.com/Figma-Linux/figma-linux ; fichiers : https://github.com/Figma-Linux/figma-linux/blob/dev/src/main/Ui/Tab.ts , https://github.com/Figma-Linux/figma-linux/blob/dev/src/main/Session.ts , https://github.com/Figma-Linux/figma-linux/blob/dev/src/main/Ui/WindowManager.ts , https://github.com/Figma-Linux/figma-linux/blob/dev/src/renderer/DesktopAPI/webBinding.ts
19. SpeedyOrc-C/Figma-Prototype-Wrapper — https://github.com/SpeedyOrc-C/Figma-Prototype-Wrapper/blob/main/src/lib/FigmaProject.ts
20. AnimaApp/anima-sdk — https://github.com/AnimaApp/anima-sdk/blob/main/sdk/src/FigmaRestApi.ts
21. onlook-dev/onlook — https://github.com/onlook-dev/onlook/blob/main/docs/content/docs/tutorials/figma-to-onlook.mdx
22. Essais du 2026-10-11 (sans compte) : en-têtes HTTP de `www.figma.com/design/…`, `/login`, `/embed`, `embed.figma.com/design/…`, `/api/user/state` (curl), et ouverture du fichier public `nrPSsILSYjesyc5UHjYYa4` dans un navigateur (Playwright).
