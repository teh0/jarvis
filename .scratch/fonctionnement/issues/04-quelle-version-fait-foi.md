# Quelle version de la fondation fait foi

Type: grilling
Status: resolved
Assignee: Theo
Blocked by: 03

## Question

Chaque ticket travaille dans son dossier de travail, sur sa branche : sa fondation peut différer de
celle de `main` (un ticket en cours vient de changer la commande de test). Quand Jarvis lit
`jarvis.yaml` (pour lancer une démo, choisir le workflow, brancher un MCP) et quand il donne la
fondation à une session, il lit laquelle ? Et pour ce qui n'a pas de ticket (la page du projet, la
livraison) ?

## Answer

2026-10-12 : la fondation du dossier de travail du ticket fait foi pour ses sessions et ses commandes (la branche part de la branche principale à jour) ; la page du projet lit celle du dépôt, ou celle de la branche jarvis/setup avant la fusion de sa PR. Une modification de fondation faite par un ticket vaut pour les suivants une fois sa PR fusionnée.
