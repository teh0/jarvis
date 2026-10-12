# Ce que les moteurs lisent seuls

Type: research
Status: resolved
Blocked by:

## Question

Ce que Claude Code et Codex lisent d'eux-mêmes dans un dépôt, d'après leur documentation :
`CLAUDE.md`, `AGENTS.md` (à la racine, dans les sous-dossiers), les imports `@fichier`, un
`CLAUDE.md` qui est un lien symbolique (et sur Windows ?), `.mcp.json` ailleurs qu'à la racine,
et toute convention reconnue pour un dossier de projet comme `.jarvis/`. Le but : savoir si « un
seul `AGENTS.md`, `CLAUDE.md` en lien » tient tel quel.

## Answer

Ça tient, avec deux corrections. Claude lit `AGENTS.md` seul depuis la 2.1.277, mais plus du tout
dès qu'un `CLAUDE.md` existe au-dessus : il faut donc un `CLAUDE.md` en lien à côté de **chaque**
`AGENTS.md` (racine et sous-projets), règle à vérifier par un test. Le lien plutôt que
`@AGENTS.md` : l'import casse quand Claude est lancé dans un sous-projet (seul défaut du lien :
Windows). `.mcp.json` à la racine est lu depuis la racine et les sous-dossiers ; Codex ne le lit
pas (`.codex/config.toml`). Aucun moteur ne lit `.jarvis/` seul : `AGENTS.md` y renvoie en une phrase.

Détail sur `research/moteurs-lisent-seuls`, docs/recherche/ce-que-les-moteurs-lisent-seuls.md
