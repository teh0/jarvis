# Les secrets d'un projet

Type: prototype
Status: open
Assignee: Theo
Blocked by:

## Question

Theo, 2026-10-12 : « il y a un vrai taff de comment gérer les secrets ». Aujourd'hui : le
`.mcp.json` écrit `${VAR}` (décision 005) mais la valeur vient de l'environnement où Jarvis a été
lancé ; seuls les jetons Figma ont une vraie réserve (chiffrés par le trousseau, injectés par
session) ; les `.env*` du dépôt sont recopiés dans les dossiers de travail. La résolution par le
trousseau ou 1Password prévue par 005 n'est pas construite.

Piste posée en séance : une réserve de secrets par projet, plus une globale pour le studio (nom +
valeur chiffrée, comme Figma), un onglet « Secrets » (noms, valeurs masquées), injectés dans
l'environnement de chaque session du projet (le `${VAR}` du `.mcp.json` marche seul) ; une session
peut **demander** un secret par une carte où Theo colle la valeur, qui va dans la réserve sans
passer par la conversation ; `sign-in.md` ne dit que le nom ; jamais la valeur affichée, écrite ou
commitée (garde-fous du studio).

Benchmark d'abord : **Paperclip** (open source, « le gère très bien » selon Theo), lu en entier sur
ce point ; puis 1Password CLI (`op run`, références `op://`), le trousseau macOS, direnv/dotenvx,
et ce que font Claude Code et Codex de l'environnement d'une session. À trancher : la portée
(projet, studio, ticket), où vivent les valeurs, qui les voit, comment une session en demande une,
et l'import des `.env` existants.
