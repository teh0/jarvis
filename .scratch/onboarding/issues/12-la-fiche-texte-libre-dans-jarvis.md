# La fiche : trois textes libres

Type: grilling
Status: resolved
Blocked by:

## Question

Une fiche par projet ou par sous-projet, avec quels champs, et où vit-elle (base de l'atelier ou dépôt) ?

## Answer

Theo, 2026-10-11 — « je veux développer le harness, pas une prison » :

- **Plus aucun champ fixe** (décision 014 appliquée jusqu'au bout) : « Voir » n'est plus nécessaire,
  l'agent ouvre lui-même le simulateur ou la page (`device`, `preview`). La liste « Voir » construite
  plus tôt est retirée.
- **Trois parties en texte libre** : **Travailler sur le projet** (remplace Voir, Lancer, Adresse,
  Entrer, Vérifier ; l'IA l'organise comme le projet l'exige — par sous-projet pour pol, trois lignes
  pour un site simple ; on lui suggère les sujets sans imposer de forme), **Garde-fous** (glissés dans
  chaque session), **Livraison** (lue par l'agent de livraison).
- **La fiche vit dans le dépôt**, dans **`.jarvis/`** à la racine, comme le `.mcp.json` :
  `.jarvis/projet.md` (les trois parties) et `.jarvis/config.json` (workflows cochés et défaut,
  sous-projets gardés, fichiers Figma). L'historique, c'est git ; la fiche suit les branches.
  Le `CLAUDE.md` du client n'est jamais touché. La base de l'atelier ne garde que ce qui est propre à
  la machine : tickets, sessions, avancement de la mise en place.
- **Chaque session reçoit `projet.md` dans sa consigne** (workflow, mise au propre, démo, livraison) :
  la session qui code sait enfin comment lancer et tester.
- **Le nom de l'outil : Jarvis** (« L'atelier » dans la barre du haut devient « Jarvis » ; le code
  interne garde `apps/atelier`). Un `app/.ignobles/` de l'ancienne factory existe chez Basta : ne pas
  le confondre.
- Reste à décider : comment une modification acceptée de la fiche est enregistrée dans git.

Remplace en partie « Une fiche par projet » (01) et « Rien dans le dépôt du client » (10).

## Révision du 2026-10-11 : la fiche reste dans la base de Jarvis

Le dépôt (`.jarvis/`) posait un problème de fond : dans git, la fiche existe en une version par
branche, alors que les tickets en parallèle ont besoin d'une seule version à jour. Les variantes
(fichier hors de git, branche dédiée, dépôt du studio, commit sur main) ont été écartées par Theo :
**pour le moment, la fiche reste dans la base de Jarvis** (SQLite, sur la machine), avec son
historique et « Revenir avant ». Tout le reste tient : trois textes libres, plus de champ fixe,
`projet` glissé dans chaque session, le nom Jarvis. Pas de dossier `.jarvis/` pour l'instant.

## Révision du 2026-10-11 (bis) : des parties, toutes libres

Theo garde une granularité : Lancer, Voir, Entrer, Vérifier, Garde-fous, Livraison, chacune en texte
libre (Voir n'a plus de valeur fixe, l'adresse rejoint Lancer). Chaque session reçoit les parties qui
la concernent ; un agent peut demander une seule partie ; une proposition vise une partie.
