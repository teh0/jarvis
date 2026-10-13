# Le parcours de mise en place d'un projet

Type: grilling
Status: resolved
Assignee: Theo
Blocked by: 01, 02

## Question

Theo, 2026-10-12 : la mise en place d'un projet est une succession de skills qui produisent les
documents essentiels du projet et sa fondation (`.jarvis/`, `jarvis.yaml`). Comme le parcours d'un
ticket (décision 017) : une session neuve par skill, qui ne reçoit que ce que les précédentes ont
écrit, et Theo valide chaque document. Revient sur le catalogue (« un skill `setup`, deux départs »).

À trancher : la liste des skills et l'ordre, et le document que chacun produit (le produit, le
glossaire, l'architecture et ses choix, les garde-fous, la fiche pratique, `jarvis.yaml`…) ; les
deux départs, une idée (création, avec la structure proposée et les recettes d'architecture, puis
le scaffold) ou un dépôt existant (import, qui lit le code et ce qui existe déjà, comme un
`CONTEXT.md`) : mêmes skills ou pas ; ce que Theo valide à chaque étape et comment ; ce que Jarvis
fait sans IA (créer les dossiers, le scaffold) ; quel skill essayer en premier, et sur quel projet.
Remplace les deux fonds « Comment la création remplit la fondation » et « comment l'import la
remplit ».

Piste de Theo (2026-10-12, pendant « Déduit ou écrit ») : **un seul skill `setup`**, qui porte la
logique de toute mise en place, d'une idée ou d'un dépôt existant, quitte à appeler les autres.
Benchmark fait en séance :
- **Matt, `setup-matt-pocock-skills`** : un skill lancé une fois ; il explore le dépôt (git,
  `AGENTS.md`/`CLAUDE.md`, glossaire, ADR, `.scratch/`), résume, pose une question par section avec
  la recommandation en tête (saute celles que le dépôt a tranchées), montre les fichiers, écrit. Il
  ne règle que le branchement des skills (tracker, labels, où vit le glossaire) ; le glossaire et
  les ADR naissent plus tard, paresseusement, au premier terme ou au premier vrai choix. Il
  n'appelle aucun autre skill. À côté, `wizard` génère un script pas à pas pour ce que seul
  l'humain peut faire (identifiants, secrets) : candidat pour « comment j'y entre ».
- **Superpowers** : rien d'équivalent (`using-superpowers` amorce une session, `brainstorming` va
  d'une idée à un design).
- Recommandation laissée à trancher ici : un `setup` **porte d'entrée**, qui regarde ce que
  `.jarvis/` contient et fait la prochaine pièce manquante, un document par lancement, validé par
  Theo, mêmes règles pour la création et l'import ; pas un chef qui enchaîne tout dans une session
  (ce serait la session « workflow » retirée par la décision 017). Reprendre de Matt : le minimum
  au départ (`AGENTS.md`, `jarvis.yaml`, les commandes), le reste grandit avec les tickets.

Fait à garder en tête (« Déduit ou écrit », décision 018) : la mise en place remplace le catalogue
de stacks codé ; c'est l'IA qui y propose les sous-projets (chemin et rôle), les serveurs MCP et les
commandes, que Theo valide.

Fait à garder en tête (« Les champs de jarvis.yaml ») : le format est arrêté à l'essai (`name`,
`parts` avec `path`, `role`, `see`, `url`, `needs`, `install`/`run`/`verify`, `figma`) et les cinq
textes (`product`, `architecture`, `guardrails`, `sign-in`, `release`). Le premier `jarvis.yaml`
écrit par la mise en place, sur Basta, en est l'essai : ce qui manque ou gêne s'y verra.

## Answer

Theo, 2026-10-12, recommandations adoptées avec deux ajouts de sa part (tout proposer, passer le
facultatif ; une fondation qui évolue).

