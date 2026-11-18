# Glossaire

Les mots de Jarvis. Un mot, un sens. Quand un mot du code ou d'une vieille doc dit autre chose,
c'est ce fichier qui a raison.

## L'outil

**Jarvis** — le nom de l'outil : l'app de bureau du studio, et tout ce qu'elle lance (sessions,
démos, livraisons). En une phrase (Theo, 2026-10-12) : un workflow d'IA comme ceux de Matt Pocock
ou de Superpowers, mais avec une interface, pour une expérience de dev plus soignée. C'est le nom à l'écran, dans la barre du haut et dans les consignes des agents.
Le code garde l'ancien nom (`apps/atelier`, `ATELIER_BASE`, le serveur MCP `atelier`). Ses
fichiers sur le Mac vivent sous `~/.jarvis` (`~/.jarvis-dev` pour celui lancé depuis le dépôt).
_À éviter_ : l'atelier (l'ancien nom, avant le 11 octobre 2026).

## Le ticket

**Ticket** — une demande, de sa création à sa PR. Un ticket donne une PR. Il est de type *feature*
ou *bug*. Il vit dans Jarvis ([013](docs/decisions/013-ce-qui-reste-dans-latelier.md)).
_À éviter_ : issue, tâche, sous-ticket.

**État de gestion** — ce que *toi* tu as à faire sur un ticket : **à faire**, **en cours**,
**t'attend**, **à vérifier**. Ce sont les colonnes du tableau, et elles ne changent jamais
([010](docs/decisions/010-deux-etats-par-ticket.md)).
_À éviter_ : statut, colonne de phase.

**Progression** — où en est le parcours sur un ticket (« Code 2/4 »). Elle s'affiche dans la
carte, avec ce qu'on attend de toi s'il y a lieu (« à accepter », une question).
_À éviter_ : phase.

**Étape** — un moment du parcours, et une session neuve : nettoyage, plan, code, relecture, démo
([017](docs/decisions/017-le-parcours-une-session-par-etape.md)).
_À éviter_ : phase, qui désigne les étapes que Jarvis imposait avant [011](docs/decisions/011-les-workflows-se-branchent-par-une-fiche.md).

**Vue** — ce que l'Explorateur d'une mission montre, une à la fois : Tickets, Journal des agents,
Fichiers modifiés, Livraisons, Note de mission. Et les **aperçus** qu'une session pose (outils
`preview` et `device`), qui s'ouvrent dans le navigateur ou le simulateur du bureau.
_À éviter_ : panneau, onglet scindé.

**Journal** — ce que le parcours a fait et les décisions qu'il a prises sans toi : les cases
cochées du plan et les lignes `Choice:`, dans le ticket.

## Le parcours

**Parcours** — le chemin habituel d'un ticket : plan → code → relecture → fondation et scénario
de test → à tester. Une seule session le porte, avec le skill `jarvis:ticket` : elle décide de la
suite, confie les regards neufs à des sous-agents, et dit où elle en est (`ticket_state`) ; Jarvis
affiche ce qu'elle déclare et n'enchaîne rien. « Lancer » démarre la session, ou la reprend
([021](docs/decisions/021-une-session-par-ticket.md), [`skills/ticket`](skills/ticket/SKILL.md)).
_À éviter_ : workflow (la notion a disparu avec 017), flux, pipeline.

**Verdict** — la conclusion d'une étape, écrite dans le ticket : « prêt pour l'IA », « il manque
une info », « Accepté », « À corriger », « À trancher »… La session du ticket la lit pour choisir
la suite.

**Discussion libre** — une conversation avec Jarvis sur un projet, hors de toute mission.
Elle lit le code et le board, propose des tickets, commente ; elle n'écrit pas dans le dépôt.
Quand tu lui dis « transforme ça en ticket » (« et lance-le »), elle écrit le ticket avec ce que
vous avez décidé, déjà accepté, et peut lancer son parcours.

