# 01: Trouver tous les dépôts du disque

**What to build:** La liste « Le dossier » trouve tous les dépôts git sous les dossiers surveillés, à toute profondeur raisonnable : Basta, pol, fitness-camp, lp aujourd'hui absents (4 niveaux sous `~/Sites`). Un dépôt rangé dans un autre (`artisans-et-vous/craftsman-app`) est un dépôt à part, pas un sous-projet.

**Blocked by:** None (can start immediately).

**Status:** todo

**Décisions :** [La détection sur les vrais dépôts](../../onboarding/issues/02-la-detection-sur-les-vrais-depots.md).

- [ ] Basta, pol, fitness-camp et lp apparaissent dans la liste.
- [ ] Un dépôt imbriqué apparaît comme dépôt, et n'est plus pris pour un sous-projet de son parent.
- [ ] La recherche reste rapide (dossiers ignorés : node_modules, build, Pods…) ; testé sur une arborescence de test.