- **Un principe d'abord** (Theo) : un skill ne sait pas combien il y a de sessions. On peut en
  enchaîner plusieurs dans une conversation ou les lancer chacun dans une session neuve : c'est le
  câblage de Jarvis qui choisit. Condition : un skill ne s'appuie jamais sur « ce qu'on s'est dit
  plus haut », tout ce qu'il lui faut est écrit (ticket, fondation, plan). Jarvis est une interface
  et un harness autour du workflow (boucle, worktrees, commandes, file des démos, jetons).
- **Un seul skill `setup`**, qui **écrit ou réécrit une pièce de la fondation avec Theo**. Une
  mise en place, c'est `setup` sur un projet sans `.jarvis/` : il passe toutes les pièces. Relancé
  plus tard sur une pièce (`setup product` quand le produit pivote, un nouveau sous-projet…), il
  relit l'existant, demande ce qui change, réécrit ; le tout passe par une PR.
- **Lancé par Jarvis en une seule session**, Theo devant : une question par sujet, recommandation
  en tête, le document montré puis validé avant le suivant (le modèle de Matt). Interrompu, une
  relance reprend à la première pièce qui manque.
- **Tout est proposé, le facultatif se passe** : obligatoires `jarvis.yaml`, `AGENTS.md` (+ le lien
  `CLAUDE.md`) ; `guardrails.md` proposé en premier et recommandé ; facultatifs `product.md`,
  `architecture.md`, `sign-in.md`, `release.md`. Passée, une pièce s'écrit au premier besoin
  (`sign-in` à la première démo, `release` à la première livraison, `architecture` au premier
  choix structurant) ou à la prochaine relance de `setup`. Sur un import, `architecture.md`
  prescrit les conventions à tenir, il ne décrit pas l'existant (018).
- **Deux ouvertures, la même suite** : une idée → la structure proposée (sous-projets, stacks,
  recettes d'architecture) puis le scaffold ; un dépôt → la lecture de ce qui existe
  (`CONTEXT.md`, `CLAUDE.md`, `.mcp.json`, `MANDAT.md`). Si la création grossit (les recettes),
  elle sort dans son propre skill, appelé par `setup`.
- **Sans IA, par Jarvis** : les dossiers, le scaffold (`creationPlan.ts`), le lien `CLAUDE.md`. Et
  **la preuve** : une mise en place n'est « prête » que si Jarvis a lancé lui-même `install`,
  `verify` et `run` (l'`url` répond) ; une commande qui échoue, la session la corrige d'abord.
- **Où elle atterrit** : projet créé, commit direct sur `main` ; projet importé, une branche et une
  PR « Mise en place de Jarvis », un commit par pièce validée. Jarvis lit la fondation sur la
  branche sans attendre la fusion.
- **Le premier essai** : benchmark lu en entier (`setup-matt-pocock-skills`, `methods/creation.md`,
  Superpowers `brainstorming` pour l'ouverture par une idée), puis `setup` écrit et essayé seul en
  terminal sur l'**import de Basta** ; la création ensuite, sur une petite idée. Ticket suivant :
  « Le skill setup, sur l'import de Basta ».

**Revu par Theo le 2026-10-12, après l'essai de l'écran sur Basta** : vouloir un seul parcours pour
l'import et la création le perdait. **Deux parcours, une seule fondation.** Les documents produits
sont les mêmes (`jarvis.yaml`, les textes de `.jarvis/`, `AGENTS.md`), au même format : Jarvis et les
sessions ne voient pas la différence. Seuls l'écran et les étapes changent :
- **l'import** fait découvrir et confirmer : l'écran pièce par pièce, le skill `setup` (construit) ;
- **la création** fait choisir et construire : un parcours à part (un skill `create`, son écran) —
  l'idée, les parties, la stack de chaque partie, son architecture (le catalogue des packs comme
  recommandations), le manifeste d'architecture qui s'écrit, le scaffold ; les pièces de la fondation
  qui découlent des choix sont pré-remplies, la mise en place ne confirme que le reste.
Remplace « un skill `setup`, deux ouvertures ».
