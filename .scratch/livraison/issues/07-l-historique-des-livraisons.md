# L'historique des livraisons

Type: prototype
Status: claimed
Assignee: Theo
Blocked by: 03

## Question

Où et comment se lit l'historique : la liste des livraisons d'un projet, ce qu'en dit chacune
(date, numéro s'il y en a un, features et bugs, ce que l'agent a fait), et comment on retrouve
« dans quelle livraison est parti ce ticket » ?

## En cours (2026-10-11) — vérifié sur sept dépôts réels

Maquette dans la page Tickets, troisième vue « Livraisons » (Liste, Tableau, Livraisons) :
une section par livraison, ses tickets (avec les parties qu'ils touchent), puis une ligne par
partie du monorepo — numéro facultatif, état, étapes repliables (ouvertes d'office sur un échec).

Décidé avec Theo en la regardant :
- **Chaque projet définit ce qu'est une livraison** dans son champ Livraison ; l'écran reste le
  même, seul ce que le champ autorise change (choisir ticket par ticket, ou tout part d'office).
  - Basta, pol : on choisit les tickets ; les parties touchées partent, l'app avec son numéro.
  - appwin-v2 : les PR se fusionnent dans `dev` (staging) ; une livraison pousse tout le staging
    en prod (PR `dev` → `main`, sans squash) ; tout ce qui est dans `dev` part d'office.
- **Un dépôt qui ne dit rien de sa mise en prod** (yt-service-python, lesignobles-website,
  artisans-et-vous : ni CI ni script) : la carte du champ Livraison pose les questions au lieu
  de proposer un champ tout fait.
- **Les parties montrées sont celles réellement déployées**, lues dans ce que la CI a fait, pas
  seulement les dossiers touchés : un ticket qui touche du code partagé (`services/libs/shared`,
  `packages/*`) fait repartir plusieurs services.
