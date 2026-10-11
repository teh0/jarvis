# 08: L'étape « Les fiches » : l'agent propose, Theo valide

**What to build:** Une session d'agent de mise en place lit le dépôt et propose la fiche champ par champ (Voir, Lancer, Entrer, Vérifier, Garde-fous, Livraison), une ligne par sous-projet backends compris (« rien à lancer » lu dans le code, pas deviné), avec sous chaque champ ce qu'un contrôle rapide sans build a vérifié. Une question passe par une carte dans le champ. Modifier / Accepter, Tout accepter ; la fiche acceptée est enregistrée. Un projet qui a déjà une fiche (Basta) part d'elle.

**Blocked by:** 03, 04.

**Status:** todo — à revoir selon « La fiche : un texte libre, dans .jarvis/ » : trois textes, écrits dans `.jarvis/projet.md`

**Décisions :** [Comment l'agent écrit les fiches](../../onboarding/issues/03-comment-l-agent-ecrit-les-fiches.md), [Une fiche par projet](../../onboarding/issues/01-une-fiche-par-sous-projet.md).

- [ ] Sur Basta, la fiche proposée couvre app, bo, Supabase et Firebase.
- [ ] Le contrôle rapide ne lance aucun build ni simulateur et ne lit aucun secret.
- [ ] Aucun secret en clair n'est accepté, comme aujourd'hui.
