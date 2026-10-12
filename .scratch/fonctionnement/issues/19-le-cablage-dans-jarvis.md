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
