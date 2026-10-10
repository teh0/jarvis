# 005 · Les identifiants sont des variables d'environnement par projet

**Adoptée.** Octobre 2026. Complétée par [012](012-une-fiche-par-projet.md).

## Le constat, mesuré
Relevé sur la machine du studio : **15 projets, 11 serveurs MCP distincts, 19 déclarations** —
`ruflo` ×7, `Framelink` ×5, `revenuecat` ×3.

**9 déclarations portent un secret en clair.** Six en dur dans un `.mcp.json`, trois en
**argument de ligne de commande** — et 4 process tournaient alors avec la clé Figma visible par
`ps` pour n'importe quel process de la machine.

Deux mécanismes coexistaient sans règle : `.mcp.json` à la racine des dépôts, et
`~/.claude.json` → `projects[chemin].mcpServers`.

Aucun secret n'était parti sur GitHub : les fichiers qui en contiennent sont gitignorés.

## La décision
**Les identifiants MCP et les identifiants de test sont le même mécanisme** : des variables
d'environnement par projet. Une variable déclarée une fois sert au serveur MCP, aux commandes de
QA et au build.

Portée **projet**, et une règle qui la rend sûre : **le `.mcp.json` porte la forme, jamais la
valeur.**

```json
"headers": { "Authorization": "Bearer ${SUPABASE_ACCESS_TOKEN}" }
```

Claude Code étend `${VAR}` et `${VAR:-défaut}` dans `command`, `args`, `env`, `url` et
`headers`. Variable absente : `claude mcp list` la signale **par son nom**.

Le fichier devient commitable. Un nouveau dev clone et voit ce qu'il lui faut.

## Qui donne la valeur
Le trousseau macOS ou 1Password, résolus **au lancement** — par un hook `SessionStart` pour les
sessions lancées à la main, par l'app pour celles qu'elle lance. C'est le mécanisme que
l'ancienne factory avait déjà, avec ses références `op://` ; il visait les identifiants de test
au lieu des MCP.

Les secrets passent par `env`, jamais en argv.

## L'app n'invente pas de format
Elle écrit le même `.mcp.json` que `claude mcp add --scope project`. Pas de base cachée. Ce
qu'elle ajoute : la forme correcte du premier coup, la valeur rangée au moment de la saisie,
l'alerte quand une clé sert déjà sur quatre autres projets, et la portée par agent — que
`.mcp.json` ne sait pas exprimer.

**Un point à connaître** : en `claude -p`, via le SDK et en session cloud, l'approbation des
serveurs de `.mcp.json` est **sautée**. Un fichier commité est donc accordé d'office à tout
agent headless.

## Reste à faire
Normaliser les 8 `.mcp.json` sur la forme de Basta — seul dépôt à l'appliquer aujourd'hui —
sortir Framelink de `~/.claude.json`, et remettre un hook de résolution.
