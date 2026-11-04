# Manifeste des workflows

**À l'essai.** Posé avec Theo le 2026-11-02, en cadrant la création de projet. Rien n'est encore
construit : ce texte dit la théorie, la mission sera le premier workflow écrit avec, la création de
projet le deuxième.

## Le problème

Deux workflows existent aujourd'hui, la mise en place (`foundation`) et la mission (`mission`). La
mission a une forme carrée : des étapes fixes, un agent par étape, des retours quand une étape
échoue. La mise en place n'a que des chapitres, chacun libre de son chemin : `foundation-product`
dit quoi obtenir, jamais par où passer, et chaque session improvise.

Et rien ne dit la forme d'un workflow de façon sûre. Le schéma des skills, dans Jarvis, la devine
dans le texte (`apps/atelier/src/shared/skillMap.ts`) : la mission nomme ses étapes par leurs
agents (`planner`, `reviewer`), le schéma ne les reconnaît pas, et `plan` finit rangé sous `debug`.

Theo veut une **convention** : une façon commune de structurer un workflow IA, pour en produire de
meilleurs, pareils entre eux, et les voir dessinés tels qu'ils sont.

## Trois phrases

1. **Tout est une étape. Une étape peut contenir des étapes.**
2. **Chaque étape est faite par quelqu'un** : un humain, Jarvis, ou un agent.
3. **Chaque étape utilise des skills.**

C'est le pattern Composite : une étape simple et une étape composée ont la même forme, on les
traite pareil partout. Ce qu'on appelait un workflow, c'est une étape composée. `brain` aussi :
une étape composée dont la première sous-étape est un choix (une création ? une mission ? un bug ?).

Si on ne peut plus expliquer le système avec ces trois phrases, c'est qu'il est devenu trop
compliqué.

## Trois choses distinctes, comme dans une équipe

| Question | Réponse | Où |
|---|---|---|
| Quoi, et dans quel ordre ? | les **étapes** | l'arbre, dans un `flow.yaml` |
| Qui le fait ? | un **agent**, Jarvis, ou un humain | `agents/`, nommé par `by` |
| Comment bien le faire ? | des **skills** | `skills/`, nommés par `uses` |

Seules les étapes forment l'arbre. Un agent est une fiche d'identité (un rôle, un modèle, des
outils) : il ne contient pas d'étapes et ne lance personne. Un skill est une méthode : il ne sait
pas qui le lit et ne lance personne. **C'est l'étape qui relie les deux** : elle dit qui la fait et
avec quoi.

Une étape composée peut aussi dire qui la fait : c'est son **responsable**, celui qui orchestre ses
sous-étapes. Le cerveau d'une mission est le responsable de l'étape « mission ». Ainsi l'agent qui
construit un ticket ne « lance » pas d'autres agents : il est responsable d'une étape composée dont
chaque tâche est confiée à un `builder`.

Un workflow ne lance jamais un autre workflow. Il lui remet un livrable : la création de projet
produit un projet prêt, et c'est ce projet qui alimente la première mission.

## Le format : sept clés, pas une de plus

Chaque workflow a son `flow.yaml`, à côté de son skill.

| Clé | Ce qu'elle dit |
|---|---|
| `title` | le nom de l'étape, tel qu'on le lit à l'écran |
| `steps` | les sous-étapes : l'étape est composée ; ou le nom d'un autre workflow, branché tel quel (`steps: mission`), sa forme restant dans son propre fichier |
| `by` | qui la fait : `human`, `jarvis`, ou le nom d'un fichier de `agents/` |
| `uses` | les skills qu'elle applique, des dossiers de `skills/` |
| `next` | l'étape d'après ; plusieurs, nommées, quand c'est un choix (`{ ok: demo, ko: build }`) |
| `each` | l'étape se répète : pour chaque ticket, pour chaque tâche |
| `when` | l'étape n'a lieu que si… : une phrase, que l'IA juge |

**C'est la clé qui dit si un nom est un agent ou un skill**, jamais le nom : `demo` est à la fois un
agent et un skill, `by: demo` et `uses: [demo]` ne se confondent pas. Un test gardien vérifie que
chaque `by` est `human`, `jarvis` ou un agent qui existe, et chaque `uses` un skill qui existe.

**Le plafond.** Pas de variables, pas d'expressions, pas de gestion d'erreur. Une clé de plus doit
passer deux tests : elle s'explique en une phrase à un collègue, et un vrai cas en a besoin. Tout
ce qui ressemble à du code reste en prose dans les skills, là où l'IA juge.

## Les briques

Une **brique** est un flow branché tel quel dans deux autres ou plus (`steps: foundation-product`). Ce
n'est pas une sorte de flow : même fichier, mêmes clés, même forme. C'est un usage, **calculé** en lisant
qui le branche, jamais déclaré — un `brick: true` écrit à la main pourrait mentir.

Le Brief (`skills/foundation-product/flow.yaml`) en est une : Créer et Importer le branchent tous deux, il
est écrit une fois. Il reste aussi un flow à part entière, qu'on pourrait lancer seul pour refaire le
brief d'un projet. Un flow branché une seule fois (Créer, dans Ajouter un projet) reste un workflow : il
deviendra brique le jour où un deuxième le branchera.

La page des skills les range à part, chacune avec les workflows qui la branchent.

## Décrit, pas exécuté

On a déjà eu un fichier de chaîne : `chain.yaml` ([019](decisions/019-les-skills-sont-les-etapes.md)),
que Jarvis exécutait en code. Chaque cas imprévu demandait une règle de plus, et on l'a abandonné
pour une session qui se pilote seule ([023](decisions/023-la-session-porte-le-ticket.md)). Matt
Pocock refuse les workflows en configuration pour la même raison : BMAD et Spec-Kit prennent le
contrôle du processus et rendent ses erreurs dures à corriger.

