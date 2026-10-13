# Les secrets d'un projet

Type: prototype
Status: resolved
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

## Answer

2026-10-12. Construit sur `feat/parcours`, essayé dans une copie de Jarvis à part.

- **Deux réserves**, du projet et du studio, chiffrées par le trousseau du Mac (`safeStorage`) ; un
  secret du studio n'entre dans un projet que coché. Onglet « Secrets » : les noms, jamais les
  valeurs. Injectés dans l'environnement de chaque session et des commandes que Jarvis lance.
- **La réserve sert les besoins de Jarvis**, pas ceux de l'app (Theo) : le jeton d'un outil (Figma,
  Supabase, Sentry…), le mot de passe du compte de test. **Les `.env` restent la référence de
  l'app** : rien n'est importé ni dupliqué ; l'import un temps construit a été retiré.
- **La carte « demander un secret »** (`secret_request`) : une session demande, Theo colle, la valeur
  va dans la réserve sans passer par la conversation ; la session n'apprend que « rangé ».
  `secrets.env` ne garde que ce secret, illisible par l'outil de lecture, effacé avec la session.
- **Contre les fuites** : garde-fou du studio (jamais afficher une valeur, jamais lire un `.env`, la
  commande charge elle-même les variables de l'app) ; refus imposés à chaque session (lecture des
  `.env`, `printenv`, `env`, `cat` d'un `.env` ; vérifié en mode sans permission) ; valeurs de la
  réserve et des `.env` masquées à l'écran (terminal, fil, mise en place, résumés, sorties) ;
  historiques relus toutes les 30 s, un secret vu en clair est marqué « à changer » jusqu'à sa
  nouvelle valeur.
- **Laissé** : `CLAUDE_CODE_MCP_ALLOWLIST_ENV` (casserait les serveurs MCP des projets qui héritent de
  l'environnement) ; les jetons en clair de `~/.claude.json` et des `.mcp.json` (à faire avec Theo) ;
  une fuite d'une valeur de `.env` est masquée mais pas signalée.
