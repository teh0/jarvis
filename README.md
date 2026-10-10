# L'atelier

**Un client signale un problème. Tu en fais un ticket en dix secondes, une capture suffit. L'IA
s'occupe du reste en fond, et tu ne reviens que pour regarder la preuve que c'est réglé.**

L'atelier est une app de bureau, pensée pour le studio Les Ignobles : du Flutter côté mobile, du
TypeScript côté back-offices et back-ends. Il fait tourner des workflows IA existants, comme
superpowers ou celui de Matt Pocock, et leur ajoute ce qui leur manque : un écran.

## Ce qu'il apporte

**Pas d'usine multi-agents.** Les outils connus (OpenHands, Paperclip…) font tourner des agents
dans des machines séparées qui se passent le travail. C'est lourd et fragile. Ici, une session
principale tourne sur ton Mac et délègue des tâches précises à des sous-agents. L'intelligence est
dans les consignes, pas dans l'architecture.

**Un écran plutôt qu'un terminal.** Les questions de l'IA arrivent en cartes. Tous tes tickets se
voient d'un coup d'œil. Et à la fin, une démo plutôt qu'un diff à lire.

**La preuve, pas la promesse.** L'IA rejoue elle-même le parcours du client sur le simulateur, le
navigateur ou le terminal, et te laisse les captures.

## Comment c'est pensé

Les décisions détaillées sont dans [`docs/decisions/`](docs/decisions/), et les mots du projet
dans [`GLOSSARY.md`](GLOSSARY.md).

**Un ticket a deux états** ([010](docs/decisions/010-deux-etats-par-ticket.md)) :
- le tien, en 4 colonnes qui ne changent jamais : à faire, en cours, t'attend, à vérifier ;
- celui de l'IA, une barre de progression dans la carte.

Ses onglets sont fixes (Ticket, Plan, Journal, Démo). Chaque session se lit en deux modes : son
terminal brut, ou sa **vue lisible** — un chapitre par étape, une carte par sous-agent, le détail
replié, et ce qui compte (questions, décisions, commits, spec et plan) toujours visible. Elle est
lue dans les transcriptions de Claude Code, pas dans le workflow.

**Les workflows se branchent par une fiche** ([011](docs/decisions/011-les-workflows-se-branchent-par-une-fiche.md)).
L'atelier ne connaît aucun workflow en dur. Une fiche dit quelles skills lancer, quel fichier
remplit quel onglet, et comment lire la progression. Le premier workflow est une copie figée de
superpowers. Matt Pocock viendra en second. Claude d'abord, les autres IA plus tard.

**Chaque projet a sa fiche** ([012](docs/decisions/012-une-fiche-par-projet.md)) : comment le
lancer, où voir le résultat, comment y entrer, comment vérifier, ce qu'on ne touche jamais. L'IA la
remplit avec toi à l'import, puis l'essaie avant de l'accepter.

**Le dépôt du client ne reçoit que du code** ([013](docs/decisions/013-ce-qui-reste-dans-latelier.md)).
Le ticket, le plan et le journal restent dans l'atelier. La PR sert de trace pour les humains. Les
leçons durables, rares, vont dans le `CLAUDE.md` du projet, si tu les acceptes.

**Des champs fixes seulement pour ce que l'app utilise** ([014](docs/decisions/014-des-champs-fixes-seulement-pour-lapp.md)).
Tout le reste est du texte libre, que l'IA lit. Un cas inédit, c'est une phrase à écrire, pas un
champ à coder.

## Où on en est

La base ci-dessus a été posée le 2026-10-10. Le code en suit déjà une partie : le tableau a ses 4
colonnes de gestion et la progression dans la carte, et superpowers est branché par sa fiche. Un
ticket se met au propre seul à sa création, puis un bouton « Lancer superpowers » ouvre une seule
session qui va de l'entretien au code. Les phases que l'atelier imposait (plan, implémentation,
relecture, livraison) ont disparu.

