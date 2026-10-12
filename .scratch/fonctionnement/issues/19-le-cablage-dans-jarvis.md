# Le câblage du parcours dans Jarvis

Type: grilling
Status: open
Blocked by: 18, 12, 23

## Question

Brancher le parcours décidé dans « Le board, outil partagé ; le parcours, une boucle qui lit le
ticket » (décision 017) : `cleanup` → `plan` → `implement` → `review` → démo, une session neuve par
étape. À arrêter avant de construire : la liste des outils MCP de chaque étape (rendre un verdict,
écrire le plan, cocher une case, proposer un ticket, commenter) et leurs champs ; la table verdict →
étape suivante → colonne, avec le compteur d'allers-retours ; ce que la carte et le ticket affichent (étape, les cases de chaque tâche sous « Code », dépliables,
progression des cases, « à accepter », la question) ; ce qui disparaît de l'app avec la notion de
workflow (fiche, copie figée, étape « Workflows » de la mise en place, onglets Plan/Journal lus
dans les fichiers de Superpowers) ; le modèle de chaque étape ; où passent les questions avant Theo
(l'answerer).

Fait à garder en tête (« Les champs de jarvis.yaml ») : Jarvis exécute lui-même les commandes de
chaque sous-projet : `install` à la création du worktree, `run` pour la démo (avec `needs` lancés
avant, `url` attendue pour le navigateur), `verify` avant « Accepté » et avant la PR. Où ces
lancements prennent place dans la boucle, et ce que fait un `verify` rouge, est à arrêter ici.

Tranché avec Theo (2026-10-12, en marge de « Le skill to-ticket ») : **la version programmée**,
comme le dit 017. Jarvis enchaîne les étapes, chacune dans sa session et son onglet de terminal ;
les skills ne savent pas ce qui vient après eux, ils rendent un verdict. Pesé contre un skill qui
mène toute la chaîne en sous-agents : l'écran saurait moins bien l'état, pas de vrai terminal par
étape, une IA peut sauter une étape, et un sous-agent qui en lance un autre ne marche qu'en tâche
de fond. **La chaîne vit dans un seul fichier** (la table verdict → étape suivante → colonne,
avec les allers-retours), que Jarvis lit : pas de doublon, un changement à un seul endroit. Hors de
Jarvis, on lance les skills un par un, à la manière de Matt. Ce ticket arrête la forme et la place
de ce fichier.

La reprise après une interruption (Theo, 2026-10-12, piste à arrêter ici) : l'état vit dans le
ticket et le worktree, pas dans la boucle. Au redémarrage, Jarvis relit les tickets En cours ; la
première étape sans verdict est celle qui a été coupée, relancée dans une session neuve qui reçoit
le ticket ; `implement` reprend à la première case non cochée du plan. Une tâche coupée au milieu
(des fichiers modifiés, pas commités) : mise de côté par un `git stash` nommé, puis refaite. Une
session neuve plutôt que la reprise de la conversation coupée : le même résultat à chaque fois.