**Ticket proposé** — un ticket qu'une session a proposé : il arrive en À faire, marqué « à
accepter », et n'existe vraiment qu'après ton clic.

**Moteur** — l'IA qui fait tourner les sessions : Claude aujourd'hui, Codex peut-être demain. Un
moteur se branchera par sa propre fiche.

**Session** — une conversation de l'IA, lancée par Jarvis dans le dossier de travail du ticket.

**Sous-agent** — une session neuve qu'une session délègue pour une tâche précise. Dans le fil, il
porte sa sorte et un numéro (`reviewer·1`), ou le premier mot de sa description.

**Answerer** — l'agent qui répond à ta place aux questions d'une étape, quand la réponse est déjà
écrite (le ticket, la fondation, les décisions du projet) ou qu'il s'agit d'un détail réversible.
Le reste te remonte en carte. Ses réponses sont les lignes `Choice: … (answerer)` du journal.
_À éviter_ : répondeur (l'ancien, retiré le 10 octobre), mandataire.

**Fil** — ce qui se passe dans une session, une ligne par événement : skills, sous-agents lancés
et finis, commandes, fichiers écrits, commits, questions. Il est lu dans les transcriptions de
Claude Code, donc il marche avec n'importe quel workflow ; la fiche peut l'enrichir de **repères**
(« Ruling: » → une décision). On ne le lit plus à plat : il nourrit la conversation et le journal des agents.
_À éviter_ : arbre des agents, l'idée qu'il remplace.

## Les projets

**Projet** — un dépôt git d'un client ou du studio, importé dans Jarvis.

**Sous-projet** — une partie d'un projet qui se lance seule, avec sa stack : l'app Flutter, le
back-office Next, les fonctions Supabase d'un monorepo. L'IA les propose à la mise en place, Theo
les valide, et ils sont écrits dans la **fondation** avec leur chemin et leur rôle.
_À éviter_ : scope, périmètre, package.

**Fondation** — tout ce qui décrit un projet pour Jarvis et pour l'IA, rangé dans le dépôt, dans
`.jarvis/` : une partie que Jarvis lit (`jarvis.yaml`) et des textes que l'IA lit (le produit, le
glossaire, l'architecture, les garde-fous, comment entrer, comment livrer). Elle ne garde que ce que le code ne dit pas : ce que
l'IA peut lire dans le dépôt, elle le déduit à chaque session. Ses textes disent ce qui doit être,
et pourquoi, jamais ce qui existe ; pour du code neuf, elle l'emporte sur le code. Elle change par
une PR, comme le code. Les tickets n'en font pas partie : ils vivent dans Jarvis.
_À éviter_ : manifeste (l'ancien nom d'une de ses parties), config.

**Glossaire du projet** — la pièce de la fondation qui nomme les **domaines** du projet (ce que
chacun couvre, où il vit dans le code) et leur **langage omniprésent** : les mots justes, le même dans
la bouche du client, les tickets, le code et les tests, et ceux à éviter
([020](docs/decisions/020-le-developpement-sur-le-ddd.md)). Toute session le lit avant de nommer.
_À éviter_ : vocabulaire, dictionnaire.

**Mise en place** — ce qui fait d'un dossier, ou d'une idée, un projet de Jarvis : l'IA écrit la
**fondation** avec toi, une pièce à la fois, en une conversation ; tu valides chacune, tu passes
celles qui peuvent attendre. Elle n'est prête que si les commandes du projet ont tourné. Relancée
sur une seule pièce, elle la réécrit quand le produit ou l'architecture change.
_À éviter_ : onboarding, setup, assistant.

**Serveur MCP** — un accès que l'agent reçoit à un service (Supabase, Figma, PostHog), déclaré dans
le `.mcp.json` du dépôt, seule source. Le jeton n'y est jamais écrit : le fichier dit `${VAR}`, la
valeur vit dans l'environnement. On dit « MCP » : l'onglet d'un projet, l'étape « Les serveurs MCP »
du tunnel, Réglages › Agents › MCP. **Comptes** est le groupe des réglages où Jarvis se
connecte lui-même (GitHub, Figma).
_À éviter_ : connexion, intégration.

**Fiche projet** — la partie pratique de la **fondation** : comment lancer, voir, entrer dans,
vérifier et ne pas abîmer un projet, et comment il part en prod. Lancer et vérifier sont des
**commandes** par sous-projet, que Jarvis exécute lui-même ; **Voir** est un choix fixe par
sous-projet (simulateur, navigateur, terminal, aucun) ; **Connexion**, **Garde-fous** et **Livraison**
restent du texte que l'IA suit. Aucun secret : elle dit où le trouver. Elle se relit dans
Réglages › Projets › Fiche.
_À éviter_ : config, profil du projet.

**Garde-fous** — la partie de la fiche projet qui dit ce qu'aucun agent ne fait, celui qui livre
compris : rien qui puisse causer des soucis en prod. Ce qu'un seul agent a le droit de faire y est
écrit avec son nom (« la version : seule la livraison la change »). Ils s'ajoutent aux **garde-fous du studio**, les mêmes pour tous les projets et toutes les
sessions (`skills/step/guardrails.md` dans le plugin) : la prod d'abord, ceux qui n'ont pas mis à jour
utilisent encore le produit, les données déjà là sont à quelqu'un, rien ne part sans une personne,
aucun secret écrit.
_À éviter_ : ne jamais toucher (l'ancien nom, qui faisait croire à une liste de fichiers), interdits.

**Fichiers Figma** — les maquettes d'un projet, un nom et un lien chacune (Réglages › Projets ›
Figma). Un ticket peut porter l'**écran Figma** de sa feature (le lien d'une frame) : l'onglet
Figma s'ouvre dessus, et l'agent le lit avec le ticket pour savoir quelle maquette suivre.

