# 05: Le kit de structure — ligne, titre de section, état vide, onglets, carte, popup, menu

**What to build:** une seule version de chaque élément de structure, sur shadcn et les rôles : la ligne (survol, appui, sélection en calques), le titre de section et l'en-tête de page, l'état vide, les onglets (un système au lieu de cinq), la carte (la hauteur par la clarté, l'ombre seulement pour ce qui flotte), la popup et la visionneuse (une seule, sur le cadre du ticket 02) et le menu. Tous les écrans passent dessus, et les doublons disparaissent (les ~16 lignes, ~12 titres, 7 états vides, 5 onglets, 3 calques de popup copiés, 2 visionneuses faites main). Échelle d'arrondis 4 / 8 / 12 / 16, espacements nommés, tailles de texte fixes (corps 12 / 14 / 16 / 20, titres 14 à 32). Chaque pièce a son test de rendu.

**Blocked by:** 04.

**Status:** ready-for-agent

- [ ] Les captures comparées passent à 0 pixel changé, ou chaque différence est un alignement voulu, montré à Theo.
- [ ] Les compteurs « calques plein écran faits main » et « valeurs arbitraires de taille » baissent et sont abaissés ; les doublons sont supprimés.
- [ ] Chaque pièce du kit a un test de rendu qui passe.
- [ ] Si le ticket ne tient pas dans une fenêtre, l'agent s'arrête sur un état vert et note ce qui reste.
