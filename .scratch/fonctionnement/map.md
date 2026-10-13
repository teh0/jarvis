# Carte — le fonctionnement de Jarvis

Label : `wayfinder:map`

## Destination

**Le manifeste du fonctionnement de Jarvis, arrêté** : qui est Jarvis, comment une session est
assemblée (le socle commun), le workflow 100 % Jarvis étape par étape, ce qui passe par quel canal
(consigne, skill, lint, fondation), et la fondation d'un projet (ses briques, sa forme dans
`.jarvis/`, comment les tickets la font évoluer). La carte est finie quand plus rien n'est à
décider avant de construire.

## Notes

- Née du bilan de la v1 de l'init (2026-10-12) : on a construit l'écran et les prompts avant d'avoir
  arrêté les briques d'un projet ; la forme a changé trois fois. Ouverte d'abord comme « la
  fondation d'un projet », élargie le même jour au fonctionnement de Jarvis : la fondation en est un
  chapitre. Ici, le fonctionnement d'abord, l'écran ensuite.
- **Jarvis en une phrase** (Theo, 2026-10-12, dans `GLOSSARY.md`) : un workflow d'IA comme ceux de
  Matt Pocock ou de Superpowers, mais avec une interface, pour une expérience de dev plus soignée.
  L'étalon reste le support client en fond : un ticket entre, un résultat prouvé sort, sans Theo.
- Vocabulaire : `GLOSSARY.md`, **Fondation** (ajouté le 2026-10-12), **Fiche projet**, **Leçon**,
  **Serveur MCP**, **Sous-projet**. Décisions à relire : `docs/decisions/014-des-champs-fixes-seulement-pour-lapp.md`,
  `012-une-fiche-par-projet.md`. Carte précédente : `.scratch/onboarding/map.md`.
- **Avant d'écrire un skill, un vrai benchmark** (Theo, 2026-10-12) : lire en entier les skills
  équivalents (Superpowers dans `vendor/superpowers/skills/`, Matt Pocock, d'autres), prompts et
  fichiers annexes compris, puis un tableau « ce qu'il fait, ce qu'on reprend, ce qu'on laisse et
  pourquoi », mis dans la réponse du ticket. Le skill s'écrit après.
- Chaque ticket se résout avec `/grilling` et `/domain-modeling`, sauf indication de son `Type:`.
- Mot d'ordre de Theo : **un harness, pas une prison**. Une règle qui compte est vérifiée (lint,
  test, CI), pas seulement écrite ; ce que le code dit, la fondation ne le recopie pas.
- Préférences : parler simplement, une recommandation à chaque question.
- Photo de l'existant (2026-10-12) : « Jarvis sous le capot », https://claude.ai/artifact/A3W2hKSvyQVMYSW2FofQGH
  — le parcours d'un ticket, les six sessions et ce que chacune reçoit, où vit chaque information.
- **La carte de Jarvis** (2026-10-12), le schéma cible : les couches (écran, code, MCP, skills et
  agents, fondation), le parcours d'un ticket, l'inventaire de ce qui existe ou reste à faire :
  https://claude.ai/artifact/HijizXu6WZ1ZcTSErssX2F — à tenir à jour quand une décision la change.
- **Tranché par Theo le 2026-10-12** ([016](../../docs/decisions/016-un-workflow-100-jarvis.md)) : un
  workflow 100 % Jarvis, inspiré de Superpowers et de Matt Pocock, sans workflow tiers branché
  (trop différents pour coexister). Superpowers reste branché le temps de la réécriture, qui part de
  sa copie figée plutôt que d'une page blanche.
- **L'approche** (Theo, 2026-10-12) : **les skills et les agents d'abord, le logiciel ensuite**, comme
  Matt Pocock et Superpowers. Jarvis devient un catalogue de skills qui marchent seuls, et l'app ne
  fait que les enchaîner et les montrer. Dans l'ordre : le catalogue (une séance) ; puis **chaque skill
  écrit et essayé en prototype pendant la carte**, seul dans un terminal Claude sur un vrai ticket,
  jugé sur son transcript, un à la fois ; puis le câblage dans Jarvis (qui lance quoi, ce que l'écran
  montre, quand ça attend Theo). Cette carte porte donc l'écriture des skills, par exception au
  « planifier, ne pas faire ».