**Dossier de travail** — le worktree d'un ticket : une copie du dépôt sur sa propre branche, où
l'IA travaille sans gêner les autres tickets.

## La fin d'un ticket

**Démo** — l'IA rejoue le parcours utilisateur sur le simulateur, le navigateur ou le terminal, et te laisse
les preuves. Quand le ticket est à tester, tu suis son scénario à la main ou tu lances la **démo
IA** : un sous-agent neuf de la session du ticket, qui n'a pas vu le code s'écrire, le joue à
chaque **tentative** ; il ne touche jamais au code. Le résultat revient à la session, qui décide
de la suite ([015](docs/decisions/015-la-fin-dun-ticket.md)).
_À éviter_ : recette, QA, relecture (la relecture lit un diff, la démo regarde l'app).

**Plan de vérification** — les 3 à 6 étapes d'une démo, tirées du ticket : un geste du client et
ce qu'il doit voir (« choisir 4 repas et 1 petit-déjeuner → la liste affiche 1 petit-déjeuner, sans
ligne à 0 »). Chaque étape finit **vérifiée**, en **échec** ou **bloquée**, avec sa capture.
_À éviter_ : scénario de test, cas de test.

**File des démos** — n'existe plus : aucune démo ne se lance seule. Une seule démo IA tourne à la
fois, parce que deux se battraient pour le simulateur ou le port du serveur ; une autre est
refusée tant qu'elle tourne.
_À éviter_ : queue, pipeline.

**Preuve** — ce qui montre qu'un ticket est réglé : un test qui échouait et qui passe, une capture
de la démo.

