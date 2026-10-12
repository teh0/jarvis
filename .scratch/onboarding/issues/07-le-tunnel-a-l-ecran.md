# Le tunnel à l'écran

Type: prototype
Status: resolved
Blocked by:

## Question

À quoi ressemble le tunnel, étape par étape, pour qu'il soit professionnel et agréable : une
fenêtre plein écran ou une page, la barre d'étapes, l'étape 2 (sous-projets avec leurs preuves),
l'étape 4 pendant que l'agent travaille et quand il propose, le résumé final. Une maquette, sur
`docs/design/langage.md`, regardée à l'écran avant d'être montrée.

## Answer

Maquette validée par Theo le 2026-10-11 (« on part là-dessus ») : branche `prototype/mise-en-place`,
`apps/atelier/src/renderer/src/PrototypeMiseEnPlace.tsx` (« Ajouter un projet… » ou ⌘⇧O).
- Plein écran : un rail d'étapes à gauche (fond cadre, `StateIcon` gris, le numéro sur l'étape en
  cours, on revient à une étape déjà vue), l'étape à droite (titre 15 px, `n/7`, « Quitter Esc »),
  un pied « Retour » / « Continuer ⌘↵ » (« Passer » sur Figma, « Créer le premier ticket » à la fin).
- Départ : « Importer un dossier » ou « Créer un projet ».
- Ce qu'on a trouvé : une ligne par sous-projet — case, chemin mono, logo + stack, preuve mono,
  App / Librairie ; l'outillage décoché d'office ; « Ajouter un dossier… ».
- Les outils de l'IA : workflows cochés + « Par défaut » ; skills par stack (Incluse, À écrire,
  Proposée + Installer), en gris.
- Les connexions : trouvées (secret en clair en rouge + « Passer en variable ») et proposées pour la
  stack (cochées, le nom de la variable du jeton).
- Les fiches : l'agent écrit champ après champ (« L'agent lit le dépôt… 2/6 ») ; chaque champ a sa
  valeur en mono, une ligne par sous-projet backends compris, et dessous ce qui a été contrôlé ;
  Modifier / Accepter, « Tout accepter » ; une question de l'agent se pose dans le champ.
- Figma : le compte connecté, les projets des équipes à cocher, « Coller un lien… ».
- C'est prêt : un résumé en lignes, « Essayer la fiche », et pour un projet créé la case « Créer le
  dépôt privé ».
