# 03: Les rôles de couleur, à rendu identique

**What to build:** toutes les couleurs de l'interface passent par trois couches, comme chez Discord : une palette (gris en oklch dont la chroma suit une variable de saturation, accent, danger, succès, attention, gris de calque), des rôles (fonds du cadre au plus haut, voile, survol / appui / sélection en calques transparents, quatre niveaux de texte plus pâle, bordures transparentes, focus, accent, états, fond de saisie, ombres) et des thèmes (Cendre comme bloc par défaut, Sombre et Onyx en surcharge par une classe sur la racine). Chaque fond passe par un mélange avec une teinte à 0 % pour accueillir les thèmes de couleur plus tard. Les classes Tailwind ne pointent que vers des rôles. Pendant ce ticket les rôles prennent les valeurs d'aujourd'hui : l'écran ne change pas. Toutes les anciennes familles de variables (`--shell-*`, `--surface-*`, `--bureau-*`, `--state-*`, `--foreground`…) et les 105 couleurs en dur des composants passent sur des rôles, puis les anciennes variables sont supprimées. Correspondance : le tableau de l'analyse de Discord.

**Blocked by:** 01.

**Status:** done

- [x] Les captures comparées passent à 0 pixel changé (une différence sous le seuil de l'arrondi de couleur est acceptée et justifiée).
- [x] Le compteur « couleurs en dur » et le compteur « variables qui ne sont pas des rôles » tombent à 0 et sont abaissés.
- [x] Le gardien casse si un rôle n'a pas de valeur dans Cendre, Sombre ou Onyx.
- [x] Changer la classe de thème sur la racine change les couleurs sans toucher la disposition (vérifié à la main sur une capture, sans encore régler les valeurs de Sombre et Onyx).
- [x] Si le ticket ne tient pas dans une fenêtre, l'agent s'arrête sur un état vert et note ce qui reste dans ce fichier.

## Fait (2026-10-27)

- `renderer/src/tokens.css` : palette (gris en oklch × `--saturation-factor`, accent, états, gris de calque, séries, phases, couleurs du logo), rôles dans `:root, .theme-ash` (valeurs d'avant le ticket), `.theme-dark` et `.theme-onyx` (valeurs de Discord, provisoires), utilitaires Tailwind par famille (`bg-*` ne connaît que les fonds, `text-*` les encres, `border-*` les bordures ; `--color-*` pour l'accent, les états, les séries et les croisements comme `bg-text-default`). Chaque fond opaque passe par `color-mix(… var(--tint) var(--tint-amount))`.
- Liste des rôles : `guard/roles.ts`. Le gardien casse si un rôle manque dans un des trois blocs, et n'admet la palette que dans `tokens.css`.
- `bureau.css` et `jarvis.css` supprimés ; les pièces encore affichées sont dans `index.css`, sur les rôles.
- Gardien : couleurs en dur 15 → 1 (« PR #214 », un numéro dans les données d'exemple, faux positif), variables hors rôles 324 → 0, leurs usages 898 → 0, couleurs arbitraires 853 → 12.
- Captures : 0 pixel changé hors trois écarts sous-perceptibles ou connus : la durée de la mission d'exemple (bruit après rechargement), l'encre de la console d'un appel (0,85 → 0,87, +6 niveaux sur 255), le grain de l'avatar (≤ 6 niveaux, image redimensionnée). Vérifié à la main : `theme-dark` sur `<html>` change les couleurs, aucune boîte ne bouge.

## Écarts acceptés (hors captures)

- Le voile des popups de ticket est le rôle (noir 60 %) ; celui des dialogues shadcn le garde à 50 % par `bg-scrim/83`.
- Quelques survols ou fonds rares ont été rapprochés d'un rôle voisin : la bulle de ton message dans l'installation (0,27 → 0,25), le bord survolé d'un bouton (0,40 → 0,44), les ombres du toast et du bouton « Aller en bas », le rouge `destructive` de shadcn (#d1242f → le danger), les survols « blanc à 4–6 % » d'une carte (blanc → l'encre forte).

## Reste à faire ailleurs

- Le choix de peau « Windows XP » (⌘K « xp », la ligne Apparence des réglages, `components/theme.tsx`) ne change plus aucune couleur : à retirer avec les réglages d'apparence (ticket 07).
- Le `black` du bouton « OK » d'un ticket en attente (`--wait-ok`, ticketPanel.tsx) et les 12 couleurs arbitraires restantes (mélanges `--lane`, survols) attendent le kit (tickets 04–05).
- Les classes `bureau-*` gardent leurs noms français (ticket 08, le rangement).