**PR** — la sortie d'un ticket, et sa trace pour les humains
([013](docs/decisions/013-ce-qui-reste-dans-latelier.md)). « Valider et ouvrir la PR » la prépare
depuis les données du ticket, sans IA : le **signalement**, la cause et le correctif (le dernier
résumé du workflow, sinon la spec), la preuve (tests, étapes de démo vérifiées), les décisions prises
sans toi (les lignes `Ruling:` du journal) et les commits. Son titre suit la convention du dépôt
(gitmoji, conventional commits). Les captures restent dans Jarvis.
_À éviter_ : merge request, livraison (c'est le chemin vers la prod).

**À livrer** — les tickets dont la PR attend une livraison : ouverte (c'est la livraison qui la
fusionne), ou fusionnée à la main sans être partie. Ils attendent là qu'on les mette en prod,
plusieurs à la fois.
_À éviter_ : livrés (rien n'est encore en prod).

**Livraison** — le chemin qui mène des tickets à PR jusqu'à la prod, pour un projet : voir
ce qui attend, préparer ce qui sort, le faire partir, le suivre jusqu'à ce qu'il soit en ligne.
Elle commence où le ticket s'arrête, à la PR. **Une livraison**, c'est une fois : les tickets
partis ensemble en prod, à une date, avec un numéro de version quand le projet en a un.
_À éviter_ : parcours (c'est celui d'un ticket), release, lot, déploiement (une étape de
la livraison, pas la livraison). Version : seulement pour le numéro.

**Leçon** — ce qu'un ticket a appris de durable sur un projet. L'IA la propose en une ligne
`Leçon: …` à la fin de son résumé ; tu la retrouves dans le dialogue de la PR, case décochée.
Cochée, elle part au bout du `CLAUDE.md` du projet, dans un commit `docs:` avant le push. Rare par
principe.

## L'écran (refonte façon Discord, en cadrage depuis le 2026-10-27)

Jarvis prend la structure de Discord en une seule fenêtre. Il n'y a plus de bureau, de barre des
tâches ni de fenêtres flottantes : l'OS façon Windows est abandonné. La forme se rapproche de Discord,
avec une identité propre à Jarvis. La DA cubique d'avant (angles droits, carrés en guise de
contrôles ou d'états) s'en va : tout est arrondi, sauf le logo vivant en cellules.

**Accueil** — l'écran hors de tout projet. Au centre, une scène : je te salue, le jour en une
phrase, ce qui t'attend (avec le verbe qui y mène), les missions en cours, les quatorze jours et le
forfait, tes projets et « Ajouter un projet ». À
gauche, les discussions et missions de tous les projets, rangées par état : T'attend, En cours,
Récent ; chaque ligne dit sur sa seconde ligne ce qu'elle est et de quel projet (« Mission · larder »,
« Discussion · larder »), comme les messages privés de Discord.
_À éviter_ : bureau, messages privés.

**Colonne des projets** — tout à gauche, un carré par projet, comme les serveurs de Discord.
_À éviter_ : serveur.

**Salon** — une entrée dans la colonne d'un projet : l'aperçu en premier, puis une catégorie
Discussions (une discussion par salon) et une catégorie Missions (une mission par salon).
_À éviter_ : canal, onglet.

**Aperçu** — le premier salon d'un projet : sa tête (son carré, son nom, la phrase de son README, son
dépôt, ses liens, ses stacks ; le Finder, la prod, le simulateur en petites icônes), puis la zone de saisie
des discussions — y écrire ouvre une nouvelle discussion sur ces mots — et quatre façons d'entrer dessous
(`@design`, corriger un bug, faire le point, `@mission`) ; ce qui t'attend en cartes ; à reprendre (missions
en cours, dernières discussions) à côté du dépôt (branche, dernier commit sur une ligne, dernière livraison,
les 14 jours en une ligne). Tout est lu, rien n'est saisi.

**Menu du projet** — ce qui s'ouvre au clic sur le nom du projet : fondation, mémoire, Figma,
secrets, MCP. Ce n'est plus une suite de salons.

**Barre de l'utilisateur** — en bas à gauche : toi, la jauge d'IA et la musique.

