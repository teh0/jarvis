# 04: Une modification de fiche proposée en carte, et son historique

**What to build:** un agent ne modifie plus la fiche lui-même : il propose (le champ, l'avant,
l'après, pourquoi, sa preuve), une carte s'affiche comme une question avec Accepter,
Modifier…, Refuser, et l'agent attend la réponse. Une modification acceptée s'écrit et entre dans
un historique (champ, qui l'a proposée, quand), visible dans Réglages › Projets › Fiche, avec
« Revenir à cette version ». La démo s'en sert pour corriger la fiche ou retirer un piège daté.

**Blocked by:** 01.

**Status:** done

**Décisions :** [La fiche qui se corrige](../../livraison/issues/05-la-fiche-qui-se-corrige.md).

- [x] L'outil qui écrivait la fiche d'un coup est remplacé par une proposition qui attend la réponse.
- [x] Accepter écrit le champ ; Modifier… laisse corriger le texte avant ; Refuser ne change rien et le dit à l'agent.
- [x] La carte passe par la bannière « t'attend », comme une question.
- [x] L'historique liste chaque modification acceptée ; « Revenir à cette version » en crée une nouvelle (on ne réécrit pas l'histoire).
- [x] Une modification à la main dans les réglages entre aussi dans l'historique, au nom de Theo.
