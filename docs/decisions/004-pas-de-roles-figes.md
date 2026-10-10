# 004 · Pas de rôles figés, des agents composés au lancement

**Remplacée par [011](011-les-workflows-se-branchent-par-une-fiche.md)** : les rôles appartiennent au workflow branché, pas à l'atelier. Octobre 2026.

## Ce qu'on faisait
Un casting de rôles en fichiers : `cadreur`, `implementeur`, `repondeur`, `relecteur`, `qa`.
Hérité de l'ancienne factory du studio (`pmo`, `cto`, `dev`, `reviewer`…), celle qui a été
abandonnée **pour cause de rigidité**.

## Le problème
**Cinq fichiers, dont trois quasi identiques.** `cadreur` et `implementeur` partageaient leur
corps à trois lignes près. Un rôle fige un paquet (prompt + outils + modèle) : dès qu'une tâche
n'y rentre pas, on crée un sixième rôle. C'est comme ça qu'on passe de trois à sept.

Et la rigidité se propageait : l'écran de configuration MCP avait cinq colonnes **parce qu'il y
avait cinq rôles**.

**Correction d'attribution** : ce casting ne vient pas de mattpocock. Son manifeste déclare 27
skills et **zéro agent**. Quand `implement-spec` parallélise, il parle d'« exploration
subagent », « implementer subagent », « merger subagent » — décrits par leur tâche, créés à la
volée.

## La décision
**Un sous-agent est une frontière de contexte, pas un personnage.** Le savoir vit dans les
skills ; un sous-agent est lancé pour avoir une fenêtre neuve et reçoit son instruction.

- `cadreur` et `implementeur` fusionnent en **`executant`**, qui reçoit l'instruction, le skill
  à charger et le périmètre. Cadrer, construire, diagnostiquer : le même agent.
- Le nom du rôle devient une **étiquette d'affichage**, écrite dans le prompt.
- `repondeur` **garde son fichier**, parce que sa valeur *est* une contrainte : lecture seule,
  `disallowedTools: mcp__*`, et il ne voit jamais le raisonnement de celui qui l'interroge. Ça,
  un prompt écrit à la volée ne le garantit pas.

## Ce que le SDK permet
`Options.agents` est un `Record<string, AgentDefinition>`, et `AgentDefinition` porte
`description`, `prompt`, `tools`, `disallowedTools`, **`mcpServers`**, **`skills`**, `model`,
`maxTurns`, `permissionMode`, `effort`, `omitClaudeMd`.

L'app compose donc la définition dont elle a besoin pour **ce ticket-là** : un ticket Flutter
donne `skills: ['dev-flutter','tdd']` et aucun MCP ; un ticket backoffice donne
`mcpServers: [supabase]`. Aucun fichier de rôle à tenir.

Les fichiers restent le repli pour les sessions lancées à la main.

## Un piège évité
Le `tools` d'un **fichier** d'agent accepte `mcp__<serveur>` et `mcp__<serveur>__*`, mais il ne
fait que **filtrer** : le serveur est démarré par la session de toute façon, et ses définitions
restent dans le contexte de l'orchestrateur. L'économie de contexte se joue au niveau de la
session (`--strict-mcp-config`), la **permission** au niveau de l'agent. On avait d'abord
justifié une matrice par une économie qui n'existait pas.