**Panneau de droite** — le navigateur ou le simulateur s'ouvre à droite de la conversation, un à la
fois. Dans une mission, il s'ajoute à droite de la vue qu'elle a ouverte (tickets, journal…) au lieu
de la remplacer (2026-11-02). On les rouvre du pied de la colonne des projets. Le gestionnaire de
tâches et la corbeille disparaissent.

**Personnage** — un agent a un visage : un personnage maison, un par rôle, inspiré de l'univers
de J.A.R.V.I.S. sans reprendre de héros Marvel. Jarvis, le cerveau, garde son nom. L'identité
de Jarvis, ce sont les personnages, la couleur d'accent et Martian Mono pour les faits ; tout le
reste suit les proportions de Discord, relevées sur de vraies captures.

**Message** — ce qu'un auteur dit dans un salon, à gauche sous son visage, son nom dans sa couleur et
l'heure, comme sur Discord, les tiens aussi. Trois sortes d'auteurs : toi, Jarvis (son logo) et chaque
sous-agent en membre de l'équipe (son rôle en français, tiré de son type : Chercheur, Planificateur,
Constructeur, Implémenteur, Relecteur, Enquêteur, Démo, Fondation, Livraison). Les messages qui se
suivent du même auteur se groupent sous une seule tête ; une ligne datée sépare deux jours. Le travail
technique de Jarvis (lire, lancer, chercher) se plie en une phrase dans son message : « J'ai lu 6
fichiers et lancé 3 commandes ». Pas de réactions, de mentions, de commandes « / » ni d'épingles.
_À éviter_ : bulle.

**Fil** — ce qui s'ouvre dans le panneau de droite à côté d'un salon, un à la fois : le fil d'un
agent (sa tâche, qui l'a envoyé et quand, puis son travail en messages qui grandit en direct) ou un
ticket d'une mission. Dans le salon, un agent tient en une ligne vivante sous le message qui l'a
envoyé ; « Ouvrir le fil » mène au sien.
_À éviter_ : thread, journal (le journal des agents d'une mission est une autre vue).

**Repère « Nouveau »** — le filet rouge qui marque, en ouvrant un salon, où tu t'étais arrêté de
lire ; le salon s'ouvre dessus, et « Revenir au présent » ramène en bas.
_À éviter_ : non-lus.

**Citation** — un passage d'un message (sélectionné puis « Citer », ou tout le message avec
« Répondre ») posé au-dessus de la barre de saisie, et envoyé en tête de ton prochain message.

**Carte de résultat** — ce qu'un tour a produit, posé dans le message comme les cartes de Discord :
un commit, une PR, un ticket écrit, une page ouverte en aperçu, les fichiers changés. Une carte du fil
(la carte vivante des scènes, à plat) : son genre et son état dits en tête par un signe et un mot, jamais
par un filet à gauche. Seulement ce que les appels disent à coup sûr, jamais deviné dans le texte — puis,
pour une PR, ce que GitHub en dit maintenant (son état, ses vérifications, son poids).

**Agent dans le fil** — dans tout salon (mission ou discussion), un agent qui travaille, même en
fond, poste sous son nom et son avatar, et sa ligne bouge en direct, comme un membre qui parle sur
Discord. Il n'y a pas de colonne des membres à droite.

**Pastille** — un chiffre rouge sur le carré d'un projet ou d'un salon, comme dans Discord : ce qui
attend ta réponse. Le salon concerné passe en gras.

**Ajout d'un projet** — le « + » en bas de la colonne des projets ouvre l'installation actuelle en
fenêtre (à repenser façon Discord plus tard). La roue dentée de la barre de l'utilisateur ouvre les
réglages dans une grande fenêtre par-dessus l'écran, comme ceux de Discord (toi, une recherche, les
entrées par groupe à gauche ; la section à droite ; Échap ferme) ; ⌘K reste la recherche rapide.
