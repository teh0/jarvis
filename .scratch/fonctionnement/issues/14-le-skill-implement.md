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
