# Le parcours de mise en place d'un projet

Type: grilling
Status: open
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
