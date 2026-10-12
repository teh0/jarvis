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
