# Les secrets d'un projet — benchmark et proposition

Recherche du 2026-10-12 pour le ticket 25. Aucune valeur de secret dans ce fichier : seulement des noms.

## 1. Paperclip, lu dans le code (v2026.1001.0 installée)

Code lu dans `~/.npm/_npx/0aa74679bec75e15/node_modules/@paperclipai/` (dépôt : github.com/paperclipai/paperclip).

**Rangement.** Fournisseur par défaut `local_encrypted` (`server/dist/secrets/local-encrypted-provider.js`) : AES-256-GCM, une clé maître de 32 octets dans un fichier `0600` (`~/.paperclip/instances/default/secrets/master.key`), ou dans `PAPERCLIP_SECRETS_MASTER_KEY`. AWS Secrets Manager est construit ; GCP et Vault sont des coquilles qui ne gardent qu'une **référence** (`external-stub-providers.js`). Tables (`db/dist/schema/`) : `company_secrets` (nom, clé, portée `company` ou `user`), `company_secret_versions` (une ligne par version, empreinte sha256), `company_secret_bindings`, `secret_access_events`, `company_secret_proposals`, `user_secret_definitions`.

**Ce qui est remarquable :**

1. **Le secret et son usage sont séparés.** Un secret appartient à la société. Un *binding* l'attache à une cible (agent, projet, environnement, routine) sous un chemin : `env.CLE` (injecté dans l'environnement) ou `access.ALIAS` (lisible à la demande, jamais injecté). La config d'un agent ne contient que `{type:"secret_ref", secretId, version}` (`services/secrets.js`, `canonicalizeBinding`).
2. **L'injection se fait par couches au lancement** (`services/heartbeat.js`, l. 970–1070) : environnement, puis agent, puis projet, puis routine. Chaque couche est déchiffrée juste avant le lancement, et les noms injectés sont notés (`secretKeys`).
3. **Le run est bloqué avant de partir.** Si un secret obligatoire manque : `ConfigurationIncompleteFailure` avec `secret_binding_missing`. Le message nomme ce qui manque, sans aucune valeur.
4. **L'agent voit les noms, pas les valeurs.** `GET /api/agents/me/secrets` ne renvoie que des métadonnées. `POST …/secrets/:key/value` demande un jeton lié au run en cours. Chaque lecture, même ratée, est tracée dans `secret_access_events` et `activity_log` (`resolveSecretValueForAgentAccess`).
5. **Masquage par valeur.** Une valeur lue est inscrite, chiffrée, dans le contexte du run (`paperclipSecretRedactions`). Ensuite, toute sortie du run ou du ticket est réécrite par correspondance exacte, du plus long au plus court (`services/run-secret-redaction.js`). L'`env` journalisé au lancement est remplacé par `***REDACTED***` (`heartbeat.js` l. 16318).
6. **Propositions de secrets : de l'agent vers l'humain.** Un agent qui *reçoit* un identifiant (par OAuth, par mail, collé par quelqu'un) doit l'envoyer tout de suite par `POST /api/agents/me/secret-proposals`. La valeur est chiffrée et n'est jamais renvoyée. Une carte `request_confirmation` « Confirm secret binding » s'affiche, et seul un humain peut la valider. Garde-fous : expiration à 14 jours, au plus 20 propositions en attente et 20 par minute, chiffré effacé une fois la proposition traitée (`services/secret-proposals.js`, `skills/paperclip/SKILL.md` § « Proposing Credentials Safely »).
7. **Rotation** = une nouvelle version (`latest` ou version fixée). **`strictMode`** (désactivé par défaut) refuse une valeur en clair pour une clé qui ressemble à un secret. Il existe aussi des **secrets par personne**.

**Ce qu'il n'a pas** : une carte « l'agent demande, l'humain colle ». La demande va dans l'autre sens (propositions), ou passe par le blocage « configuration incomplète » avec un lien vers le réglage. Notre carte serait donc nouvelle. On peut la calquer sur la carte de proposition : validation humaine seulement, valeur jamais renvoyée à l'agent.

**Point faible** : la clé maître est rangée en clair à côté de la base. Le `safeStorage` de Jarvis (clé dans le trousseau macOS) fait mieux.

## 2. Comparatif

| Approche | Où vivent les valeurs | Comment elles arrivent à la session | L'agent peut-il lire la valeur ? | Effort pour nous |
|---|---|---|---|---|
| Aujourd'hui (Figma à part) | shell de lancement, `.env*` recopiés | héritage de `process.env`, `.env` dans le worktree | oui (`env`, `cat .env`) | — |
| Réserve Jarvis (modèle Figma généralisé) | SQLite, chiffré par `safeStorage` | env du pty au lancement | oui par `$VAR` dans un Bash ; le masquage limite la casse | moyen : le motif existe déjà |
| Trousseau macOS (`security find-generic-password -w`) | Keychain | Jarvis lit au lancement | oui | faible, mais Jarvis chiffre déjà avec la clé du trousseau : peu de gain |
| 1Password (`op run`, références `op://`, `op inject`) | coffre 1Password | `op run -- claude` résout les références ; sorties masquées par défaut (`--no-masking` pour les voir) | oui (l'env du sous-process est en clair) | moyen ; dépend d'un abonnement et du déverrouillage. Bon fournisseur *optionnel* |
| dotenvx | `.env` chiffré dans le dépôt + clé privée (`.env.keys` / `DOTENV_PRIVATE_KEY`) | `dotenvx run --` | oui | propre au dépôt client, impose un outil au client |
| direnv | `.envrc` en clair | shell qui entre dans le dossier | oui | ne protège rien, et ne sert pas un pty lancé par une app |

Aucune approche n'empêche un agent qui *exécute* des commandes de lire une variable de son propre environnement. La vraie protection, c'est : ne pas mettre la valeur dans le contexte, masquer ce qui y entre quand même, et tracer.

## 3. Ce que fait Claude Code

- `.mcp.json` remplace `${VAR}` et `${VAR:-défaut}` dans `command`, `args`, `env`, `url` et `headers`. Si une variable manque, la config se charge quand même, le texte `${VAR}` reste tel quel, et `claude mcp list` prévient. Dans l'`url` ou les `headers` d'un serveur distant, certains noms (`ANTHROPIC_API_KEY`, `NPM_TOKEN`…) valent toujours vide. Il existe aussi `headersHelper` : un script qui fournit les en-têtes à chaque connexion (code.claude.com/docs/en/mcp).
- `CLAUDE_CODE_MCP_ALLOWLIST_ENV=1` : un serveur MCP stdio ne reçoit plus que l'environnement de base plus son propre `env` (code.claude.com/docs/en/env-vars).
- **Les transcripts sont en clair** : « If a tool reads a `.env` file or a command prints a credential, that value is written to `projects/<project>/<session>.jsonl` ». Remèdes cités par la doc : baisser `cleanupPeriodDays`, `CLAUDE_CODE_SKIP_PROMPT_HISTORY`, des règles qui refusent `Read(./.env)` (code.claude.com/docs/en/claude-directory § Plaintext storage ; settings).

## 4. Proposition pour Jarvis

**Portées.** Deux réserves : **projet** et **studio**. Les secrets d'un projet vont dans toutes ses sessions. Un secret studio (GitHub, Plane, Figma…) n'entre dans un projet que s'il y est **coché**. C'est le binding de Paperclip réduit au minimum : il évite de donner un jeton studio à chaque dépôt client. Pas de portée « ticket ».

**Rangement.** Le motif de `figmaAccounts.ts`, généralisé : table `secrets` (portée, nom de variable, sorte `api` ou `identifiant de test`, note, valeur chiffrée par `safeStorage`, empreinte sha256, date d'ajout, date de dernière vérification), plus une table des versions pour la rotation. L'empreinte sert à l'alerte prévue par 005 (« cette clé sert déjà sur 4 projets ») et au masquage. Figma rejoint la réserve plus tard.

**Injection.** Dans l'`env` du pty, comme `figma.env` aujourd'hui (`index.ts` l. 1276 et suivantes), dans cet ordre : `SESSION_ENV`, studio coché, projet, Figma. Le `${VAR}` du `.mcp.json` marche alors sans rien ajouter. Il faut aussi injecter dans les commandes `run` et `verify` lancées par Jarvis (`setupView.ts`, `route.ts`), qui ne passent aujourd'hui que `process.env`. Ajouter `CLAUDE_CODE_MCP_ALLOWLIST_ENV=1`. Garder le refus de l'argv. Plus tard : transmettre une **liste blanche** du shell plutôt que tout `process.env` (`cleanEnv` dans `terminal.ts` ne retire que les identifiants Anthropic).

**La carte « demander un secret ».** Un outil MCP `secret_request({ name, kind, why, scope })`, bloquant comme `ask`. Jarvis affiche une carte avec un champ masqué et une explication en clair. La valeur va du rendu au processus principal par IPC, est chiffrée et rangée. L'outil répond seulement `{ stored: true, name }`. Difficulté : l'env d'un `claude` déjà lancé est figé. Jarvis relance donc la session avec `--resume` et le nouvel env. Il pilote déjà le pty ; **à vérifier** que la reprise garde bien le fil. Second outil : `secrets_list`, qui donne noms, état (`rangé`, `manquant`, `à refaire`) et portée, jamais de valeur. Comme chez Paperclip, une session qui reçoit un identifiant ne l'écrit nulle part : elle le demande par la carte.

**Import des `.env` existants.** À l'ouverture du projet, Jarvis lit les `.env*` du dépôt et affiche **les noms seulement**, avec « Ranger dans la réserve » ligne par ligne, plus les jetons en clair trouvés dans `.mcp.json` et `~/.claude.json` (voir constats). Il réécrit le `.mcp.json` en `${VAR}`. Dans un premier temps, `graft` continue de copier les `.env` : l'app en a besoin. Ensuite, le `.env` du worktree est produit depuis la réserve et supprimé au ménage.

**Ce que l'agent peut faire, ou pas.** Il peut connaître les noms, utiliser `$VAR` dans une commande, et demander un secret par la carte. Il ne peut pas afficher une valeur (`echo`, `env`, `printenv`), lire un `.env`, écrire une valeur dans un fichier, un ticket, un commit ou une capture, ni la mettre en argument quand une variable suffit. Ces règles vont dans les garde-fous du studio. On ajoute des règles de refus `Read(./.env*)` et `Bash(printenv*)` : on peut les contourner, ce n'est qu'une couche.

**`sign-in.md`.** La ligne `Secret:` donne le nom et la réserve, par exemple `TEST_PASSWORD (réserve du projet)`, plus le compte (email, qui n'est pas secret). Le modèle `skills/setup/templates/sign-in.md`, qui dit aujourd'hui « variable name and file », passe à « variable name (réserve Jarvis) ». Les identifiants de test sont des secrets de sorte « identifiant de test » : même réserve, même carte.

**Risques et parades.**
- *Valeur dans un transcript* (commande qui l'affiche, `cat .env`) : Jarvis masque par correspondance exacte avec les valeurs de la réserve tout ce qu'il relit ou garde (fil, journal, preuves, captures texte). Après chaque session, il parcourt le `.jsonl` et prévient : « la valeur de X apparaît dans la session Y : à changer ». On baisse aussi `cleanupPeriodDays`.
- *Valeur visible par `ps`* (argv) : interdite. Les 6 cas relevés plus bas passent en `${VAR}` dans `env`.
- *Secret studio donné à un projet client* : coche explicite par projet.
- *Fuite dans les logs de Jarvis* : ne journaliser que les noms injectés par session. C'est aussi la trace d'audit (qui a reçu quoi), à la manière de `secret_access_events`.

## 5. Constats sur cette machine (noms seulement)

- `~/.zshrc` l. 148 : `CLAUDE_FLOW_ENCRYPTION_KEY` exportée en clair. Elle passe dans **chaque** session Jarvis, parce que `cleanEnv` ne la retire pas.
- `~/.claude.json` : `mcpServers.paperclip.env.PAPERCLIP_API_KEY` en clair ; `mcpServers.plane.headers.Authorization` en clair.
- `~/.claude.json` → `projects[…]` : Framelink avec la clé Figma **en argument** (`--figma-api-key`, visible par `ps`) pour parkeur-api, pol-api-ia, pol, sheech et ignobles-ia-workflow.
- `.mcp.json` en clair (tous ignorés par git, aucun suivi) : `clients/pol/pol` (Figma en argument), `clients/basta/basta-backend`, `clients/fitness-camp/fitnesscamp-backend`, `app/doz/doz-backend`, `app/parkeur/parkeur-api` (en-tête `Authorization` Supabase, et Figma en argument pour parkeur).
- Paperclip : `master.key` (`0600`) dans le même dossier que sa base (`~/.paperclip/instances/default/`) ; `strictMode: false`.

Non parcourus : le contenu des `.env` (attendus) et les transcripts `~/.claude/projects/` (des valeurs y sont probablement déjà).

## Sources et limites

- Code Paperclip 2026.1001.0 installé : `server/dist/secrets/*`, `server/dist/services/{secrets,secret-proposals,run-secret-redaction,heartbeat}.js`, `server/dist/routes/secrets.js`, `db/dist/schema/*secret*`, `server/skills/paperclip/SKILL.md` et `references/api-reference.md`. Lu en JS compilé : je n'ai pas lu l'interface (`ui-dist`), ni la doc en ligne, ni le fournisseur AWS en détail.
- Claude Code : code.claude.com/docs/en/mcp, /settings, /env-vars, /claude-directory.
- 1Password : 1password.dev/cli/secrets-environment-variables ; dotenvx : dotenvx.com/docs/quickstart ; direnv : de mémoire.
- Code Jarvis : `figmaAccounts.ts`, `terminal.ts`, `draft.ts`, `index.ts`, `repo.ts`, `mcp/server.mjs` ; décision 005.
- **Non vérifié** : qu'un `claude --resume` relancé avec un env neuf garde le fil sans perte ; le mécanisme exact du masquage de `op run`.
