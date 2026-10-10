# Conception

Faire tourner le flow de [mattpocock/skills](https://github.com/mattpocock/skills) sans
intervention humaine.

Le flow de Matt est bon et testé. On ne le réécrit pas : on lui enlève ses portes humaines et
on gère sa fenêtre de contexte. Rien ici ne duplique un de ses skills — ce dépôt n'ajoute
qu'un routeur, un mandataire, et un découpage.

## Les cinq portes

| Porte | Où | Ce que l'humain fournissait |
|---|---|---|
| Les tours de questions | `/grilling` | une réponse par `❓ Q<n>`, chacune ayant déjà son `➡️ recommandé` |
| Le confirm final | fin de `/grilling` | « on a une compréhension partagée » |
| Les seams de test | `/to-spec` §2 | « ces seams correspondent à tes attentes ? » |
| Le découpage | `/to-tickets` §4 | granularité et arêtes bloquantes, **en boucle jusqu'à approbation** |
| L'aiguillage | `ask-matt` | prototype ou pas, multi-session ou pas |

Le `➡️` est le levier : `/grilling` impose au questionneur de joindre sa recommandation à
chaque question. Le mandataire ne part donc jamais de rien, il arbitre une proposition.

## Les pièces

**Le mandat** (`MANDAT.md`, à la racine du dépôt de code) porte l'autorité produit du studio :
goûts, défauts de stack, barre de qualité, ce qu'on ne fait jamais, et ce qui remonte à un
humain. C'est la pièce qui fait la différence entre un répondeur et un tampon : **un répondeur
qui accepte toujours le `➡️` est équivalent à sauter le cadrage.** Sa valeur vient entièrement
de ce qu'il sait et que le questionneur ignore. Écrit et entretenu par `/mandat`.

**Le répondeur** (`agents/repondeur.md`) est un sous-agent, et il est neuf à chaque tour de
questions. Neuf parce que sa seule qualité est de ne pas voir le raisonnement du questionneur :
dans la même fenêtre, il s'auto-approuverait. Lecture seule, il cherche ses faits lui-même
(`/grilling` : *finding facts is your job*) et n'escalade que sur une porte à sens unique.

**Le routeur** (`skills/routeur/`) répond à « quoi lancer maintenant ». C'est `ask-matt`
converti de prose-pour-humain en fonction de décision. Déterministe sur le cheminement — on ne
paie pas un appel de modèle pour savoir qu'une revue suit une implémentation — et de jugement
sur le seul choix qui en demande un : la nature de la demande.

**L'orchestrateur** (`skills/igw/`) ne tient que des pointeurs : un numéro de ticket, un chemin,
un nom de branche. Jamais un corps de spec, jamais un diff. C'est cette discipline, empruntée à
`implement-spec` (*« communicate primarily through context pointers »*), qui garde sa fenêtre
petite pendant des heures de travail.

## Le contexte

**Les frontières de contexte sont des frontières de sous-agents.** Chaque sous-agent démarre
d'une fenêtre vide et la sienne meurt avec lui : le contexte se vide par construction, sans
qu'aucun `/clear` soit à déclencher et sans qu'aucune session soit à relancer. Le découpage en
rôles *est* le découpage du contexte.

```
/igw  ── orchestrateur, ne tient que des pointeurs, reste petit
  │
  ├─▶ executant « cadrer »      fenêtre neuve ── interview → spec → tickets  ← ne pas couper
  │     └─▶ repondeur           fenêtre neuve, une par tour de questions
  │
  ├─▶ executant « construire »  fenêtre neuve ── ticket 01
  ├─▶ executant « construire »  fenêtre neuve ── ticket 02   …frontière du graphe…
  │
  └─▶ code-review, retro, pr
```

**Un sous-agent est une frontière de contexte, pas un personnage.** `cadreur` et `implementeur`
étaient deux fichiers dont le corps était identique à trois lignes près : ils ont fusionné en un
`executant` qui reçoit son instruction au lieu de la porter. Le nom du rôle est une étiquette
d'affichage, écrite dans le prompt.

Seul le `repondeur` garde un fichier, parce que sa valeur **est** une contrainte : lecture seule,
`disallowedTools: mcp__*`, et il ne voit jamais le raisonnement de celui qui l'interroge. Ça,
un prompt écrit à la volée ne le garantit pas.

Et le SDK Agent va plus loin : `AgentDefinition` accepte `tools`, `disallowedTools`, `mcpServers`,
`skills`, `model` et `maxTurns` **par agent, composés au lancement**. Une app qui pilote la chaîne
n'a donc aucun fichier de rôle à tenir — elle fabrique la définition dont elle a besoin pour ce
ticket-là. Les fichiers restent le repli pour les sessions lancées à la main.

Une frontière ne se coupe pas : `ask-matt` dit *« Keep steps 1–3 in one unbroken context window
(don't compact or clear until after `/to-tickets`) »*, et `/to-spec` dit *« Do NOT interview the
user; just synthesize what you already know »*. La spec est la **synthèse de l'interview** :
couper avant, et elle s'écrit à vide. C'est pourquoi le cadrage est **un seul** sous-agent et
non trois. C'est aussi la seule fenêtre qui risque de saturer la
[smart zone](https://www.aihero.dev/ai-coding-dictionary/smart-zone) (~150k), et sortir le
mandataire dans son propre sous-agent est précisément ce qui la garde dans les clous : la
délibération sur les réponses ne s'accumule jamais chez le questionneur.

## L'état

Le graphe de tâches vit sur **GitHub Issues**, avec les dépendances natives (`blocked by`) :
vérifié actif sur l'org. La frontière se calcule sans parser de Markdown.

```bash
gh api repos/<slug>/issues/<n>/dependencies/blocked_by
```

Un ticket dont tous les bloquants sont `closed` est prenable ; fermer un ticket libère ceux
qu'il bloquait. La frontière avance d'elle-même, il suffit de la relire à chaque tour.

Le reste de l'état est déjà produit par le flow de Matt : `GLOSSARY.md`, `docs/adr/`,
`docs/agents/`. On n'ajoute que `.igw/run.md` (hors git), la mémoire de l'orchestrateur, pour
qu'un `/clear` ne coûte qu'un `/igw` pour repartir.

## La trace de ce qui a été décidé sans toi

C'est la contrepartie de l'autonomie, et elle est non négociable. Deux endroits, et deux
seulement, parce qu'une trace qu'on ne lit pas n'existe pas :

- un commentaire `## Décisions du mandataire` sur l'issue de la spec, une ligne par décision
  avec la clause du mandat qui la porte ;
- la section « Non vérifié » de la PR.

Chaque escalade est un trou dans le mandat. La décision que l'humain prend alors redescend dans
`MANDAT.md` par `/mandat`, pour ne plus remonter : c'est la boucle qui rend la chaîne plus
autonome à chaque run.

## Ce qui a été vérifié, et comment

- **La moitié des skills de Matt sont réservés à l'humain** (`disable-model-invocation: true`),
  dont les trois du cadrage. L'outil Skill ne peut pas les charger : une chaîne qui les appelle
  escalade au premier tour, par construction. C'est le premier run réel qui l'a trouvé.
  `grill-with-docs` et `implement` sont de pures enveloppes et tombent gratuitement ;
  `to-spec`, `to-tickets` et `retro` ont du contenu propre et se lisent sur le disque. Le détail
  est dans [`atteindre-les-skills-de-matt.md`](atteindre-les-skills-de-matt.md), et c'est la
  première chose que lisent le cadreur et l'implémenteur.
- **Un sous-agent démarre d'une fenêtre vide** : vérifié. Interrogé sur le contenu de la session
  qui l'a lancé, il répond « je ne sais pas » — il ignorait jusqu'à l'existence d'une
  conversation. Le seul type qui hérite du contexte parent est `fork`, et la chaîne ne l'utilise
  pas. C'est ce qui remplace le `/clear`, sans code.
- **Ce qui traverse la frontière est étroit, dans les deux sens** : en descendant, le prompt que
  l'orchestrateur écrit et la définition du rôle ; en remontant, le rapport final seul, jamais
  les appels d'outils ni les tours intermédiaires. Un implémenteur peut lire quarante fichiers
  sans que l'orchestrateur grossisse de plus de deux lignes. D'où la règle des pointeurs
  (`implement-spec` : *« communicate primarily through context pointers »*) : un pointeur que le
  sous-agent résout lui-même ne coûte rien, un résumé recopié coûte la fenêtre du parent et perd
  de l'information.
- **Un sous-agent peut en lancer un autre** : vérifié sur un niveau d'imbrication, sans erreur.
  C'est l'hypothèse qui porte toute l'architecture — sans elle, le `cadreur` devrait répondre à
  ses propres questions, et le cadrage perdrait son seul garde-fou.
- Le plugin expose bien 3 skills et 3 agents (`claude plugin details`). Une clé `agents`
  explicite dans `plugin.json` **casse** la découverte automatique du dossier `agents/` : il
  faut la laisser absente.
- Une session `claude -p` en `--input-format stream-json` garde son `session_id` entre les tours
  et son contexte avec : le tour 2 se souvient du tour 1. Le message `result` marque la fin d'un
  tour. C'est ce qui rendrait un pilote externe possible (voir plus bas).
- Les dépendances natives GitHub (`dependencies/blocked_by`) et les sub-issues répondent `[]` et
  non `404` sur l'org : elles sont actives.
- Le prompt système coûte ~0,40 $ par session fraîche avec la surface MCP et skills installée
  ici. Sur une chaîne à vingt sessions, ça compte : les sous-agents de la chaîne ne chargent que
  les outils que leur rôle nomme.

## La variante écartée : un pilote externe

Une première version pilotait la chaîne depuis un processus Python qui lançait des sessions
`claude -p` et leur répondait sur stdin. Mécaniquement, ça marche — c'est le point vérifié
ci-dessus, et c'est le motif de [Ralph](https://github.com/snarktank/ralph).

Elle est écartée pour deux raisons. La première : un programme qui lance des sessions en
contournant les permissions est un foot-gun réel, et le harnais le refuse à juste titre. La
seconde est la bonne raison : **les sous-agents donnent la même garantie de contexte sans rien
contourner.** Une frontière de sous-agent vide la fenêtre aussi sûrement qu'un process qui meurt,
en restant dans le flux de permissions de l'utilisateur.

Ce qu'on perd : la boucle ne survit pas à la fermeture de la session, et les implémentations
sont séquentielles plutôt que parallèles. Pour le parallélisme, `implement-spec` montre la
voie (un worktree par implémenteur, une branche d'intégration) ; c'est la suite naturelle,
pas un préalable.
