# La fiche : un texte libre, dans le dossier .jarvis/ du projet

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