Le `flow.yaml` n'est pas un programme :

- **Aucun moteur ne l'exécute.** L'IA le lit comme un humain lit un organigramme, et juge à chaque
  étape : une condition est une phrase, pas un calcul.
- **C'est la seule source de la forme.** L'écran le dessine, l'IA le lit ; le skill du workflow ne
  répète pas la liste des étapes. Une règle, un endroit.
- **L'état n'y est pas.** Où en est un workflow se lit dans ses livrables : les fichiers, git, les
  tickets, la base.

## Façon BPMN, en discret

BPMN est la norme des entreprises pour dessiner leurs processus métier, faite pour être lue par des
non-développeurs. On ne prend ni son format (du XML) ni ses cent éléments, mais nos notions lui
correspondent une à une, ce qui garantit de ne pas avoir oublié un cas :

| BPMN | Chez nous |
|---|---|
| tâche | étape simple |
| sous-processus | étape composée (`steps`) |
| passerelle exclusive, le losange | `next` avec des choix |
| tâche multi-instance | `each` |
| couloir : qui fait quoi | `by` |

Il ne connaît ni les agents IA ni les skills : `uses` est à nous.

Chaque `flow.yaml` commence par ces lignes, et l'IA connaît d'un coup le sens de toutes les clés :

```yaml
# A BPMN-like process written in YAML.
# step = task · steps = subprocess · next with choices = exclusive gateway
# each = multi-instance · by = lane (human, jarvis, or an agent) · uses = the skills the task applies
```

L'écran reprend ses dessins, que beaucoup de gens savent lire : le losange pour un choix, le signe
de répétition sur une case, un couloir par acteur, pour voir d'un coup d'œil où l'humain intervient.
À l'écran on garde nos mots (étape, choix, répété) plutôt que les siens (passerelle exclusive,
multi-instance).

## L'exemple : la mission

D'après `skills/mission/SKILL.md` du 2026-11-02.

```yaml
# skills/mission/flow.yaml
mission:
  by: jarvis
  steps:
    cut:
      title: Découper en tickets
      by: jarvis
      next: go
    go:
      title: Go de l'humain ?
      by: human
      next: { go: ticket, à revoir: cut }
    ticket:
      title: Un ticket
      each: ticket
      by: jarvis
      steps:
        plan:
          by: planner
          uses: [plan]
          next: code
        code:
          by: implementer
          uses: [implement]
          steps:
            task:
              each: task
              by: builder
              uses: [tdd]
          next: review
        review:
          by: reviewer
          uses: [review]
          next: { ok: demo, à corriger: code }
        demo:
          by: demo
          uses: [demo, simulator]
          next: { ok: test, à corriger: code }
        test:
          title: Ton test
          when: the project's .jarvis/release.md asks for the person's test
          by: human
          next: { c'est bon: release, à corriger: code }
        release:
          by: release
          uses: [release]
          next: learn
        learn:
          when: the ticket taught something durable about the project
          by: foundation-updater
          uses: [foundation-update]
      next: recut
    recut:
      title: Revoir les tickets suivants
      by: jarvis
      next: ticket
```

```
mission  (jarvis)
├── Découper en tickets      jarvis
├── Go de l'humain ?         humain
├── Un ticket  ×N            jarvis
│   ├── plan                 planner             · plan
│   ├── code                 implementer         · implement
│   │   └── tâche  ×N        builder             · tdd
│   ├── review               reviewer            · review
│   ├── demo                 demo                · demo, simulator
│   ├── test  (si demandé)   humain
│   ├── release              release             · release
│   └── learn  (si appris)   foundation-updater  · foundation-update
└── Revoir les tickets       jarvis  ↺
```

Les noms des étapes d'un ticket sont ceux de la carte (`mission_ticket`, la page mission) : un test
gardien (`apps/atelier/src/main/flows.test.ts`) casse s'ils divergent.

Ce qui reste en prose dans `mission`, parce que c'est du comportement et pas de la forme : le
cerveau ne code jamais, trois échecs sur une même étape arrêtent le ticket, « on arrête là » met la
mission en pause, toute question à l'humain passe par le cerveau.

## Ce qui reste ouvert

- **Les étapes qui viennent du projet** (tranché le 2026-11-04, sans clé de plus) : le test de
  l'humain est une étape `test` avec un `when` (« si le `release.md` du projet le demande ») ; le
  merge et la prod restent l'étape `release`, dont le skill lit le `release.md`.
- **Les renforts.** Le cerveau appelle `investigator` ou `researcher` à tout moment, hors de toute
  étape : en prose pour l'instant, pas de clé.
- **Le skill `step`**, le mode d'emploi commun des agents de mission (comment rendre compte) : il
  pourrait entrer dans la convention et disparaître.
- **L'écran** qui dessine les workflows, du `brain` jusqu'à la plus petite étape, et allume l'étape
  en cours pendant un run : une maquette regardée avant de construire.
- **La création de projet**, le premier workflow écrit de zéro avec la convention, le brief en
  brique réutilisable par l'import.

## D'où ça vient

- **Matt Pocock** : des orchestrateurs qui enchaînent, des disciplines réutilisables, un
  orchestrateur qui n'en appelle jamais un autre ; les livrables comme liens entre les skills ; le
  refus des workflows exécutés depuis une configuration.
- **Le pattern Composite**, proposé par Theo.
- **BPMN**, pour les notions et les dessins.
- **Nos propres essais** : le `chain.yaml` exécuté (019, abandonné par 023), la mission
  ([027](decisions/027-la-mission.md)), qui a donné la forme carrée qu'on généralise ici.
