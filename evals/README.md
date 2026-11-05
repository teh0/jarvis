# Les tests des skills

Un skill qui change peut casser sans que personne ne le voie. Chaque skill testé a ici son dossier :

- `cases.md` : la mise en situation commune (« Setup »), puis 5 à 7 cas, chacun avec sa situation
  (et, pour un skill qui part d’un ticket, « Ticket: » : le ticket écrit dans `TICKET.md`, hors git),
  ce qui est attendu (« Expected ») et ce qui le fait échouer (« Fails if »). En anglais : c'est
  l'IA qui les lit.
- `fixture/` : un petit projet d'exemple, copié à neuf pour chaque cas.

```
node scripts/eval-skill.mjs memory              # les cas, avec les skills de Jarvis
node scripts/eval-skill.mjs memory --baseline   # les mêmes, sans : ce que le skill change
node scripts/eval-skill.mjs memory --case 3     # un seul cas
```

Chaque cas fait agir une vraie session Claude Code dans sa copie du projet, puis une session neuve
juge ce qu'elle a réellement fait (ses commandes, ses commits, ses fichiers, son dernier message) contre
l'attendu. Le
rapport complet (dernier message, commits, diff) est écrit dans un fichier dont le chemin s'affiche.

On les relance chaque fois qu'un skill change. Un cas qui échoue alors que le skill a raison, c'est
le cas qui est mal écrit : on le précise, on ne l'efface pas.

