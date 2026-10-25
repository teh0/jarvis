# Jarvis

**Un client signale un problème. Tu en fais un ticket en dix secondes, une capture suffit. Une
session Claude Code le porte seule jusqu'à « à tester », et tu ne reviens que pour tester.**

Jarvis est une app de bureau pour un studio de dev — du Flutter côté mobile, du TypeScript côté
back-offices et back-ends. Il fait tourner Claude Code sur ton Mac, avec son propre jeu de skills, et
lui ajoute ce qui lui manque : un écran, tes gestes, et des garde-fous.

## Comment une mission avance

1. **Tu en parles avec Jarvis**, dans la discussion du projet : un bug, une fonctionnalité, un
   chantier. « On en fait une mission » : cette conversation devient le **cerveau** de la mission
   ([027](docs/decisions/027-la-mission.md), skill [`jarvis:mission`](skills/mission/SKILL.md)).
2. **Le cerveau découpe** en tickets, le premier écrit en entier, les suivants en gros, et te
   demande ton go. Sa carte (brief, décisions, appris, à suivre, en attente, tickets) s'affiche à
   côté de la conversation.
3. **Chaque étape d'un ticket est un agent neuf** : plan, code (un builder par tâche, test
   d'abord), relecture, démo, livraison, fondation. Le cerveau n'écrit rien lui-même ; chaque
   agent lui rend quinze lignes (fait, preuve, appris) et le réveille.
4. **Entre deux tickets, il recale les suivants** avec ce que le précédent a appris.
5. **Il ne te demande que ce que toi seul peux trancher**, et les portes à sens unique (la prod,
   les vraies données) : une carte de question, sans bloquer le reste. Ce qui part sans toi est
   écrit dans le `release.md` du projet.
6. **Une sentinelle** (du code, pas un modèle) lui dit ce qu'il ne voit pas de son tour : un agent
   muet, un agent fini alors que le sien tournait encore, son propre contexte qui déborde.

## Ce que tu vois

Un bureau à la structure de Windows 10 et à la finesse de Jarvis, gris-noir et verre fumé ([le langage visuel](docs/design/langage.md), décision
[029](docs/decisions/029-windows-10-sombre.md)) : la barre des tâches en bas, le bureau et ses icônes, des fenêtres
plates à angles droits, un centre de notifications qui dit ce qui t'attend ; la conversation aux codes des harness IA
(prose nue, lignes d'outils, boîte de saisie façon Vercel AI), un seul système de composants (shadcn, Carbon, Geist).

- **Un projet, une icône** sur le bureau ; ses missions sont des contacts, chacune avec son état en
  mots (disponible, au travail, t'attend, bloquée, terminée).
- **La fenêtre d'une mission** : la conversation avec Jarvis à gauche ; à droite ses tickets en
  colonnes — à faire, en cours, t'attend, livrés ([010](docs/decisions/010-deux-etats-par-ticket.md)) —,
  le journal des agents, les fichiers modifiés, les livraisons et la note de la mission.
- **Ce qui t'attend se voit d'où que tu sois** : les missions en cours, le bouton de la barre des
  tâches qui clignote, une bulle au-dessus de la zone de notification.

## Un projet, sa fondation

Ce qu'un projet sait de lui-même vit dans son dépôt, sous `.jarvis/`
([018](docs/decisions/018-lia-deduit-la-fondation-prescrit.md),
[025](docs/decisions/025-une-piece-un-skill.md), [026](docs/decisions/026-jarvis-apprend.md)). La mise en place
écrit avec toi une pièce par chapitre, chacune par son skill : le produit, les mots du métier, les
règles, la technique, la connexion, la livraison, puis le rangement et `AGENTS.md`. Ce que personne
ne sait reste « À compléter » : le premier ticket qui en a besoin le demande. Les commandes et les
stacks se lisent dans le dépôt ; `jarvis.yaml` ne garde que les autres dépôts et les maquettes. Les
[garde-fous du studio](skills/step/guardrails.md) tiennent toutes les sessions.

Le dépôt du client ne reçoit que du code et sa fondation ; le ticket et sa démo restent dans Jarvis
([013](docs/decisions/013-ce-qui-reste-dans-latelier.md)).

## Lancer

```bash
pnpm install
cd apps/atelier && pnpm dev
```

Le Jarvis de développement a ses propres données (`~/.jarvis-dev`) et tourne à côté de Jarvis.app
(`~/.jarvis`) sans le toucher. Il faut `claude` installé et connecté, et `gh` authentifié. Pour
fabriquer et mettre à jour Jarvis.app : [`apps/atelier/README.md`](apps/atelier/README.md).

## Le dépôt

| Chemin | Rôle |
|---|---|
| `apps/atelier/` | l'app : Electron, React, SQLite (`node:sqlite`) |
| `apps/atelier/src/mcp/server.mjs` | les outils que Jarvis donne aux sessions (le ticket, son état, les questions, les secrets, la démo…) |
| `skills/` | les skills de Jarvis : `brain` (la carte), `mission` (le cerveau), `step` (ce que partage chaque agent d'étape), `plan`, `implement`, `review`, `demo`, `release`, `foundation` et un skill par pièce de la fondation… L'organigramme est dans Réglages › Skills |
| `agents/` | un agent par étape (`planner`, `implementer`, `builder`, `reviewer`, `demo`, `release`, `foundation-updater`), plus `investigator` et `researcher` pour ce que le cerveau ne lit pas lui-même |
| `evals/` | les tests des skills : une vraie session avec puis sans le skill, jugée par une autre |
| `skills/step/guardrails.md`, `architecture.md` | les garde-fous et l'architecture du studio, pour tous les projets (les garde-fous à côté du skill `step`, que chaque agent d'une mission lit) |
| `.claude-plugin/` | déclare le plugin ; Jarvis le passe en `--plugin-dir` à chaque session |
| `docs/decisions/` | les décisions, une par fichier |
| `docs/design/` | le langage visuel |
| `GLOSSARY.md` | les mots du projet |
| `scripts/` | outils de développement (captures d'écran de l'app) |

## L'histoire

Jarvis a commencé comme un plugin Claude Code qui faisait tourner le flow de Matt Pocock sans
humain, puis a fait tourner des workflows tiers (superpowers) dans une app, puis a enchaîné ses
propres étapes par du code. Il laisse aujourd'hui la session se piloter seule. Les traces sont dans
[`docs/archive/`](docs/archive/), les décisions renversées et l'historique git.