Depuis la décision [015](docs/decisions/015-la-fin-dun-ticket.md), la démo suit le code toute seule :
quand le workflow a fini, le ticket entre dans la file des démos (une à la fois), une session neuve
rejoue le parcours sur le simulateur ou le navigateur, et laisse une capture par étape dans l'onglet
Démo. Le ticket ne passe « à vérifier » que si la démo est passée ; une étape ratée retourne au code
une fois, puis le ticket t'attend.

Une fois à vérifier, « Valider et ouvrir la PR » montre le titre et le corps de la PR, construits
depuis le ticket (signalement, cause, preuve, décisions prises sans toi, commits), pousse la branche
et ouvre la PR avec `gh`. La leçon que l'IA propose peut partir dans le `CLAUDE.md` du projet, si tu
coches. Le ticket sort alors du tableau, dans le groupe « Livrés » de la liste.

| Aujourd'hui dans le code | Ce que la base demande |
|---|---|
| Un clic lance le workflow ; la démo part seule quand il a fini | Le workflow s'enchaîne seul jusqu'à la démo |
| La démo rejoue le parcours et laisse ses preuves (étapes, captures) en base ; pas encore de vidéo | L'IA rejoue le parcours et laisse ses preuves |
| La fiche projet se remplit à la première démo d'un projet, avec toi, et s'essaie avant d'être gardée | Une fiche par projet, testée à l'import |
| La PR s'ouvre d'un clic, corps écrit depuis les données ; captures restées dans l'atelier | La PR est la sortie du ticket |

Ce qui marche déjà et qui reste : la création d'un ticket depuis une capture, sa mise au propre
(qui corrige aussi son type, bug ou feature), la vue lisible de chaque session et de ses sous-agents,
un dossier de travail et une branche par ticket, les questions de l'IA en cartes, le plan et le
journal du workflow en lecture, le coût d'une session, l'inventaire des connexions MCP.

### Les chantiers à venir, chacun avec son propre entretien
- **La vue d'un ticket** : l'UX actuelle n'est pas la bonne.
- **La mémoire d'un projet** : ce qu'il apprend d'un ticket à l'autre.
- **Le déploiement.**
- **Les autres IA** (Codex…), par une fiche de moteur.
- **L'historique des changements d'une app mobile**, plateforme par plateforme, avec un récap de chaque feature et de chaque bug (#23).
- **L'autonomie complète**, sans clic entre les étapes.

## Lancer

```bash
pnpm install
scripts/atelier        # relance l'atelier en dev, en tuant l'instance précédente
```

Il faut `claude` installé et connecté à l'abonnement, et `gh` authentifié.

## Le dépôt

| Chemin | Rôle |
|---|---|
| `apps/atelier/` | l'app : Electron, React, SQLite (`node:sqlite`) |
| `apps/atelier/src/mcp/server.mjs` | les outils que l'atelier donne aux sessions : lire et écrire le ticket, poser une question, montrer une page ou un simulateur… |
| `methodes/` | `normalisation.md`, la méthode de la mise au propre, posée dans son prompt système |
| `fiches/` | les fiches de workflow ([011](docs/decisions/011-les-workflows-se-branchent-par-une-fiche.md)) : `superpowers.yaml` |
| `vendor/superpowers/` | la copie figée de superpowers, chargée comme plugin par la session du workflow |
| `skills/` | `grilling` et `simulateur`, chargées dans les sessions |
| `.claude-plugin/plugin.json` | déclare ces skills ; l'atelier le passe en `--plugin-dir` à chaque session |
| `scripts/` | outils de développement |
| `docs/decisions/` | les décisions, une par fichier |
| `docs/archive/` | les documents de l'époque où le projet était un plugin en ligne de commande |

## L'histoire

Le projet a commencé comme un plugin Claude Code qui faisait tourner le flow de Matt Pocock sans
humain (`/igw`, un routeur, un mandataire). Il est devenu une app, parce que ce qui manquait aux
workflows IA n'était pas la profondeur de la méthode, mais l'écran. Les traces de cette époque
sont dans [`docs/archive/`](docs/archive/) et dans l'historique git.
