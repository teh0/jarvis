# Une fiche par projet, ou une par sous-projet ?

Type: grilling
Status: resolved
Blocked by:

## Question

La décision 012 dit « une fiche par projet ». Dans un monorepo, chaque sous-projet se lance, se voit
et se vérifie autrement (pol : l'app Flutter et le back-office Next ; Basta : l'app, le back-office,
les fonctions Supabase). La fiche projet devient-elle une fiche par sous-projet, une fiche commune
avec une section par sous-projet, ou reste-t-elle unique ? Et les garde-fous, la livraison : au
niveau du projet ou du sous-projet ? Cela décide de ce que l'étape 4 génère et de ce que lisent la
démo et la livraison.

## Answer

Une fiche **par projet** (Theo, 2026-10-11), la décision 012 tient. Dans un monorepo, les champs en
texte libre ont un paragraphe par sous-projet ; garde-fous et livraison au niveau du projet.
**« Voir » devient une liste** (A) : l'agent de démo choisit selon ce que touche le ticket, et
l'atelier ouvre le bon panneau — sans quoi un ticket du back-office de pol ouvrirait le simulateur.
Écrit en complément de `docs/decisions/012-une-fiche-par-projet.md`.
