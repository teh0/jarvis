# 011 · Les workflows se branchent par une fiche, et superpowers est le premier

**Adoptée.** 2026-10-10. Remplace [003](003-une-session-par-ticket.md),

**Renversée** le 2026-10-12 par [017](017-le-parcours-une-session-par-etape.md) : plus de workflow ni de fiche de workflow, un parcours d'une session par étape.
[004](004-pas-de-roles-figes.md), [007](007-lentretien-vient-de-grilling.md) et
[009](009-le-calibre-et-les-garde-fous.md).

## Le problème
Deux voies se disputaient le projet, et c'est ce qui le faisait tourner en rond :

- **écrire notre propre workflow**, inspiré de superpowers et de Matt Pocock. C'est simple, mais il
  faut entretenir toute la méthode seul. L'historique le montre : le calibre ajouté puis supprimé,
  les rôles réécrits trois fois. Le temps partait dans la méthode, pas dans ce qui nous distingue ;
- **accueillir n'importe quel workflow**. C'est séduisant, mais demande un adaptateur, et le besoin
  (le support client en fond) n'en réclame qu'un seul.

## La décision
**L'atelier ne connaît aucun workflow en dur.** Un workflow se branche par **une fiche** : un petit
fichier de réglages, un par workflow, que l'app lit.

```yaml
nom: superpowers
source: vendor/superpowers          # notre copie figée
demarrer:                           # les skills à enchaîner
  - brainstorming
  - writing-plans
  - subagent-driven-development
onglets:                            # quel fichier remplit quel onglet
  plan:    docs/superpowers/plans/*.md
  journal: .superpowers/sdd/*/progress.md
garder:                             # ce que l'atelier garde pour toujours, en plus des onglets
  - docs/superpowers/specs/*.md
progression:                        # facultatif ; « 3/5 » = numéros distincts du groupe 1
  total: '^#{2,4}\s+Task\s+(\d+)\s*:'   # dans le plan, hors blocs de code
  faite: '\bTask\s+(\d+):\s*complete\b' # dans le journal
reperes:                            # facultatif : ce que la vue lisible fait ressortir
  - { motif: '^Ruling:', libelle: décision }
etapes:                             # facultatif : le titre des chapitres de la vue lisible
  brainstorming: Entretien
consignes: |                        # texte libre, ajouté à la consigne de la session
  …
```

L'atelier **lit et affiche** les documents du workflow. Il ne les **traduit** jamais dans son propre
format, parce qu'un format traduit casse le jour où le workflow change le sien.

**Le premier workflow branché est superpowers**, dans une **copie figée** au dépôt (licence MIT). On
la met à jour quand on le décide, après avoir lu ce qui change, et on la modifie quand une consigne
ne nous va pas. Le choix tient à sa forme, vérifiée dans son code (v7.0.0) :

- un ticket donne un plan, avec des cases à cocher, et une PR. Pas de sous-tickets ;
- une seule session, qui délègue chaque tâche à un sous-agent neuf ;
- un journal des décisions (`Ruling: …`), qui permet à une nouvelle session de reprendre ;
- il ne s'arrête que dans quatre cas : action irréversible, sécurité, effet hors du dossier de
  travail, plan trop cassé pour continuer. Il est autonome par conception.

**Matt Pocock viendra en second**, pour prouver que la fiche tient. Son point d'entrée existe déjà :
le fichier `docs/agents/issue-tracker.md`, où l'atelier écrira « tes tickets, c'est moi ».

**Claude d'abord.** Codex et les autres IA viendront par une seconde fiche, de *moteur* : quelle
commande lancer et comment récupérer ses questions. D'ici là, on n'écrit pas « claude » en dur là où
une fiche suffirait.

## Ce qui reste à nous
Ce que ni superpowers ni Matt ne font, et sur quoi on capitalise :
l'entrée (une capture devient un ticket), la [fiche projet](012-une-fiche-par-projet.md), la démo
sur simulateur ou navigateur, la sortie (la PR), et l'écran.

## Ce qu'on accepte
Une dépendance à superpowers. Elle reste peu profonde : son nom n'apparaît que dans sa fiche, et la
copie figée empêche qu'il change sous nos pieds. Les `methodes/` et les rôles actuels
(`apps/atelier/src/main/roles.ts`) sont appelés à disparaître quand la fiche sera en place.

## Ce que la lecture de superpowers a corrigé (2026-10-10)
Lu dans son code (v7.0.0), avant de le brancher :

- **Il ne coche jamais les cases de son plan** sous Claude Code, et **il efface son journal** à la
  fin (`.superpowers/sdd/<plan>/progress.md`). La progression se lit donc dans le journal (les
  lignes `Task N: complete`), et l'atelier **garde** le journal au fil du travail. Tout ce que
  l'atelier garde vit en base, versionné, attrapé par un hook PostToolUse et un rattrapage : le
  workflow écrit ses fichiers comme d'habitude, sans rien savoir de la base, et chaque version
  reste, pour voir le plan évoluer.
- **Il pose ses questions en texte**, jamais par `AskUserQuestion`. La consigne de la session lui
  demande de passer par l'outil `demander` de l'atelier, en regroupant ses questions par tour avec
  une recommandation chacune. Ses skills cèdent explicitement le pas aux consignes de la session.
  `demander` **bloque** la session jusqu'à la réponse (une heure au plus). Depuis Claude Code
  2.1.212, un appel MCP de plus de deux minutes part en arrière-plan et la session continuait
  sans la réponse ; l'atelier lance donc chaque session avec `CLAUDE_CODE_MCP_AUTO_BACKGROUND_MS=0`
  et donne à son serveur un `timeout` de 65 minutes (vérifié sur 2.1.287, le 2026-10-10). Une
  question dont la session est close (`ended_at` posé, quelle qu'en soit la cause) disparaît.
- **Sa dernière étape propose une fusion locale.** On ne la lance pas : la session s'arrête après le
  code, et c'est l'atelier qui fera la démo et la PR.
- **Il committe sa spec dans `docs/superpowers/`.** On le lui interdit, et le dossier est exclu de
  git localement : le dépôt du client ne reçoit que du code ([013](013-ce-qui-reste-dans-latelier.md)).
- **Il respecte le dossier de travail** de l'atelier : lancé dans un worktree, il n'en crée pas.
