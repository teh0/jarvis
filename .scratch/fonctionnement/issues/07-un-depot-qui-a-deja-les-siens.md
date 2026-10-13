# Un dépôt qui a déjà ses fichiers, un client qui refuse .jarvis

Type: grilling
Status: resolved
Assignee: Theo
Blocked by: 06

## Question

À l'import, que fait-on d'un `CLAUDE.md` ou d'un `AGENTS.md` qui existe déjà avec du contenu (on le
range dans la fondation, on le garde à côté, on le réduit à l'entrée) ? Et si un client refuse
`.jarvis/` dans son git : le dossier hors de git (et alors comment il évolue par PR ?), ou pas de
Jarvis sur ce projet ?

## Answer

2026-10-12, tranché par le skill `setup` et son essai sur Basta : le contenu existant est gardé ; un `CLAUDE.md` devient `AGENTS.md` (même contenu) avec un lien symbolique `CLAUDE.md` ; ce qui appartient à une pièce de la fondation y est déplacé avec l'accord de la personne. Un client qui refuse `.jarvis/` : non traité, le jour où il arrive.
