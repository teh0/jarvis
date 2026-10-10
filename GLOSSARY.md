# Glossaire

Les mots de l'atelier. Un mot, un sens. Quand un mot du code ou d'une vieille doc dit autre chose,
c'est ce fichier qui a raison.

## Le ticket

**Ticket** — une demande, de sa création à sa PR. Un ticket donne une PR. Il est de type *feature*
ou *bug*. Il vit dans l'atelier ([013](docs/decisions/013-ce-qui-reste-dans-latelier.md)).
_À éviter_ : issue, tâche, sous-ticket.

**État de gestion** — ce que *toi* tu as à faire sur un ticket : **à faire**, **en cours**,
**t'attend**, **à vérifier**. Ce sont les colonnes du tableau, et elles ne changent jamais
([010](docs/decisions/010-deux-etats-par-ticket.md)).
_À éviter_ : statut, colonne de phase.

**Progression** — où en est le workflow sur un ticket (« 3/5 · tests »). Elle s'affiche dans la
carte. L'atelier la lit, il ne la définit pas.
_À éviter_ : phase.

**Étape** — un moment du workflow (plan, tests, relecture…). Chaque workflow a les siennes.
_À éviter_ : phase, qui désigne les étapes que l'atelier imposait avant [011](docs/decisions/011-les-workflows-se-branchent-par-une-fiche.md).

**Onglets** — les quatre vues fixes d'un ticket : Ticket, Plan, Journal, Démo.

**Journal** — ce que le workflow a fait et les décisions qu'il a prises sans toi. Chez
superpowers, `.superpowers/sdd/progress.md`.

## Les workflows

**Workflow** — une méthode de travail de l'IA, en skills : superpowers, Matt Pocock… Il décide de
ses étapes, de ses sessions et de ses documents.
_À éviter_ : flux, pipeline, chaîne.

**Fiche de workflow** — le petit fichier de réglages qui branche un workflow à l'atelier : quelles
skills lancer, quel fichier remplit quel onglet, comment lire la progression.
_À éviter_ : adaptateur, plugin (sauf pour parler de l'idée générale).

**Copie figée** — notre copie d'un workflow dans le dépôt. On la met à jour quand on le décide, et
on la modifie quand une consigne ne nous va pas.

**Moteur** — l'IA qui fait tourner les sessions : Claude aujourd'hui, Codex peut-être demain. Un
moteur se branchera par sa propre fiche.

**Session** — une conversation de l'IA, lancée par l'atelier dans le dossier de travail du ticket.

**Sous-agent** — une session neuve qu'une session délègue pour une tâche précise. Dans le fil, il
porte sa sorte et un numéro (`reviewer·1`), ou le premier mot de sa description.

**Fil** — ce qui se passe dans une session, une ligne par événement : skills, sous-agents lancés
et finis, commandes, fichiers écrits, commits, questions. Il est lu dans les transcriptions de
Claude Code, donc il marche avec n'importe quel workflow ; la fiche peut l'enrichir de **repères**
(« Ruling: » → une décision). On ne le lit plus à plat : il nourrit la vue lisible.
_À éviter_ : arbre des agents, l'idée qu'il remplace.

**Vue lisible** — une session en clair, l'autre mode de son onglet à côté du terminal brut : la
même session, deux lectures. Un **chapitre** par skill invoquée (titré par les `etapes` de la
fiche s'il y en a), une **carte** par sous-agent dans le chapitre qui l'a lancé, le **détail**
(commandes, lectures) replié. Questions, décisions, commits et documents de la fiche remontent
toujours. Elle est le mode par défaut des sessions de l'atelier ; un shell n'a que son terminal.
_À éviter_ : fil en direct, onglet « En direct » (l'ancienne liste plate).

## Les projets

**Projet** — un dépôt git d'un client ou du studio, importé dans l'atelier.

**Fiche projet** — ce que l'IA doit savoir pour lancer, voir, entrer dans, vérifier et ne pas
abîmer un projet. Écrite à l'import avec l'IA, et testée avant d'être acceptée
([012](docs/decisions/012-une-fiche-par-projet.md)).

**Dossier de travail** — le worktree d'un ticket : une copie du dépôt sur sa propre branche, où
l'IA travaille sans gêner les autres tickets.

## La fin d'un ticket

**Démo** — l'IA rejoue le parcours sur le simulateur, le navigateur ou le terminal, et te laisse
les preuves.

**Preuve** — ce qui montre qu'un ticket est réglé : un test qui échouait et qui passe, une capture
de la démo.

**Leçon** — ce qu'un ticket a appris de durable sur un projet. L'IA la propose pour le `CLAUDE.md`
du projet, et tu la valides. Rare par principe.
