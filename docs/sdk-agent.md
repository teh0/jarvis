# Le SDK Agent, et ce qu'il permet pour une interface

Notes de recherche, octobre 2026. Source : `code.claude.com/docs/en/agent-sdk`, pages
*overview*, *typescript*, *permissions*, *user-input*, *sessions*. À relire avant d'écrire du
code d'app, pas de mémoire.

## Ce que c'est

`@anthropic-ai/claude-agent-sdk` (TypeScript et Python) est **Claude Code empaqueté en
bibliothèque**. La doc est explicite : la bibliothèque *lance le binaire Claude Code*. On
n'écrit ni boucle d'agent, ni gestion de contexte, ni parsing de sortie — tout est fourni :
outils intégrés, hooks, sous-agents, MCP, permissions, sessions.

C'est ce qu'utilise Orca (`@anthropic-ai/claude-agent-sdk 0.3.284` dans son `package.json`).
Il ne parse pas la sortie du CLI.

**Et le point qui nous concerne directement** : les skills, commandes et mémoire se chargent
automatiquement depuis le `.claude/` du projet et depuis `~/.claude/`, exactement comme dans
Claude Code. Les plugins se chargent aussi par chemin local. Donc `ignobles-ia-workflow`
reste valable tel quel : une app bâtie sur le SDK **pilote** la chaîne de skills, elle ne la
remplace pas.

## L'ordre d'évaluation des permissions

C'est le cœur du sujet, et il faut le connaître exactement, parce qu'une erreur ici rend
l'interface aveugle. Quand Claude demande un outil, six étapes dans cet ordre :

1. **Hooks** — tournent en premier. Un hook peut refuser net. Un hook qui autorise **ne
   court-circuite pas** les règles de refus et d'approbation qui suivent.
2. **Règles `deny`** (`disallowedTools`, `settings.json`) — bloquent même en
   `bypassPermissions`.
3. **Règles `ask`** — renvoient l'appel vers `canUseTool`, même en `bypassPermissions`.
4. **Mode de permission** — `bypassPermissions` approuve tout ce qui arrive ici ;
   `acceptEdits` approuve les écritures de fichiers ; `plan` renvoie les écritures vers le
   callback.
5. **Règles `allow`** (`allowedTools`, `settings.json`) — approuvent sans demander.
6. **`canUseTool`** — seulement si rien au-dessus n'a tranché.

### Le piège, et il est sérieux

> **Un outil auto-approuvé n'atteint jamais `canUseTool`.**

Donc si on veut que l'interface voie **toutes** les demandes, il ne faut pas compter sur
`canUseTool` seul :

- `permissionMode: 'bypassPermissions'` court-circuite le callback pour presque tout ;
- une entrée nue dans `allowedTools` (`"Read"`) court-circuite cet outil entièrement ;
- le SDK TypeScript émet d'ailleurs un avertissement de processus dans ces deux cas, de code
  `CLAUDE_SDK_CAN_USE_TOOL_SHADOWED`, qu'on peut écouter avec `process.on('warning', …)`.

**Pour une couverture totale, c'est un hook `PreToolUse` qu'il faut**, pas le callback : les
hooks tournent avant toutes les autres étapes, et un refus de hook s'applique même en
`bypassPermissions`.

## `canUseTool`

```typescript
type CanUseTool = (
  toolName: string,
  input: Record<string, unknown>,
  options: {
    signal: AbortSignal;
    suggestions?: PermissionUpdate[];
    decisionReason?: string;
    suppressAlwaysAllowRule?: boolean;
    toolUseID: string;
    agentID?: string;
    requestId: string;
  }
) => Promise<PermissionResult | null>;

type PermissionResult =
  | { behavior: "allow"; updatedInput?: Record<string, unknown>;
      updatedPermissions?: PermissionUpdate[]; toolUseID?: string }
  | { behavior: "deny"; message: string; interrupt?: boolean; toolUseID?: string };
```

Cinq réponses possibles, et elles sont toutes utiles dans une interface :

| Réponse | Comment |
|---|---|
| Approuver | `{ behavior: "allow", updatedInput: input }` |
| Approuver en modifiant | `allow` avec un `updatedInput` différent — Claude ne sait pas qu'on a changé |
| Approuver et retenir | `allow` + `updatedPermissions`, en renvoyant une entrée de `options.suggestions` dont `destination === "localSettings"` : la règle est écrite dans `.claude/settings.local.json` et la question ne revient plus |
| Refuser | `{ behavior: "deny", message: "…" }` — Claude lit le message et peut changer d'approche |
| Refuser en orientant | même chose, avec la consigne dans le message |

