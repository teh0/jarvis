# 027 · La mission : un cerveau qui délègue, une carte, des tickets réécrits au fil de l'eau

**Adoptée.** 2026-10-22, écrite le 2026-10-25 après le premier vrai run. Remplace
[023](023-la-session-porte-le-ticket.md) (la session du ticket se pilote seule) et le skill
`jarvis:ticket` ; garde les yeux neufs de [021](021-une-session-par-ticket.md), le Jarvis unique de
[024](024-un-seul-jarvis.md) et la fondation de [025](025-une-piece-un-skill.md).

## Le problème
Un ticket se portait seul, mais une demande vraie en fait plusieurs, qui s'apprennent l'un l'autre :
tout découper d'avance dérivait dès le premier (Theo refaisait la boucle à la main depuis sa
discussion), et personne ne tenait le fil entre les tickets. Theo : « un cerveau central qui
délègue, au-dessus du ticket ».

## La décision
**La mission est l'unité de Jarvis**, au-dessus du ticket. Toute demande en est une, d'un seul
ticket ou de vingt. Une seule conversation pour la personne : **le cerveau** de la mission (le skill
`jarvis:mission`), qui affine avec elle, propose le découpage, obtient son go, puis fait tout.

- **Le cerveau décide, les sous-agents font.** Chaque étape d'un ticket (plan, code, relecture,
  démo, livraison, fondation) est un agent neuf (`agents/`), envoyé en arrière-plan avec un brief
  de pointeurs ; son retour tient en quinze lignes (`Status`, `Proof`, `Learned`) et réveille le
  cerveau. Le cerveau n'écrit ni code, ni test, ni relecture ; ce qu'il lit lui-même passe par
  l'`investigator`.
- **La carte dit où en est la mission, pas sa mémoire** : brief, décisions, appris, à suivre, en
  attente, tickets avec leur étape — en base, montrée à côté de la conversation (`mission_write`,
  `mission_ticket`, `mission_read`). Une session neuve doit pouvoir prendre la place du cerveau
  avec la carte et `git log` seuls.
- **Un ticket précis à la fois.** Seul le premier est écrit en entier ; les suivants « en gros »,
  réécrits après ce que le précédent a appris. La livraison tombe où `.jarvis/release.md` le dit.
- **Tout passe par le cerveau.** Aucun agent ne parle à la personne : une question remonte en
  `asks`, le cerveau la pose (ou tranche), et renvoie l'étape avec la réponse citée. La personne ne
  tranche que ce qu'elle seule peut trancher, et les portes à sens unique.
- **La mission travaille dans son dossier** : un worktree fait au go depuis la branche de base de
  la fondation (`base:` de `jarvis.yaml`), à jour depuis `origin`, avec `.jarvis/` et les `.env`
  liés ; sans fondation dedans, pas de go.

## Ce qu'on a mesuré
Première mission réelle, appwin, les 24 et 25 octobre : une infra à préparer pour un lancement,
18 tickets découpés, 5 livrés en prod en un jour et demi, 37 agents d'étape, des plans de 30 000
caractères, deux relectures « à corriger » sur de vrais trous. Et ce que l'audit du 25 a vu :

- le cerveau a fait lui-même 119 commandes et réécrit la fondation, lancé sept planificateurs
  d'un coup (Theo : « arrête de faire du parallèle ») ;
- quatre heures perdues : l'implementer avait envoyé un builder en arrière-plan et fini son tour ;
  l'avis de fin est allé au cerveau ;
- le dossier de mission parti d'un `main` local de vingt jours, sans `.jarvis/` ;
- « Appris » débordant d'échéances, de questions en attente et de défauts de Jarvis ;
- plus aucun retour d'agent enregistré après le soir du 24 (la notification fermait le run avant
  le hook) ;
- Theo demandant dix fois « il se passe quoi ? » devant un agent muet.

D'où, le 25 : les retours lus dans les transcripts, le premier plan obligatoire pour ce qu'un agent
d'étape envoie, le go sur la branche de base, les deux cases de la carte, la sentinelle
(`main/sentinel.ts`) qui dit au cerveau les faits qu'il ne voit pas de son tour, et « Once it
ships » dans le plan pour ce qui ne se vérifie qu'une fois déployé.

## Ce qu'on accepte
- Le cerveau est une seule session qui dure : son contexte grossit (572 000 tokens vus). La
  sentinelle le prévient à 70 % ; la passation à une session neuve, promise par la carte, reste à
  prouver sur une vraie mission.
- La sentinelle constate et dit ; elle ne corrige rien. Ce qu'un skill a mal dit se répare hors
  ligne, par `retro`, avec la personne.
- Un projet à plusieurs dépôts n'a qu'un dossier de mission, celui du dépôt principal ; les
  secondaires se font un worktree à part, sans place fixe encore.
