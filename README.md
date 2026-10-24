# Jarvis

**Un client signale un problème. Tu en fais un ticket en dix secondes, une capture suffit. Une
session Claude Code le porte seule jusqu'à « à tester », et tu ne reviens que pour tester.**

Jarvis est une app de bureau pour un studio de dev — du Flutter côté mobile, du TypeScript côté
back-offices et back-ends. Il fait tourner Claude Code sur ton Mac, avec son propre jeu de skills, et
lui ajoute ce qui lui manque : un écran, tes gestes, et des garde-fous.

## Comment un ticket avance

1. **Tu crées le ticket**, d'un formulaire ou depuis une discussion avec Claude (« crée un ticket
   pour ce bug, avec la capture, et lance-le »). Une session le met au propre.
2. **Une seule session le porte** ([021](docs/decisions/021-une-session-par-ticket.md),
   [023](docs/decisions/023-la-session-porte-le-ticket.md)), avec le skill
   [`jarvis:ticket`](skills/ticket/SKILL.md) : plan, code test d'abord, relecture, mise à jour de la
   fondation, scénario de test. Elle décide elle-même de la suite.
3. **Des yeux neufs jugent son travail** : la relecture, la fondation, le scénario (écrit sans voir
   le code) et la démo sont faits par des sous-agents qui n'ont pas écrit le code.
4. **« À tester »** : la session écrit sa passation (ce qui a changé, les preuves, les choix faits
   sans toi, ce qui est irréversible) et s'arrête.
5. **Tu testes**, en cochant chaque étape du scénario sur ton téléphone ou ton navigateur, ou tu
   lances la démo IA, qui rejoue le scénario sur le simulateur et laisse une capture par étape. Ton
   résultat lui revient en message ; elle reprend où il faut.
6. **Tout est vert** : « Valider et ouvrir la PR ». Le corps de la PR vient de la passation.

Si quelque chose bloque, c'est à la session de le lever avec ses outils (te poser une question en
carte, te demander un compte de test…). Elle ne t'attend que pour un geste que toi seul peux faire.

## Ce que tu vois

Un vieux bureau façon Windows XP et Messenger ([le langage visuel](docs/design/langage.md)) :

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
| `skills/` | les skills de Jarvis : `brain` (la carte), `ticket` (le cycle d'un ticket) et ses étapes, `foundation` (la mise en place) et un skill par pièce de la fondation, `release`… L'organigramme est dans Réglages › Skills |
| `agents/` | `answerer`, qui répond aux questions des skills à la place de la personne quand il le peut |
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