`options.suggestions` est la pièce qui rend l'interface intelligente avec le temps : le bouton
« toujours autoriser » n'est pas à inventer, le SDK propose déjà la règle à écrire.

`AskUserQuestion` passe par le **même** callback (`toolName === "AskUserQuestion"`). Sa forme
d'entrée est un tableau `questions[]` avec `question`, `header`, `options[].label/description`,
`multiSelect` ; on répond par `allow` avec `updatedInput: { questions, answers }`, où `answers`
mappe le texte de la question au `label` choisi. `toolConfig.askUserQuestion.previewFormat`
(`"markdown"` ou `"html"`) ajoute un aperçu visuel par option — intéressant pour une vraie UI.

## L'attente longue : `defer`

C'est la trouvaille la plus importante pour nous.

> « The callback can stay pending indefinitely. Execution remains paused until your callback
> returns. »

Donc une interface *peut* tenir une demande ouverte pendant qu'on fait autre chose. Mais la doc
enchaîne tout de suite sur la bonne pratique :

> « If a user might take longer to respond than your process can reasonably stay running,
> register a `PreToolUse` hook that returns the **`defer`** decision instead of waiting in the
> callback, so the process can exit and resume later from the persisted session. »

C'est exactement le problème qu'on a observé à la main : deux sessions de fond restées
« blocked » des jours, puis mortes avec un redémarrage, leur demande perdue. `defer` est la
réponse officielle — **le processus s'arrête, la session persiste, on reprend plus tard.**

Et pour prévenir : le hook **`PermissionRequest`** est prévu pour envoyer une notification
externe (Slack, e-mail, push) quand Claude attend une approbation.

## Les sessions

- L'identifiant se lit sur le message `result` (`message.session_id`), et en TypeScript dès le
  message `system` de sous-type `init`.
- `resume: "<id>"` reprend une session précise ; `continue: true` reprend la plus récente du
  dossier courant ; `forkSession: true` branche une copie sans toucher à l'original.
- Les transcriptions vivent dans `~/.claude/projects/<cwd-encodé>/<session-id>.jsonl`, où
  `<cwd-encodé>` est le chemin absolu avec chaque caractère non alphanumérique remplacé par `-`.
- `persistSession: false` garde une session en mémoire seulement.
- **Et le SDK sait énumérer** : `listSessions()`, `getSessionMessages()`, `getSessionInfo()`,
  `renameSession()`, `tagSession()`. La doc dit explicitement que c'est pour « construire des
  sélecteurs de session, de la logique de nettoyage, des visionneuses de transcription ».

Autrement dit, **la vue multi-projets n'est pas à construire** : elle se lit avec
`listSessions()` plus les champs de `getSessionInfo()`. Les tags et les titres donnent de quoi
grouper par projet.

Le `Query` rendu par `query()` est un `AsyncGenerator<SDKMessage, void>` qui porte aussi
`interrupt()`, `setPermissionMode()`, `setModel()`, `supportedCommands()` et `close()` — donc
l'interface peut interrompre un agent en cours, ou durcir ses permissions à chaud.

## Le piège qui décide de la forme d'une chaîne

**On ne réinstruit pas une session reprise.** `systemPrompt.snapshot` vaut `true` par défaut :
le prompt système est enregistré une fois dans la transcription et rejoué tel quel à chaque
requête suivante, `resume` et `continue` compris. Un `append` ou un `prompt` différent passé
au lancement suivant de la même session est **ignoré en silence**, jusqu'à compaction ou
nouvelle session. On peut poser `snapshot: false`, au prix de la stabilité du cache.

Conséquence directe pour nous : une chaîne qui veut instruire son agent différemment à chaque
étape **ne peut pas être bâtie sur `resume`**. Chaque étape est une session neuve qui reçoit
des pointeurs vers un état écrit ailleurs. `resume` et `forkSession` servent à **rejouer** une
étape qui a dérapé, pas à enchaîner la suivante. La doc d'Anthropic recommande elle-même ce
montage : *« Don't rely on session resume. Capture the results you need as application state
and pass them into a fresh session's prompt. »*

