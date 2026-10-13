# Le skill plan, sur le ticket Basta

Type: prototype
Status: resolved
Assignee: Theo
Blocked by:

## Question

Écrire `skills/plan/SKILL.md` (en anglais, sur le modèle de `cleanup`) et le lancer seul sur le
ticket Basta n°1 (le petit-déjeuner en trop), dans un dossier de travail du dépôt Basta. Il reprend
ce que fait le `/triage` de Matt : lire le code pour situer, chercher si c'est déjà fait, écrire
les critères (`Done when`) et la preuve attendue (un test, les étapes de démo), et dire l'issue :
prêt pour l'IA, il manque une info (questions au client rédigées), pas pour l'IA (pourquoi). Puis
le plan en tâches, chacune avec sa preuve (Superpowers `writing-plans`, Matt `/to-tickets`). Pour un
bug, le chemin commence par `debug` : où finit `plan`, où commence `debug` ? Juger sur le transcript
et le plan produit, comparé à celui que Superpowers avait écrit pour ce ticket.

## Answer

Theo, 2026-10-12 :

- **Pas d'étape `debug` : `plan` sert pour tous les tickets, bugs compris.** Le parcours devient
  `cleanup` → `plan` → `implement` → `review`, pour un bug comme pour une nouveauté. `debug` reste
  un skill court, une méthode (« prouver la cause avant de corriger »), que `plan` appelle sur un bug
  et `implement` quand un test casse en route. Comme chez Matt (`diagnosing-bugs`) et Superpowers
  (`systematic-debugging`) : une méthode qu'on ressort quand ça casse, pas un moment du parcours.
- **Écrit** : `skills/plan/SKILL.md` (commit `1a28f51`), une centaine de lignes, en anglais. Il lit
  le ticket et le code, vérifie que ce n'est pas déjà fait ; sur un bug, écrit un test qui échoue à
  cause du bug et le laisse non commité (seul changement laissé : ce qu'une commande a modifié seule
  est remis en place) ; puis le brief (où ça se passe, fini quand, preuve, hors périmètre), un verdict
  sur quatre (prêt pour l'IA, il manque une info avec les questions rédigées, pas pour l'IA, déjà
  fait), et les tâches. Pas de correctif, pas de question en route.
- **Essayé** seul sur Basta n°1, au commit `f7643038` (le départ de Superpowers), en `claude -p
  --plugin-dir` : 2 min 13, 24 tours, 1,02 $. Même cause que Superpowers (le nombre de recettes par
  catégorie jamais remis à zéro dans un provider global), mais **prouvée avant le plan** par un test
  lancé et rouge ; cas voisins nommés (collations, repas) ; cinq « fini quand » vérifiables à l'œil ;
  une démo en quatre étapes, absente chez Superpowers ; une tâche, quatre tests. Le plafond de
  Superpowers (jamais plus de recettes que de portions) n'y est pas, et c'est voulu : il cacherait un
  autre chemin fautif au lieu de le montrer. Jugé prêt pour `implement`. Deux minutes pour un plan,
  c'est bien placé : c'est l'étape qui décide de tout.
- **Vu à l'essai** : le premier `flutter test` a réécrit `pubspec.lock` (Flutter du Mac plus récent
  que celui du projet). D'où la règle générale dans le skill ; la cause, la version des outils du
  projet, va à « Les champs de jarvis.yaml ».
- **Pour le câblage** : un skill rend un résultat par un outil de Jarvis (le verdict, le brief, le
  plan), et c'est Jarvis qui en déduit l'état du ticket ; le skill ne connaît pas les états de Jarvis
  et marche toujours seul, sans lui.

