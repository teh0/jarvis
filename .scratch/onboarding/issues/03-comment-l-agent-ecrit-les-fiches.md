# Comment l'agent écrit les fiches à l'étape 4

Type: grilling
Status: resolved
Blocked by: 01

## Question

À l'étape 4, l'agent de mise en place propose la fiche projet, les garde-fous et la livraison. Se
contente-t-il de LIRE le dépôt (README, scripts, CI, `.env.example`), ou ESSAIE-t-il ce qu'il écrit
(lancer l'app sur le simulateur, se connecter, lancer les tests) comme la démo le fait aujourd'hui ?
Ce que ça coûte en temps pendant le tunnel ; ce qu'il fait quand il ne sait pas (une question en
carte) ; comment Theo valide champ par champ ; ce qui se passe si Theo saute l'étape (la fiche
s'écrit alors au premier besoin, comme aujourd'hui ?).

## Answer

L'agent lit le dépôt et propose ; Theo valide champ par champ. Pas d'essai complet dans le tunnel
(un build et un simulateur en fond, trop lourd — Theo, 2026-10-11) : un **contrôle rapide** sans
build — la commande de lancement existe (script `dev`, Flutter installé), les fichiers cités sont
là, l'endroit du mot de passe de test existe sans le lire. L'**essai complet** (lancer, voir,
entrer, vérifier, capture) part sur « Essayer la fiche », sinon à la première démo comme
aujourd'hui ; un échec devient une proposition en carte. Complément écrit dans la décision 012.
