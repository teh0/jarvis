# Le skill implement, sur le ticket Basta

Type: prototype
Status: open
Assignee: Theo
Blocked by: 13

## Question

Écrire `skills/implement/SKILL.md` (en anglais, sur le modèle de `cleanup` et `plan`) et le lancer
seul sur le ticket Basta n°1, dans le dossier d'essai où `plan` a laissé son plan et son test rouge
(Basta au commit `f7643038`). Il reprend Superpowers `subagent-driven-development` (un sous-agent
neuf par tâche, une relecture par tâche, le journal `Ruling:`) et Matt `/implement` (test d'abord).
Ce qui se décide ici : un sous-agent par tâche, ou tout dans la session quand il n'y a qu'une tâche ?
Qui relit, et sur quoi ? Où s'écrit le journal des choix faits sans Theo, et sous quelle forme ? Quand
s'arrête-t-il (tests verts, vérification du plan, commit) ? Ce qu'il fait quand le plan se révèle faux
en route. Juger sur le transcript et le diff, comparé au commit `ebb6b556` de Superpowers.

## Answer

Theo, 2026-10-12 :

- **Écrit** : `skills/implement/SKILL.md` (commit `d7e870a`), en anglais, sur le modèle de `cleanup`
  et `plan`. Il suit le plan sans le refaire, tâche par tâche : test rouge vu, plus petit correctif,
  vérification, un commit par tâche au style du projet ; ni push ni PR. Ce qu'une commande change
  seule est remis en place.
- **Choix par défaut, non encore jugés** : tout dans une seule session, sans sous-agent par tâche ni
  relecteur (`review` vient juste après) ; les choix faits sans Theo notés au ticket, une ligne
  `Choice: quoi — pourquoi — ce que ça coûte si c'est faux` ; il s'arrête si la cause du plan ne
  tient pas ou s'il faut sortir du « hors périmètre », et un détail faux du plan (un nom, un chemin)
  devient un choix noté.
- **Essayé seul** sur Basta n°1, depuis le plan et le test rouge laissés par `plan` (Basta à
  `f7643038`) : 2 min 13, 20 tours, 0,66 $. Les trois tests du bug vus rouges pour la bonne raison,
  puis 4 verts ; suite complète 27 verts, 0 rouge (avant : 23 et le test du plan). Une ligne de
  correctif, la même que Superpowers (`ebb6b556`) sans son plafond, comme le plan le voulait ; un
  commit au style de Basta ; `pubspec.lock` remis en place ; rapport ajouté au ticket, qui dit que
  l'écran n'a pas été vu dans l'app. Le dossier d'essai garde le commit `79941786` (tête détachée).
- **Le jugement est reporté** à l'essai du parcours complet (décision de Theo) : on écrit les skills
  suivants, chacun essayé seul juste pour voir qu'il tourne, puis une séance lance tout d'un coup sur
  un vrai ticket, et on juge chaque skill sur ce qu'il a reçu du précédent.

## Rouvert

Theo, 2026-10-12, après la résolution : **reprendre la délégation de Superpowers**, un sous-agent neuf
par tâche, la session principale qui distribue, tranche et tient le journal. Le choix « tout dans une
session » ci-dessus est donc écarté. À refaire, en commençant par un vrai benchmark (voir les notes de
la carte) : `subagent-driven-development` lu en entier avec `implementer-prompt.md`,
`task-reviewer-prompt.md`, `re-review-prompt.md` et ses scripts, `executing-plans`, et Matt
`/implement` + `/tdd`. Reste à décider : la relecture par tâche (dans `implement`, ou laissée à
`review`), le modèle de chaque sous-agent, le nombre d'allers-retours, et ce que devient `review`.
Réessayer seul sur Basta n°1, depuis le plan de `plan` (dossier d'essai neuf à `f7643038`).

## Réponse après réouverture

Theo, 2026-10-12.

### Le benchmark

Lus en entier : Superpowers `subagent-driven-development` (le skill, `implementer-prompt.md`,
`task-reviewer-prompt.md`, `re-review-prompt.md`, les scripts `sdd-workspace`, `task-brief`,
`review-package`), `executing-plans` (et `task-start`, `task-done`), `writing-plans` ; Matt
`implement`, `implement-spec`, `tdd` (avec `tests.md`, `mocking.md`).

| Ce qu'ils font | Repris | Laissé, et pourquoi |
|---|---|---|
| SP : une session chef qui ne code jamais ; un sous-agent neuf par tâche | Oui | |
| SP : le chef ne corrige jamais lui-même (sa correction échapperait à la relecture) | Oui | |
| SP : relecteur neuf après chaque tâche (conforme à la tâche, puis qualité) | Dès 2 tâches | Avec une tâche, `review` relit le même diff juste après : deux relectures pour rien |
| SP : relecture de la correction seule, puis 5 allers-retours (3 au même codeur, 2 à un neuf plus fort), puis le chef tranche | 3 allers-retours (2 + 1 en Opus) | 5, c'est long et cher pour nos tickets |
| SP : modèle nommé à chaque sous-agent, le moins cher qui suffit ; pas le plus petit si le plan ne donne pas le code | Sonnet partout, Opus au 3e aller-retour | |
| SP : pointeurs, pas de copies (le diff dans un fichier, la tâche dans un fichier, le rapport dans un fichier) | Oui, pointeur vers le ticket et le diff | Les scripts `task-brief`, `review-package`, `sdd-workspace` : ils lisent le format du plan de SP ; le nôtre a le ticket, que le sous-agent lit |
| SP : statuts DONE / DONE_WITH_CONCERNS / BLOCKED / NEEDS_CONTEXT, rapport court, détail dans un fichier | Oui | |
| SP : le sous-agent ne lance pas de sous-agent, surtout pas un relecteur | Oui | |
| SP : un journal (fichier caché) pour reprendre après un oubli ; `Ruling:` en une ligne | Le journal devient **les cases du plan, cochées** ; `Choice:` gardé | Un fichier caché que personne ne voit ; chez nous la même liste sert de journal, de reprise et d'écran |
| SP : le relecteur ne relance pas les tests du codeur, ne sort pas du diff sans un risque nommé | Oui | |
| SP : vérifier les tâches entre elles avant de commencer (tableau) | Une lecture, les écarts tranchés | Le tableau complet : lourd pour 1 à 3 tâches |
| SP : grande relecture finale dans le skill, puis `finishing-a-development-branch` | Non | C'est `review`, l'étape suivante |
| SP `executing-plans` : tout dans la session, sans sous-agent | En secours, sans outil de sous-agent | |
| Matt `implement` : `/tdd`, contrôle de types et tests souvent, suite complète une fois, `/code-review`, commit | Oui, sauf la relecture (c'est `review`) | |
| Matt `implement-spec` : sous-agents en parallèle, chacun dans son dossier, fusion | Non | Nos tickets ont peu de tâches, souvent liées ; SP l'interdit aussi (conflits) |
| Matt `tdd` : une tranche à la fois, tests par l'interface publique, pas tautologiques | Oui, via les noms et valeurs exacts du plan | « Confirmer les points de test avec l'utilisateur » : c'est `plan` qui les fixe |

### Ce qui est décidé

- **`plan` est la notice du lead dev**, `implement` l'exécute. `plan` écrira, dans chaque tâche,
  ses étapes en cases à cocher avec le résultat attendu de chaque commande, les points de contact
  entre tâches et le code des tests ; jamais tout le code (comme `writing-plans` : « un plan plus
  long que le code qu'il décrit a écrit le code »). À faire dans un ticket à part.
- **`implement` coche vraiment les cases**, au fur et à mesure, sur une sortie vue. Si une tâche
  n'en a pas, il écrit les cinq par défaut (rouge, vert, vérifié, relu, commité). Une session qui
  reprend part de la première case vide. Jarvis montrera ces cases sous « Code », dépliables.
- **Un sous-agent neuf par tâche** (`implementer-prompt.md`), la session principale distribue,
  tranche et coche ; elle ne code pas.
- **Relecture par tâche dès 2 tâches** (`reviewer-prompt.md`) ; avec une seule, c'est `review`.
- **Sonnet** pour coder et relire, **Opus** au 3e aller-retour ; **3 allers-retours** au plus,
  puis le chef tranche chaque point en `Choice:`.
- **`review` reste l'étape suivante** : la grande relecture du ticket entier, pas dans `implement`.
- Écrit : `skills/implement/` (commit `8b91448`).