**Il n'existe aucune primitive de passage d'état** entre sessions dans le SDK. `SessionStore`
est un miroir de transcription marqué `@alpha`, pas un bus d'état.

**Ce qui est passé en option doit être repassé à chaque reprise** : `mcpServers`, `settings`,
`plugins`. Les fichiers de configuration sont relus, les options ne le sont pas.

Relevé le 2026-10-07 en dépaquetant `@anthropic-ai/claude-agent-sdk@0.3.292`. Le détail, les
citations et les montages chiffrés sont dans la réponse de recherche de
[l'issue 3](https://github.com/Les-Ignobles/ignobles-ia-workflow/issues/3) — qui liste aussi
ce que cette page ne couvre pas encore : `deleteSession`, `forkSession`, `getSubagentMessages`,
`listSubagents`, les 33 événements de hook, et les quatre champs de coût du hook `SessionStart`.

## Deux limites à connaître

**`AskUserQuestion` ne marche pas dans un sous-agent** lancé via l'outil Agent. Notre chaîne
n'en dépend pas — l'`executant` interroge le `repondeur`, pas l'humain — mais il ne faut pas
bâtir dessus.

**L'authentification.** La doc est nette : *« Unless previously approved, Anthropic does not
allow third party developers to offer claude.ai login or rate limits for their products,
including agents built on the Claude Agent SDK. Use the API key authentication methods. »*
La clause vise ce qu'on **propose à des tiers**, pas un outil interne, mais la conséquence
pratique est à vérifier avant de s'engager : une app sur le SDK facturée à la clé API n'est pas
le même modèle économique qu'un abonnement. Orca annonce pourtant « run any coding agent with
your own subscription » tout en dépendant du SDK — **à éclaircir avant de construire**, c'est
peut-être le facteur décisif.

## Des agents composés au lancement, pas des fichiers

`Options.agents` est un `Record<string, AgentDefinition>`, et `AgentDefinition` porte
`description`, `prompt`, `tools`, `disallowedTools`, **`mcpServers`**, **`skills`**, `model`,
`maxTurns`, `permissionMode`, `effort` et `omitClaudeMd`.

Deux conséquences qui ont changé la conception :

- **Aucun casting de rôles à maintenir.** Une app qui pilote la chaîne fabrique la définition
  dont elle a besoin pour ce ticket-là : un ticket Flutter donne `skills: ['dev-flutter','tdd']`
  et aucun MCP ; un ticket backoffice donne `mcpServers: [supabase]`. Les fichiers d'agents
  restent le repli pour les sessions lancées à la main.
- **La portée MCP par agent est réelle**, pas un simple filtre d'outils : `mcpServers` est un
  champ de la définition. Un répondeur composé avec `disallowedTools: ['mcp__*']` ne peut
  appeler aucun serveur, quoi qu'il arrive.

À ne pas confondre avec le `tools` d'un fichier d'agent, qui accepte `mcp__<serveur>` et
`mcp__<serveur>__*` mais ne fait que **filtrer** : le serveur est démarré par la session de toute
façon, et ses définitions restent dans le contexte de l'orchestrateur. L'économie de contexte se
joue au niveau de la session (`--strict-mcp-config`), la permission au niveau de l'agent.

## Ce que ça implique pour notre interface

| Besoin | La brique |
|---|---|
| voir ce qui tourne sur tous les projets | `listSessions()` + `getSessionInfo()` |
| voir toutes les demandes d'approbation | hook `PreToolUse` pour la couverture totale, `canUseTool` pour décider |
| être prévenu sans surveiller l'app | hook `PermissionRequest` → notification |
| répondre et laisser l'agent reprendre | `{ behavior: "allow" \| "deny" }` |
| ne plus revoir une question tranchée | `updatedPermissions` depuis `options.suggestions` |
| survivre à une attente de plusieurs jours | décision `defer` du hook `PreToolUse`, puis `resume` |
| interrompre un agent parti de travers | `query.interrupt()` |
| garder notre chaîne de skills | chargement auto depuis `.claude/` et `~/.claude/`, plus `plugins` par chemin |

Et le piège à ne pas oublier en écrivant la première ligne : **ne pas lancer les sessions en
`bypassPermissions`**, sinon l'interface ne verra jamais une seule demande.