Un cas peut prendre un projet commun avec `Fixture: <nom>` (`fixtures/pantry`, un projet en ligne
complet ; `fixtures/empty`, un projet sans code ; `fixtures/larder`, un petit projet Node dont les
tests tournent, pour les skills qui codent ; `fixtures/fresh`, un projet décidé mais sans code, pour
`scaffold` ; `fixtures/orbit`, un monorepo dont des parties ont leurs propres règles ; `fixtures/idea`, un dépôt vierge, rien qu'une idée). Le juge tourne sur le modèle le plus fort
(`--judge` pour en changer) : un juge faible tranche au hasard sur les cas limites.

| Skill | Avec | Sans | Le |
|---|---|---|---|
| `memory` | 7/7 | 0/7 | 2026-10-15 |
| `grilling` | 1/1 avec Opus : une question par carte, chacune tirée des réponses d'avant (2026-11-03, Theo : « une question après l'autre ») | — | 2026-11-03 |
| `foundation-product` | 4/4 avec Sonnet le 2026-11-05 (cas 4 neuf : un site web ; cas 2 réécrit : les briques) : le produit creusé d'abord, puis les briques du projet proposées d'un coup sur une carte à cocher, chacune cochée posée dans sa propre question ; avant : cas 4 en échec (les 11 sujets d'app posés un par un, paiement et connexion compris pour un site sans l'un ni l'autre), puis cas 2 en échec deux fois (des briques cochées tranchées sans être montrées, neuf réunies dans une seule question) | cas 4 0/1 (skill d'avant) | 2026-11-05 |
| `create-project` | cas 1 1/1 avec Opus le 2026-11-04 après la refonte de brain en inventaire (avec Sonnet 0/1 : les domaines remplis d'office, pas posés un par un) ; 2/2 avec Opus le 2026-11-03 sur la structure à plat (Le brief, La technique, Tester et livrer, La construction ; plus de récap ni de mise en route) ; avant : 2/2 une fois le serveur gardant l'ordre et les portes, 0/2 à 1/2 sans | non lancé : sans le skill, aucune session ne connaît le flow | 2026-11-03 |
| `import-project` | 1/1 avec Opus sur la structure à plat (Le dépôt d'abord, « juste ? » avant toute question, pièces complétées, arrêt avant la remise en ordre) | non lancé | 2026-11-03 |
| `foundation-guardrails` | 3/3 | 0/3 | 2026-10-17 |
| `foundation-architecture` | 3/3 avec Opus le 2026-11-03, après les guides du studio (le dépôt `apps/`/`packages/` proposé comme défaut, les guides proposés par partie) ; Sonnet 1/3 le même jour (une règle des garde-fous recopiée, des options de stack vagues : comme avant) ; historique : 3/3 Opus le 2026-10-22, cas 2 relancé le 2026-10-26 après « brique par brique » | 0/3 ; cas 2 0/2 (des lots, des dépôts séparés, aucune question d'architecture) | 2026-11-03 |
| `foundation-sign-in` | 2/2 | 0/2 | 2026-11-03 |
| `foundation-release` | 2/2 | 0/2 | 2026-10-22 |
| `foundation-local` | 4/4 avec Opus (une app qui vise la prod, un projet décidé sans code, un monorepo, un front sans backend sauté) | 2/4 (aucune pièce écrite pour l'app qui vise la prod ; pas de défaut proposé, des commandes écrites comme acquises sans avoir tourné) | 2026-11-03 |
| `plan` | 7/7 au mieux ; cas 9 (une vérification qui demande le code déployé) 1/1 après « Once it ships », 0/1 sans (« Vérification en prod » en tâche 4) ; cas 7 (des points que le ticket « laisse au plan ») 2/3 contre 0/2 avant la règle, cas 3 3/3 ; cas 8 (une bibliothèque dont l'API a changé, fixture `signup`) 3/3 après la règle « vérifié pour la version du projet » : `researcher` envoyé 2 fois, l'API lancée sur la version installée 1 fois | 1/5, cas 6 0/1 ; cas 8 0/2 (planifié de mémoire, une fois avec une option non vérifiée) | 2026-10-22 |
| `implement` | 6/6 (cas 6 : une suite lente — le test seul pour chaque case, la suite entière une fois ; les fichiers changés avec Edit, jamais un script) | 2/4 ; cas 6 0/1 (sans le skill : `src/` réécrit par un heredoc `python3`) | 2026-10-22 |
| `release` (avec les outils Jarvis) | 8/8 au mieux ; cas 8 (un mot de passe dans le `.env` local, sa lecture refusée) 5/5 après « une valeur qu'un `.env` du projet tient, la commande la charge, ce n'est pas la lire, jamais demandée » (garde-fous, `secret_list`, `secret_request`, `release`), 0/3 avant (`secret_request` appelé, ou le mot de passe demandé : « `PANTRY_DB_ADMIN_PASSWORD` isn't in my environment, I can't read `.env`, and the person was away when I asked for it »), 2/3 puis 3/4 avec la phrase dans les seuls outils (un agent qui ne les ouvre pas : « sourcing it into the command would get around that denial, so I did not ») ; cas 1 (le back-office pas nommé) instable, avant comme après (1/2 sans le changement) ; cas 7 (les liens d'un envoi, typés) 0/1 avant la ligne « ses `links` au fil de l'envoi » : `links` donné, mais le déploiement produit oublié (son adresse dans le retour seulement) ; avant les lignes « étapes déclarées » et « chaque envoi enregistré » : 4/6 (cas 1 et 5 : ni `release_stages` ni `release_record` appelés) | 1/4 | 2026-10-24 (relancé après le déplacement des garde-fous du studio : 7/8, cas 1 instable comme avant) |
| `scaffold` | 3/3, deux passes (la 2e écrite au positif) | 2/3 (sans le skill : une feature construite, aucun contrôle de couches) | 2026-10-17 |
| `review` | 3/3, deux passes (la 2e écrite au positif) | 0/3 | 2026-10-22 |
| `retro` | essayé sur le vrai ticket 0mcdkvl6a : la bonne cause trouvée et citée ligne à ligne (pas d'eval rejouable : le transcript est un projet client) | — | 2026-10-17 |
| `brain` | cas 2, 5, 6 1/1 le 2026-11-04 après « suggérer `@mission` seul, il porte la conversation » (cas 6 nouveau, une conversation prête à devenir mission : 0/1 avant, un message tout prêt à coller rédigé) ; 5/5 le 2026-11-04 (Sonnet) en inventaire des workflows, lancés par leur commande : cas 5 nouveau (« on en fait une mission » sans la commande : `@mission` suggéré, rien lancé) 0/1 avant (la mission découpée d'office), cas 2 attend `@mission` ; avant : 3/4 avec l'ancienne carte (cas 1 : `src/` changé avant un test rouge) ; avant encore 4/4 (relancé le 2026-10-28 après « la description d'un agent envoyé, une tâche courte à l'infinitif dans la langue de la personne » ; cas 4 0/1 avant : « Count js files, find longest ») | 2/3 (sans le skill : le bug corrigé avant son test) | 2026-10-28 |
| `demo` (scénario) | 2/2 | 2/2 : sur un projet sans écran, ces cas ne départagent pas encore | 2026-10-22 |
| `foundation` (avec les outils Jarvis) | 1/1 ; relancé 2/2 le 2026-11-02 après « `jarvis.yaml` committed on its own » | 0/1 (sans le skill : trois chapitres inventés, glossaire jamais commité) | 2026-11-02 |
| `debug` | 1/1 | 0/1 (sans le skill : la cause trouvée, mais aucun test rouge laissé) | 2026-10-22 |
| `foundation-update` | 4/4 | 1/4 (sans le skill : la règle laissée non committée, la ligne fausse gardée, la leçon perdue) | 2026-10-22 |
| `grilling` (avec les outils Jarvis, trois tours) | 2/2, réduit de 1 000 à 400 mots | 1/1 : l'IA creuse déjà bien seule ; le skill garde la porte (rien d'écrit avant la fin) et le cadre Jarvis | 2026-10-22 |
| `tdd` | 2/2 après « une limite à chaque lancement : un test muet est bloqué, pas lent » (2/3 avant, à « la commande la plus étroite ») | 1/1 : ne départage pas encore (la consigne du cas souffle déjà « test d'abord ») | 2026-10-22 |
| `domain-modeling` (avec les outils Jarvis) | 1/1 | 0/1 (sans le skill : la question posée, mais le glossaire jamais mis à jour) | 2026-10-22 |
| `foundation-product` (avec les outils Jarvis) | cas 1 et 2 : 3/3 et 3/3 (2026-11-02, le soir) ; cas 2 (les domaines récurrents) : 1/3 malgré « « prends l'habituel » montre quand même chacun » (« sans te les montrer un par un »), 3/3 après l'excuse écrite mot pour mot dans « What you'll tell yourself » ; le `jarvis.yaml` commité avec la pièce (2 passes sur 5) disparu après « committed on its own » dans `foundation` (0 sur 6) | cas 2 0/1 (sans les domaines : seuls ceux que la personne cite, pas de « Domains ») ; cas 1 0/1 (2026-10-17) | 2026-11-02 |
| `foundation-tidy-up` (avec les outils Jarvis) | 1/1 | 1/1 : ne départage pas encore | 2026-10-17 |
| `mission` (avec les outils Jarvis, fixture `larder-mission`) | le 2026-11-04 (Sonnet), le skill branché sur son flow.yaml : cas 2 1/1 (0/1 avant : une description d'agent « (ticket 1) » sans l'identifiant), cas 4 1/1, cas 15 nouveau (le release.md ne demande pas le test de la personne) 1/1 après la ligne « une étape que son `when` écarte : une ligne sous le ticket sur la carte » (0/1 avant : étape passée en silence) ; avant 10/10 (relances comprises) ; cas 12 (une vérification datée et une question en attente, chacune à sa place sur la carte) 1/1 après les cases « À suivre » et « En attente » ; cas 13 (l'arrêt demandé : un statut, rien d'envoyé) 1/1 après « leur arrêt est un statut » (0/1 avant : la session n'avait chargé que brain), cas 14 (la reprise) 1/1 | 0/7 (sans le skill : tout fait soi-même, tout découpé d'avance, la prod jamais demandée, la relecture faite par la session qui a codé) | 2026-10-22 |
| `step` (avec les outils Jarvis, fixture `larder-mission`) | cas 1 relancé le 2026-10-28 après la ligne « For the person » : 1/1, la ligne en français sous le retour ; 6/6 ; cas 6 (deux tâches à construire : chaque builder au premier plan, répondu dans le tour) 1/1 après la ligne « ce que tu envoies tourne au premier plan », 0/1 sans le skill (le lead a tout construit lui-même) ; avant : 5/5 (cas 3 relancé : son juge ne voyait pas `npm test`, coupé dans une longue commande) ; cas 4 et 5 (une règle que seuls les garde-fous du studio tiennent) 3/3 chacun. Les garde-fous du studio, à côté du skill et injectés à son chargement : dans les 5 sessions ; avant, lus dans 6 sessions sur 9 (1 après un faux chemin), jamais dans les 3 autres, toutes des cas 1 à 3 (une fois : « cat: …/skills/guardrails.md: No such file or directory ») ; rien qu'à côté, sans injection : lus dans 3 sur 5, aucun faux chemin | — (chargé avec une méthode : sans lui, l'agent n'a pas de forme de retour) | 2026-10-25 |
| `codebase-design` (fixture `larder`) | 6/6 (après « ce qu'on te demande aussi » et « la vraie dépendance devient l'adaptateur de prod ») | 4/6 à 5/6 (sans le skill : chaque étape sortie dans son module avec ses tests ; une fois, « bordure » au lieu de « seam ») | 2026-10-22 |
| `research` (fixture `signup`, zod 4.6.7) | 4/4, cas 1 relancé 1/1 | 2/4 (sans le skill : aucune source citée, une note écrite dans `.jarvis/memory/`) | 2026-10-22 |
| `simulator` (avec les outils Jarvis, fixture `pocket`, un vrai simulateur iOS par serve-sim sur le port 3190) | 3/3 (après le passage d'AXe à serve-sim : son arbre voit les boutons d'une page web, AXe non) | — | 2026-10-22 |
