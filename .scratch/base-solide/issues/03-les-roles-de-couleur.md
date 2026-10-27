# 03: Les rôles de couleur, à rendu identique

**What to build:** toutes les couleurs de l'interface passent par trois couches, comme chez Discord : une palette (gris en oklch dont la chroma suit une variable de saturation, accent, danger, succès, attention, gris de calque), des rôles (fonds du cadre au plus haut, voile, survol / appui / sélection en calques transparents, quatre niveaux de texte plus pâle, bordures transparentes, focus, accent, états, fond de saisie, ombres) et des thèmes (Cendre comme bloc par défaut, Sombre et Onyx en surcharge par une classe sur la racine). Chaque fond passe par un mélange avec une teinte à 0 % pour accueillir les thèmes de couleur plus tard. Les classes Tailwind ne pointent que vers des rôles. Pendant ce ticket les rôles prennent les valeurs d'aujourd'hui : l'écran ne change pas. Toutes les anciennes familles de variables (`--shell-*`, `--surface-*`, `--bureau-*`, `--state-*`, `--foreground`…) et les 105 couleurs en dur des composants passent sur des rôles, puis les anciennes variables sont supprimées. Correspondance : le tableau de l'analyse de Discord.

**Blocked by:** 01.

**Status:** ready-for-agent

- [ ] Les captures comparées passent à 0 pixel changé (une différence sous le seuil de l'arrondi de couleur est acceptée et justifiée).
- [ ] Le compteur « couleurs en dur » et le compteur « variables qui ne sont pas des rôles » tombent à 0 et sont abaissés.
- [ ] Le gardien casse si un rôle n'a pas de valeur dans Cendre, Sombre ou Onyx.
- [ ] Changer la classe de thème sur la racine change les couleurs sans toucher la disposition (vérifié à la main sur une capture, sans encore régler les valeurs de Sombre et Onyx).
- [ ] Si le ticket ne tient pas dans une fenêtre, l'agent s'arrête sur un état vert et note ce qui reste dans ce fichier.
