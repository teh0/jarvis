# ignobles-ia-workflow

Le flow de [mattpocock/skills](https://github.com/mattpocock/skills), sans intervention
humaine. Une demande entre, une PR relue sort.

Ce plugin ne réécrit aucun skill de Matt. Il lui enlève ses cinq portes humaines et gère sa
fenêtre de contexte — c'est tout, et c'est ce qui manquait pour le laisser tourner seul.

```
/igw le filtre historique perd sa sélection après un pull-to-refresh
```

## Comment ça marche

```
/igw  ── orchestrateur, ne tient que des pointeurs, reste petit
  │
  ├─▶ executant « cadrer »      fenêtre neuve ── interview → spec → tickets  ← ne pas couper
  │     └─▶ repondeur           fenêtre neuve, une par tour de questions
  │
  ├─▶ executant « construire »  fenêtre neuve ── un ticket, test-first
  ├─▶ executant « construire »  fenêtre neuve ── le suivant  …frontière du graphe…
  │
  └─▶ code-review, retro, pr
```

Les skills de Matt posent des questions. Ici, c'est le **répondeur** qui y répond, avec
l'autorité de `MANDAT.md`. Il est neuf à chaque tour, parce que sa seule qualité est de ne pas
voir le raisonnement de celui qui l'interroge.

Les frontières de contexte sont des **frontières de sous-agents** : chaque délégation démarre
d'une fenêtre vide et la sienne meurt avec elle. Un sous-agent est une frontière, pas un
personnage : il reçoit son instruction, il ne la porte pas. Rien à `/clear`, rien à relancer. Une seule frontière
ne se coupe pas, celle du cadrage : la spec est la synthèse de l'interview, la couper en deux
l'écrirait à vide.

Le détail, et ce qui a été mesuré plutôt que supposé, est dans [`docs/conception.md`](docs/conception.md).

## L'app qui le pilote

Ce plugin marche seul, en ligne de commande. Il est aussi piloté par **l'atelier**, une app
desktop qui voit les projets, les tickets et les décisions au même endroit :
`~/Sites/les-ignobles/internal/ignobles-atelier`. Les décisions qui cadrent les deux sont dans
[`docs/decisions/`](docs/decisions/).

## Installation

Il faut `mattpocock-skills` installé, et `gh` authentifié.

```bash
/plugin marketplace add mattpocock/skills
/plugin install mattpocock-skills@mattpocock

/plugin marketplace add Les-Ignobles/ignobles-ia-workflow
/plugin install ignobles-ia-workflow@ignobles
```

Puis, une fois par dépôt :

```bash
/setup-matt-pocock-skills   # le tracker, les labels de triage, la place des docs
/mandat                     # l'autorité produit du studio sur ce dépôt
```

`/mandat` lit le dépôt d'abord et ne te demande que ce que le code ne dit pas. C'est le seul
moment où tu es interviewé.

## Au quotidien

| Commande | Ce qu'elle fait |
|---|---|
| `/igw <demande>` | mène la demande jusqu'à la PR |
| `/igw` | reprend le run en cours, après un `/clear` ou une interruption |
| `/mandat` | écrit ou fait évoluer le mandat |
| `/mandat <section>` | n'en reprend qu'une section |
| `/routeur` | dit ce qui vient, sans le lancer |

La chaîne s'arrête d'elle-même sur une **escalade** : une porte à sens unique que le mandat ne
couvre pas (migration, API publique, dépense, prix, nommage visible). Elle te dit la décision
attendue et l'état exact à reprendre.

## Relire ce qui a été fait sans toi

Deux endroits, et deux seulement :

- le commentaire **`## Décisions du mandataire`** sur l'issue de la spec : une ligne par
  décision, avec la clause du mandat qui la porte ;
- la section **« Non vérifié »** de la PR.

Chaque escalade est un trou dans le mandat. Quand tu tranches, redescends la décision avec
`/mandat` : elle ne remontera plus. C'est ce qui rend la chaîne plus autonome à chaque run.

## Contenu

| Chemin | Rôle |
|---|---|
| `skills/igw/` | l'orchestrateur : lit l'état, demande au routeur, délègue, note |
| `skills/routeur/` | quoi lancer maintenant. `ask-matt` en fonction de décision |
| `skills/mandat/` | écrit et entretient `MANDAT.md` |
| `agents/executant.md` | exécute l'étape qu'on lui donne, dans une fenêtre neuve |
| `agents/repondeur.md` | le mandataire : répond aux skills à la place de l'humain |
| `templates/MANDAT.md` | le gabarit du mandat |
| `docs/conception.md` | les cinq portes, le découpage du contexte, ce qui a été mesuré |
| `docs/atteindre-les-skills-de-matt.md` | quels skills de Matt un agent peut charger, et comment atteindre les autres |
| `docs/sdk-agent.md` | notes de recherche sur le SDK Agent : permissions, approbations, sessions |
| `docs/tokens-appwin.md` | les tokens du design system AppWin, extraits de Figma |
| `docs/decisions/` | les décisions de l'app, une par fichier, avec ce qui a été mesuré |

## Faire évoluer ce plugin

La source du marketplace est ce dépôt GitHub, donc une modification se propage en deux temps :

```bash
git push                                        # depuis ce dépôt
claude plugin update ignobles-ia-workflow       # sur chaque machine
```

Puis une nouvelle session : skills et agents sont lus au démarrage. Monte la `version` de
`.claude-plugin/plugin.json` à chaque changement — c'est elle qui nomme le dossier en cache, et
sans elle la copie installée peut rester figée sur l'ancienne.

Pendant la mise au point, `claude --plugin-dir <chemin de ce dépôt>` lit le plugin en direct
depuis le disque, sans copie ni réinstallation.

## Conventions

- Le graphe de tâches vit sur GitHub Issues, avec les dépendances natives (`blocked by`). La
  frontière se lit par `gh api`, jamais en parsant du Markdown.
- Les skills et agents sont écrits selon
  [`writing-for-agents`](https://github.com/mattpocock/skills) : courts, des étapes avec un
  critère de fin, des pointeurs vers ce qui n'est lu que parfois, rien qui recopie ce que le
  dépôt dit déjà.
- Fusionner, pousser sur la branche par défaut, déployer, poser un tag, toucher à un secret ou
  à la production : hors de portée de la chaîne, toujours.
