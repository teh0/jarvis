# Ce que la mise en place écrit dans le dépôt du client

Type: grilling
Status: resolved
Blocked by:

## Question

La mise en place écrit-elle un `CLAUDE.md` / `AGENTS.md` dans le dépôt du client (une copie de la
fiche), ou rien ?

## Answer

**Rien** (Theo, 2026-10-11). La fiche, les garde-fous et les outils restent dans l'atelier, qui les
donne aux agents à chaque session : une seule source, pas de copie qui diverge, rien de généré dans
les diffs des devs du client. Seules les leçons entrent dans le `CLAUDE.md` du projet, comme
aujourd'hui, par la case de l'ouverture d'une PR. (Pour un projet **créé**, le squelette peut
contenir l'`AGENTS.md` que pose `create-next-app` : c'est le fichier de l'outil, pas le nôtre.)
