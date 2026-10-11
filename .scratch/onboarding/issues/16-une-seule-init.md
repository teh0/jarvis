# Une seule init : créer ou importer, jusqu'au premier ticket

Type: grilling
Status: resolved
Blocked by:

## Question

La mise en place d'un projet existant suit-elle la même méthode que la création, et quand l'init
est-elle finie ?

## Answer

Theo, 2026-10-11 :

- **Une seule méthode, deux départs** : « créer » (une idée) ou « importer » (un dossier). Même
  écran (conversation à gauche, arbre et détail à droite), même ordre (le projet, puis la technique,
  puis les outils), mêmes outils de normalisation.
- **Importer** : l'IA lit d'abord le dépôt et ne demande que ce que le code ne dit pas ; l'arbre
  montre le projet **tel qu'il est** (la détection) ; elle **décrit sans restructurer** (un problème
  vu se signale, il pourra devenir un ticket) ; elle écrit ce qui manque : le manifeste depuis le
  code, la fiche, les serveurs MCP. Pas de scaffold ; le bouton final est « Ajouter le projet ».
- Le tunnel en étapes construit pour l'import est remplacé quand l'import avec l'IA est prêt ; ses
  morceaux deviennent des outils et des éléments de l'écran (choix du dossier, détection, workflows,
  MCP, génération de la fiche — le ticket 08 y est absorbé).
- **L'init est finie quand un premier ticket peut partir et aller au bout sans Theo** : le projet dans
  Jarvis (dossier, git, GitHub), les parties, le manifeste, la fiche (lancer, voir, entrer, vérifier,
  garde-fous, livraison), le workflow, les serveurs MCP et leurs jetons, Figma s'il y en a, un premier
  ticket. Le dernier élément de l'écran est une vérification « Prêt pour un premier ticket » :
  une ligne par prérequis, son état (fait, à faire par toi, facultatif). Ce que l'init ne peut pas
  faire (créer un projet Firebase ou Supabase en ligne, un compte de test, coller un jeton) est une
  case à cocher pour Theo.

- **Figma dans les deux départs** (Theo, 2026-10-11) : la session demande toujours s'il y a des maquettes et rattache les fichiers ou dossiers Figma du projet.
- **Les serveurs MCP, une étape à part** (Theo, 2026-10-11) : proposés d'après ce que le projet utilise (stack, dépendances, services), chacun avec son usage et sa variable de jeton ; rien « au cas où ».
