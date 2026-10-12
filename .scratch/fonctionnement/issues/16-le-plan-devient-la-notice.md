# Le plan devient la notice

Type: prototype
Status: resolved
Assignee: Theo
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

## Answer

Theo, 2026-10-12.

### Le benchmark

Lus en entier : Superpowers `writing-plans` ; Matt `to-spec` et `to-tickets` (Matt n'a pas de plan
par tâche : sa spec et ses tickets restent au niveau du comportement).

| Ce qu'ils font | Repris | Laissé, et pourquoi |
|---|---|---|
| SP : chaque tâche en étapes à cocher, une action et un résultat vérifiable par étape | Oui : Rouge, Vert, Vérifié, Relu, Commité, les cases qu'`implement` coche | |
| SP : chaque commande avec la sortie qui veut dire « réussi » ou « échoué pour la bonne raison » | Oui | |
| SP : le code des tests en entier, avec les valeurs exactes de la demande | Oui, le seul code du plan | |
| SP : le code à écrire réduit à la signature, au fichier et aux valeurs ; un corps seulement pour un algorithme que le test ne fixe pas | Oui | |
| SP : un bloc « Interfaces » (ce qu'une tâche utilise, ce qu'elle fournit) | Oui, « Utilise » et « Fournit », seulement à partir de deux tâches | |
| SP : le message de commit dans le plan | Oui | |
| SP : « Review Focus », les cas que la demande sous-entend, chacun avec son test | L'idée, dans « C'est fini quand » | Une partie à part redirait presque la même chose ; nos « cas voisins » valent maintenant aussi pour une nouveauté (vide, zéro, un, le maximum, revenir en arrière, deux fois), cinq au plus, chacun avec son test |
| SP : relecture du plan par son auteur (couverture, étapes, noms concordants, longueur) | Oui, quatre points | |
| SP : en-tête (but, archi, technos), « Global Constraints », plan dans un fichier à part | Non | Le plan vit dans le ticket, sous le brief ; les contraintes sont dans « Hors périmètre » et les docs du projet |
| SP : demander à l'humain de relire le plan et de choisir l'exécution | Non | `plan` tourne en fond ; le parcours est fixé |
| SP : découpage des fichiers (un fichier, une responsabilité) | Non | Nos tickets touchent du code existant ; la découpe est celle du projet |
| Matt : ni chemins de fichiers ni code dans les tickets (ils vieillissent) | Non | Notre plan est exécuté juste après avoir été écrit ; il ne vieillit pas |
| Matt : les tests par l'interface publique, au point de test le plus haut | Déjà là (« au point le plus proche » du bug) | |

### Ce qui est décidé

- **Écrit** : `skills/plan/SKILL.md` (commit `0f17429`). Deux étapes de plus : « trouver les cas
  sous-entendus » et « relire le plan ». Chaque tâche est une liste de cases avec la commande et ce
  qu'elle doit afficher ; le code des tests en entier ; « Preuve » ne garde que la démo (les tests
  sont dans les tâches).
- **Pas de partie « Review Focus »** (choix de Theo) : nos cas voisins sont élargis aux nouveautés.

### L'essai

- **`plan`** seul sur Basta n°1 à `f7643038` : 2 min 38, 22 tours, 1,05 $ (avant : 2 min 13,
  1,02 $). Même cause, prouvée par 2 tests rouges. Une tâche, quatre cases, chacune avec sa commande
  et sa sortie attendue (« 5 échecs : … `Expected: <1> Actual: <2>` … », « `+7: All tests
  passed!` ») ; cinq tests écrits en entier ; aucun corps de fonction, une ligne d'approche
  (`clamp(1, quantity)`). Cas voisins : collations, repas, jamais plus de recettes que de portions,
  0 portion. Correctif plus sûr que la fois d'avant : le nombre mémorisé est borné aux portions et
  vidé au début de chaque création, au lieu d'être vidé à chaque changement de quantités.
- **`implement`** sur ce plan : 2 min 15, 10 tours, 0,76 $. **Il a coché les cases du plan, sans en
  écrire d'autres.** Les sorties vues sont celles que le plan annonçait, à la ligne près ; suite
  complète 30 verts ; `pubspec.lock` remis ; un commit (`8a59ffbc`, tête détachée) ; aucun
  `Choice:`, rien à trancher.
- **Un défaut, corrigé** (commit `9873f55`) : le codeur a fait toute sa tâche dans un seul script,
  cases cochées comprises, donc chaque case a été cochée sans que personne ne lise la sortie. Il doit
  maintenant lancer une étape par commande, lire, puis cocher dans un appel à part.
- Jugement d'ensemble à l'essai du parcours complet, comme pour les skills précédents.
