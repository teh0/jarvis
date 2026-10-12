# Skills, MCP et architecture : ce qui sert vraiment

Type: grilling
Status: resolved
Blocked by:

## Question

Faut-il une config de skills par projet, des skills par stack, et où imposer une architecture ?

## Answer

Theo, 2026-10-11, après comparaison avec Orca, T3 Code, superpowers et Matt Pocock :

- **Theo travaille surtout avec des MCP** : un MCP donne un accès (Supabase, Figma, PostHog), une skill
  une méthode. **Les MCP passent en premier** : étape « Les serveurs MCP » du tunnel, onglet « MCP » du
  projet, source de confiance le `.mcp.json` du dépôt.
- **Skills au minimum** : l'onglet « Outils de l'IA » montre les workflows du projet et les skills que
  le dépôt contient déjà ; pas de système d'installation ni de skills par stack pour l'instant. Le jour
  venu : les skills d'un projet dans `.agents/skills/` (le dossier du standard, lu par Codex, Cursor,
  Copilot…), et l'atelier fait le raccord pour Claude **hors de git** (comme T3 Code et Orca). Rien de
  bricolé n'est committé.
- **L'architecture d'un projet ne passe pas par une skill** (une skill n'est lue que si l'agent la juge
  utile) : elle s'écrit dans le dépôt — `AGENTS.md` / `CLAUDE.md` chargés à chaque session, fiches de
  décision — et se fait respecter par le lint et les tests du champ « Vérifier », plus la relecture.
  Superpowers suit le code existant ; Matt Pocock écrit glossaire et ADR dans le dépôt. Ce n'est pas
  contraire à « rien dans le dépôt » : c'est la documentation du projet, écrite par Theo, pas une copie
  de la fiche. Pour un projet neuf, le premier ticket « poser l'architecture » écrit cet `AGENTS.md`.
- **Les mots** : « MCP » pour les serveurs MCP (onglet du projet, étape du tunnel, page de la barre
  latérale), « Comptes » pour GitHub et Figma dans les réglages, « Sous-projets » au lieu de
  « Périmètres ». La page d'un projet reprend les étapes du tunnel : Sous-projets, Outils de l'IA, MCP,
  Fiche, Figma.
