# Le plan devient la notice

Type: prototype
Status: open
Blocked by: 14

## Question

`plan` est la notice du lead dev, qu'`implement` exécute sans rien décider d'important (décidé dans
« Le skill implement, sur le ticket Basta »). Reprendre `skills/plan/SKILL.md` sur le modèle de
Superpowers `writing-plans`, déjà lu en entier : dans chaque tâche, les étapes en cases à cocher
(rouge, vert, vérifié, commité), chacune avec la commande et son résultat attendu ; le code des
tests, avec les valeurs exactes ; les points de contact entre tâches (ce qu'une tâche produit,
nom et signature, ce que la suivante en utilise) ; jamais tout le code. Faut-il aussi la partie
« Review Focus » de Superpowers (les cas que la demande sous-entend sans les nommer, chacun avec
son test), ou nos « cas voisins » dans « C'est fini quand » suffisent ? Réessayer seul sur
Basta n°1 à `f7643038`, puis `implement` sur ce plan, pour voir qu'il coche les cases du plan au
lieu d'écrire les siennes.