- **Décidé au cadrage de la fondation** (Theo, 2026-10-12), que les tickets ne rediscutent pas :
  - La fondation vit **dans le dépôt**, dans `.jarvis/`, et change par une PR comme le code. Sans
    aucun secret. (Revient sur « rien dans le dépôt du client » de la carte précédente.)
  - Les **tickets restent dans la base de Jarvis** : le travail, pas la description.
  - **Découpée** : un `jarvis.yaml` (YAML), la partie que Jarvis lit, et des fichiers de texte par
    grande partie, pour que chaque session ne charge que ce qui la concerne.
  - **Tout le contenu de la fondation est écrit en anglais** (noms de fichiers et textes). L'écran
    de Jarvis reste en français.
  - **Un seul fichier d'entrée** : `AGENTS.md`, court (le socle, puis « tout est dans `.jarvis/` ») ;
    `CLAUDE.md` n'est qu'un lien vers lui. Les leçons vont dans la partie de la fondation qu'elles
    corrigent, plus au bout de `CLAUDE.md`. Dans Jarvis, c'est Jarvis qui donne la fondation aux
    sessions ; `AGENTS.md` sert hors de Jarvis.
  - `.mcp.json` reste à la racine (c'est là que le moteur le lit) ; `jarvis.yaml` ne le cite pas (« Les champs de jarvis.yaml »).
- **Un skill ne sait pas combien il y a de sessions** (Theo, 2026-10-12) : on peut en enchaîner
  plusieurs dans une conversation ou un par session neuve, c'est le câblage qui choisit ; tout ce
  qu'un skill lit est écrit (ticket, fondation, plan), jamais « ce qu'on s'est dit plus haut ».
- **Les skills sont les étapes, Jarvis est le chef d'orchestre et l'écran** (Theo, 2026-10-12) :
  Jarvis enchaîne les étapes d'un ticket en code, d'après une chaîne écrite dans un seul fichier ;
  un skill ne sait jamais ce qui vient après lui, le code de Jarvis ne porte jamais de méthode de
  travail. Hors de Jarvis, les skills se lancent un par un.
- Esquisse, corrigée par « Les champs de jarvis.yaml » :
  ```
  .jarvis/
    jarvis.yaml       name, parts (path, role, see, url, needs, install/run/verify), figma
    product.md
    architecture.md   conventions, key choices and their why
    guardrails.md     read by every session
    sign-in.md
    release.md
  ```

## Decisions so far

<!-- une ligne par ticket résolu -->

- [Déduit ou écrit : ce que la fondation garde](issues/01-deduit-ou-ecrit.md) : l'IA déduit du dépôt à chaque session ce que le code dit ; `jarvis.yaml` n'écrit que ce que Jarvis exécute (pas de champ stack) ; les textes prescrivent, ne décrivent pas ; pour du code neuf, la fondation gagne, l'écart devient un ticket proposé (décision 018).
- [Ce que les moteurs lisent seuls](issues/06-ce-que-les-moteurs-lisent-seuls.md) : un `CLAUDE.md` en lien (pas `@AGENTS.md`) à côté de chaque `AGENTS.md`, racine et sous-projets ; `.mcp.json` à la racine ; `.jarvis/` lu seulement parce que `AGENTS.md` y renvoie.
- [Le catalogue des skills et agents de Jarvis](issues/08-le-catalogue-des-skills-et-agents.md) : douze petits skills en anglais rangés par moment (`triage`, `grilling`, `plan`, `implement`, `tdd`, `debug`, `review`, `demo`, `foundation-update`, `release`, `setup`, `retro`), un `answerer` avant Theo ; Jarvis fixe les moments, l'IA suit un chemin par défaut par type, réglable par projet ; on commence par `triage` (devenu `cleanup`).

- [Le skill cleanup, essayé sur de vraies demandes](issues/11-le-skill-cleanup.md) : `cleanup`, pas `triage` — une mise au propre rapide, le reste va à `plan` ; écrit et essayé seul sur Basta n°1 (10 s), jugé prêt ; il fixe la forme d'un skill : ~80 lignes en anglais, marche seul, le rôle dit où ranger le résultat.
- [Le skill plan, sur le ticket Basta](issues/13-le-skill-plan.md) : un seul parcours `cleanup` → `plan` → `implement` → `review`, bugs compris ; `debug` devient une méthode appelée, pas une étape ; sur un bug, `plan` prouve la cause par un test rouge avant le plan ; essayé sur Basta n°1 (2 min, 1 $), même cause que Superpowers, mieux prouvée, jugé prêt.
- [Le skill implement, sur le ticket Basta](issues/14-le-skill-implement.md) : `plan` est la notice du lead dev, `implement` l'exécute ; un chef qui ne code pas, un sous-agent Sonnet neuf par tâche, une relecture par tâche dès 2 tâches, 3 allers-retours (le 3e en Opus) puis `Choice:` ; les cases du plan cochées au fil de l'eau servent de journal, de reprise et d'écran ; essayé sur Basta n°1 (2 min, 0,84 $), même correctif, jugement à l'essai du parcours complet.
- [Le plan devient la notice](issues/16-le-plan-devient-la-notice.md) : chaque tâche du plan est une liste de cases (rouge, vert, vérifié, relu, commité) avec la commande et ce qu'elle doit afficher, le code des tests en entier, jamais le corps ; pas de « Review Focus », les cas voisins valent aussi pour une nouveauté ; essayé sur Basta n°1, `implement` a coché les cases du plan sans en écrire d'autres.
- [Le skill review, sur le commit d'implement](issues/15-le-skill-review.md) : une relecture en deux passes (le ticket, puis les règles du projet), rendues séparément ; il ne touche jamais au code ; Accepté, À corriger (la liste devient la tâche suivante d'`implement`) ou À trancher ; 2 allers-retours puis Theo ; essayé sur Basta n°1 (1 min, 0,62 $), accepté avec deux mineurs justes.
- [Le board, outil partagé ; le parcours, une boucle qui lit le ticket](issues/18-le-board-et-le-parcours.md) : l'état vit dans le ticket ; Jarvis fait tourner une boucle qui lit le verdict ; une session neuve par étape, la notion de workflow disparaît ; colonnes inchangées, la carte montre ce qu'on attend de Theo ; toute session propose des tickets ; discussion libre en terminal, sans écrire dans le dépôt (décision 017).
- [Les champs de jarvis.yaml](issues/02-les-champs-de-jarvis-yaml.md) : `name`, `parts` (chemin, rôle, `see`, `url`, `needs`, et `install`/`run`/`verify` que Jarvis exécute lui-même), `figma` ; ni version des outils, ni parcours par type, ni MCP, ni compte Figma ; cinq textes à plat (`product`, `architecture`, `guardrails` toujours lu, `sign-in`, `release`) ; à l'essai.
- [Le parcours de mise en place d'un projet](issues/21-le-parcours-de-mise-en-place.md) : un seul skill `setup`, qui écrit ou réécrit une pièce de la fondation avec Theo ; une session, tout proposé, le facultatif se passe (obligatoires `jarvis.yaml` et `AGENTS.md`) ; deux ouvertures (idée, dépôt), même suite ; « prête » seulement si `install`, `verify`, `run` ont tourné ; commit direct (créé) ou PR (importé) ; essai sur l'import de Basta.
- [Le skill setup, sur l'import de Basta](issues/22-le-skill-setup.md) : écrit avec sept modèles à côté ; essayé seul sur Basta (9 min, 2,35 $), six pièces, les sept commandes lancées, le lockfile réécrit devenu garde-fou, deux vrais bugs Basta trouvés ; corrigé pour ne jamais écrire hors du dépôt ; jugé prêt, la création reste à essayer.
- [Le skill to-ticket, d'une discussion au board](issues/23-le-skill-to-ticket.md) : « transforme ça en ticket (et lance-le) » suffit, sans commande ; le ticket porte surtout ce qui a été décidé ensemble ; jamais publié hors de Jarvis (l'essai a créé une issue sur le GitHub du client) ; jugé prêt. En marge : Jarvis enchaîne les étapes en code, d'après une chaîne écrite une fois ; il reprend un ticket coupé à l'étape sans verdict.
- [L'answerer : ce qu'il lit, quand il remonte](issues/12-l-answerer.md) : un agent en lecture seule, appelé par `plan`, `implement` et `review` avant toute question à Theo ; répond si c'est écrit (cité) ou réversible, remonte l'irréversible, le visible, les garde-fous, le doute ; ses réponses en `Choice: … (answerer)`.
- [Le câblage du parcours dans Jarvis](issues/19-le-cablage-dans-jarvis.md) : construit (décision 019) — `chain.yaml`, l'outil `verdict`, la boucle en code (relance, reprise, rattrapage), `install` et `verify` lancés par Jarvis, un onglet par étape.
- [L'essai du parcours complet](issues/17-l-essai-du-parcours-complet.md) : réussi sur un projet jouet, de la discussion libre à « À vérifier » ; l'essai sur Basta reste à Theo.
- [Comment un ticket fait évoluer la fondation](issues/03-un-ticket-fait-evoluer-la-fondation.md) : une étape `foundation` après la relecture, un commit `docs(jarvis)` dans la PR, ou rien.
- [Quelle version de la fondation fait foi](issues/04-quelle-version-fait-foi.md) : celle du dossier de travail du ticket ; la page du projet lit le dépôt ou la branche jarvis/setup.
- [Les règles vérifiées](issues/05-les-regles-verifiees.md) : première version, le `verify` lancé par Jarvis, puis la relecture des règles écrites.
- [Un dépôt qui a déjà ses fichiers](issues/07-un-depot-qui-a-deja-les-siens.md) : `setup` garde le contenu, `CLAUDE.md` devient `AGENTS.md` et son lien.
- [Ce qui passe par quel canal](issues/09-ce-qui-passe-par-quel-canal.md) : consigne courte, méthode en skill, projet en fondation, règle lancée par Jarvis.
- [Le socle commun des sessions](issues/10-le-socle-commun-des-sessions.md) : rôle court + `AGENTS.md` + `.jarvis/`, `guardrails.md` toujours.
- [Le glossaire d'un projet](issues/20-le-glossaire-d-un-projet.md) : une pièce obligatoire de la fondation, `.jarvis/glossary.md` — les domaines et leur langage omniprésent ; le développement repose sur le DDD (décision 020).
- [Les secrets d'un projet](issues/25-les-secrets-d-un-projet.md) : deux réserves chiffrées (projet, studio) pour ce dont Jarvis a besoin ; les `.env` restent la référence de l'app ; une carte pour demander un secret ; masquage et relecture des historiques contre les fuites.

## Not yet specified

- **Le parcours de création d'un projet neuf** (Theo, 2026-10-12) : deux parcours, une seule
  fondation. L'import est construit ; la création sera un parcours à part, de choix de technos et
  d'architecture (le catalogue des packs comme recommandations), qui écrit un manifeste
  d'architecture par partie puis lance le scaffold. À maquetter d'abord ; la création passe encore
  par l'ancien tunnel.
- **La discussion libre comme porte d'entrée** (Theo, 2026-10-12) : elle reste en lecture seule
  dans le dossier de la personne, et passe la main aux flux par des ponts. Deux existent :
  « transforme ça en ticket (et lance-le) » (`to-ticket`, `ticket_create`) et « fais la mise en
  place » (`setup_open`, qui ouvre l'écran de mise en place). À penser d'ensemble, pas au coup par
  coup : lancer une livraison, reprendre un ticket qui attend, répondre à une question, ouvrir un
  ticket existant ; ce que la discussion sait du board ; comment Theo voit qu'un pont a été pris.
- **Le glossaire affiché en cartes** (Theo, 2026-10-12) : son format est déjà fixe (domaines, puis
  `**Mot**:`, sens, `_Avoid_:`) ; Jarvis pourrait le lire comme des données (une carte par domaine,
  les mots, ceux à éviter, une recherche), avec une vérification du format.
- **Le ménage** : le code des workflows (fiche, copie figée, onglets Plan/Journal), la fiche du
  projet en base et les `methods/` restent pour les anciens tickets ; à retirer quand plus rien
  n'en dépend.
- **Les recettes d'architecture** : devenues un ticket (« Les recettes d'architecture, une par stack »).
- **La migration** de ce qui vit aujourd'hui dans la base de Jarvis (fiche, workflow, Figma) vers
  `.jarvis/`, et la construction elle-même : de l'exécution, après la carte.
- **Les tickets** : ils restent dans la base de Jarvis.
