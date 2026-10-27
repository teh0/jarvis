# Spec : une base solide pour l'interface de Jarvis

**Status:** ready-for-agent

Sources, à lire avant tout ticket :
- `.scratch/hygiene/components-audit.md` : l'audit des composants du renderer (chiffres, code mort, doublons, français dans le code, plan en tranches 0 à 11). Les scripts de mesure sont à côté.
- `.scratch/discord-theme/analysis.md` : comment Discord construit ses thèmes et ses styles, lu dans ses vraies feuilles de style, avec les dix règles pour Jarvis. Valeurs brutes dans `.scratch/discord-theme/raw/`.
- `GLOSSARY.md`, section « L'écran », pour le vocabulaire (Accueil, Colonne des projets, Salon, Panneau de droite, Barre de l'utilisateur, Fil, Carte de résultat…).

## Problem Statement

Theo refond Jarvis sur les codes de Discord. Chaque fois qu'il demande un réglage d'interface, il tombe sur une base qui ne tient pas : l'app est faite de morceaux de quatre directions visuelles successives (cellules, bureau façon XP, Jarvis OS, cadre Discord). Le même besoin existe en trois à six versions faites à la main : le logo Jarvis est dessiné de 6 façons, il y a 5 systèmes d'onglets, environ 16 sortes de lignes, 15 sortes de pastilles, 9 barres de progression et 132 boutons faits main à côté du composant Button. On compte 105 couleurs écrites en dur, environ 420 variables de couleur venues de plusieurs directions, et plus de 1 000 endroits qui piochent une variable directement. Les popups shadcn dessinent encore la barre de titre XP. Environ 4 600 lignes ne sont plus affichées nulle part. Un fichier de conversation fait 2 254 lignes. Le code mélange encore français et anglais, et aucun test ne protège l'interface.

Conséquence pour Theo : chaque retouche (« une lourdeur pesante », « on voit que c'est l'IA qui l'a fait ») se fait au cas par cas et laisse d'autres écrans incohérents. Il veut des thèmes comme Discord (Cendre, Sombre, Onyx), et on ne peut pas les poser sur cette base sans tout casser. Ses mots : « il faut retravailler en profondeur l'hygiène du code dans Jarvis… tellement important d'avoir une base solide. Idem avec les composants. »

## Solution

On remet la base à plat en trois temps, sans rien changer à l'écran tant que ce n'est pas voulu.

1. **Ménage à rendu identique.** Le code mort part, shadcn est libéré de l'ancien bureau, les fichiers géants sont découpés, les dossiers sont rangés d'après le design actuel et le français sort du code. Chaque étape est prouvée par des captures comparées au pixel près. Seule exception voulue : les popups perdent leur barre de titre XP et prennent le style Discord.
2. **Un kit et des rôles de couleur.** Il y a une seule version de chaque élément de base, construite sur shadcn. Les couleurs suivent trois couches, comme chez Discord : une palette, des rôles, des thèmes. Les composants n'utilisent que des rôles et les tailles fixes du kit. Les écrans passent sur le kit un besoin à la fois.
3. **Les thèmes.** Jarvis passe à la teinte Cendre par défaut, avec Sombre et Onyx dans les réglages, et un réglage de densité. Le clair, le contraste élevé, la saturation et les thèmes de couleur viendront plus tard : la structure les accueille déjà.

Un test gardien empêche de revenir en arrière.

## User Stories

1. En tant que Theo, je veux que Jarvis prenne la teinte Cendre de Discord par défaut, pour que l'écran soit doux et lisible des heures durant.
2. En tant que Theo, je veux choisir entre Cendre, Sombre et Onyx dans les réglages d'apparence, pour adapter Jarvis à la lumière de la pièce.
3. En tant que Theo, je veux voir le thème changer tout de suite au clic, sans recharger, pour juger sur pièce.
4. En tant que Theo, je veux que mon thème soit retenu au prochain lancement, pour ne pas le rechoisir.
5. En tant que Theo, je veux une densité compacte, normale ou aérée, pour voir plus de lignes ou respirer davantage.
6. En tant que Theo, je veux que changer de thème ne change que les couleurs, jamais la disposition, pour ne jamais avoir deux Jarvis.
7. En tant que Theo, je veux que la couleur d'accent de Jarvis vienne de son icône et pas du bleu-violet de Discord, pour que Jarvis garde son identité.
8. En tant que Theo, je veux que la sélection des thèmes ressemble à celle de Discord (des pastilles, un anneau d'accent et une coche sur la pastille choisie), pour retrouver un geste connu.
9. En tant que Theo, je veux que survoler, appuyer ou sélectionner une ligne se voie de la même façon partout, pour que l'app paraisse pensée d'un bloc.
10. En tant que Theo, je veux que les cartes, menus et popups se détachent par leur clarté plutôt que par des traits épais, pour retrouver la légèreté de Discord.
11. En tant que Theo, je veux des bordures discrètes et transparentes, pour ne plus sentir de cadres lourds.
12. En tant que Theo, je veux quatre niveaux de texte seulement (fort, normal, discret, atténué), pour une hiérarchie claire et un bon contraste.
13. En tant que Theo, je veux des tailles de texte fixes, les mêmes sur tous les écrans, pour que tout se lise pareil.
14. En tant que Theo, je veux une seule échelle d'arrondis, pour qu'aucun élément ne détonne.
15. En tant que Theo, je veux qu'un bouton principal, secondaire ou de danger soit le même partout, pour reconnaître une action d'un coup d'œil.
16. En tant que Theo, je veux un seul style d'onglets dans toute l'app, pour ne pas réapprendre à chaque panneau.
17. En tant que Theo, je veux une seule sorte de pastille d'état, pour que « T'attend » ou « En cours » ait toujours la même tête.
18. En tant que Theo, je veux un seul point d'état et une seule barre de progression, pour que l'avancement se lise pareil partout.
19. En tant que Theo, je veux un seul logo Jarvis, celui de l'icône de l'app, partout où Jarvis apparaît, pour une identité nette.
20. En tant que Theo, je veux un seul état vide et un seul titre de section, pour des écrans cohérents même quand ils sont vides.
21. En tant que Theo, je veux que toutes les popups (réglages, ticket, confirmations) partagent le même cadre façon Discord, sans barre de titre XP.
22. En tant que Theo, je veux que tous les menus partagent le même style, pour que l'app ne mélange pas les époques.
23. En tant que Theo, je veux que le ménage ne change rien à ce que je vois, sauf les popups, pour ne pas devoir tout revalider.
24. En tant que Theo, je veux voir l'avant/après en captures quand la teinte change, pour donner mon accord sur une vraie image.
25. En tant que Theo, je veux une petite page de développement qui montre le kit et les rôles dans chaque thème, pour repérer d'un coup d'œil ce qui casse.
26. En tant que Theo, je veux que la galerie « Système » de l'ancien style disparaisse, pour qu'il ne reste plus de trace des directions abandonnées.
27. En tant que Theo, je veux que le code ne contienne plus de français (noms, fichiers, commentaires, tests, noms de style), pour une base propre et cohérente.
28. En tant que Theo, je veux que tous les textes d'écran passent par le fichier de traductions, pour qu'aucun texte français ne traîne en dur.
29. En tant que Theo, je veux que les textes envoyés à l'IA soient en anglais, comme le veut la règle « l'IA lit en anglais ».
30. En tant que développeur ou agent, je veux un test qui casse si une couleur est écrite en dur dans un composant, pour que la règle tienne seule.
31. En tant que développeur ou agent, je veux un test qui casse si un bouton est fait à la main hors du kit, pour qu'on n'en refasse pas.
32. En tant que développeur ou agent, je veux un test qui casse si un fichier de composant dépasse 400 lignes, pour éviter les fichiers géants.
33. En tant que développeur ou agent, je veux un test qui casse si un nom en français entre dans le code, pour garder le code en anglais.
34. En tant que développeur ou agent, je veux un test qui casse si un texte d'écran n'utilise pas `t()`, pour garder les traductions complètes.
35. En tant que développeur ou agent, je veux un test qui casse si un fichier n'est plus atteint depuis le point d'entrée, pour que le code mort ne revienne pas.
36. En tant que développeur ou agent, je veux un test qui casse si un rôle n'a pas de valeur dans l'un des thèmes, pour qu'aucun thème ne soit troué.
37. En tant que développeur ou agent, je veux que les compteurs du gardien partent des chiffres d'aujourd'hui et ne puissent que baisser, pour avancer sans tout bloquer.
38. En tant que développeur ou agent, je veux une commande qui photographie les écrans fixes et compare avant/après, pour prouver qu'une étape n'a rien changé.
39. En tant que développeur ou agent, je veux que chaque pièce du kit ait un test de rendu, pour la modifier sans crainte.
40. En tant que développeur ou agent, je veux des noms de rôle qui disent à quoi sert une couleur, pour choisir sans hésiter.
41. En tant que développeur ou agent, je veux que les classes Tailwind ne pointent que vers des rôles, pour que la bonne couleur soit aussi la plus simple à écrire.
42. En tant que développeur ou agent, je veux des espacements nommés qui suivent la densité, pour que la densité marche partout sans retouche.
43. En tant que développeur ou agent, je veux que les dossiers suivent l'écran actuel (cadre, conversation, mission, kit…) et que « bureau » disparaisse, pour trouver un composant du premier coup.
44. En tant que développeur ou agent, je veux qu'un composant porte un nom unique dans l'app, pour ne plus confondre deux `TicketSheet` ou deux `EmptyRow`.
45. En tant que développeur ou agent, je veux que le style d'un composant vive à côté de lui et non dans des feuilles globales héritées, pour le modifier au bon endroit.
46. En tant que développeur ou agent, je veux que le fichier de conversation géant soit découpé en morceaux lisibles, pour y travailler sans tout charger.
47. En tant que Theo, je veux pouvoir ajouter plus tard le thème clair, le contraste élevé, la saturation et les thèmes de couleur sans refaire la base, pour que ce chantier serve longtemps.

## Implementation Decisions

**Ordre.** Ménage à rendu identique d'abord, puis kit et rôles à rendu identique, puis la teinte Cendre (changement voulu), puis les réglages d'apparence. Une tranche fine à la fois, chacune commitée et poussée sur `feat/discord-2`.

**Ménage.**
- Supprimer les fichiers que plus rien n'atteint depuis le point d'entrée (environ 2 860 lignes : l'ancien bureau, le gestionnaire de tâches, les gadgets du bureau, les primitives shadcn inutilisées), puis les exports morts dans les fichiers vivants (le gestionnaire de fenêtres et son test, la fenêtre du bureau, environ 25 exports).
- Supprimer la galerie « Système » et ses clés de traduction (environ 1 760 lignes et 215 clés). Une petite page de développement du kit la remplacera.
- Libérer les primitives shadcn de l'ancien bureau : styles de menu, une Dialog sans barre de titre XP, l'aiguillage `desktopSurface` déplacé dans un module neutre (il est implémenté par le cadre).
- Découper les fichiers géants (conversation, tableau de bord de mission, réglages…) et renommer les composants qui portent le même nom.
- Ranger les dossiers d'après l'écran actuel : le dossier `bureau` disparaît, et le style d'un composant vit à côté de lui.

**Le kit**, construit sur shadcn, une seule version par besoin :
- les atomes : bouton (variantes principal, secondaire, danger, discret ; tailles fixes), pastille, point d'état, avatar (le disque d'un personnage), logo Jarvis (celui de l'icône), touche de clavier ;
- les composés : ligne (avec ses états survolé, appuyé et sélectionné), titre de section et en-tête de page, état vide, carte ou surface, onglets, progression (barre, étapes, anneau), popup et visionneuse, menu.

Les écrans migrent un besoin à la fois, chacun dans son commit.

**Les couleurs, en trois couches** (détail et valeurs dans l'analyse de Discord) :
- **La palette** : des gris légèrement bleutés en oklch dont la chroma est multipliée par une variable de saturation ; l'accent de Jarvis ; danger, succès, attention ; un gris de calque pour les états transparents.
- **Les rôles** :
  - fonds : cadre, le plus bas, plus bas, bas, surface haute, plus haute, la plus haute, voile ;
  - états : survol, appui et sélection, posés en calques transparents à 12 %, 16 % et 20 % ;
  - texte : fort, normal, discret, atténué, et pâle pour les seuls placeholders ;
  - bordures : atténuée, subtile, normale, forte, toutes transparentes, plus focus ;
  - le reste : accent, danger, succès et attention (fond et texte), fond de saisie, ombres.
- **Les thèmes** :
  - Cendre est le bloc par défaut ;
  - Sombre et Onyx ne surchargent que ce qui change, par une classe sur la racine ;
  - les classes Tailwind ne pointent que vers des rôles ;
  - chaque fond passe par un mélange avec une teinte, à 0 % pour l'instant, pour accueillir plus tard les thèmes de couleur sans rien refaire.

**Correspondance.** Chaque variable actuelle (`--shell-*`, `--surface-*`, `--foreground`, `--muted-foreground`, `--state-*`, `--bureau-*`…) devient un rôle, selon le tableau de l'analyse. Pendant la phase à rendu identique, les rôles prennent les valeurs actuelles. Le passage à Cendre ne change que les valeurs.

**L'accent** est propre à Jarvis, tiré de l'icône de l'app. Le script de l'icône en donne les valeurs. Ce n'est pas le bleu-violet de Discord.

**Les formes.**
- Une échelle d'arrondis : 4, 8, 12, 16 et rond. Lignes, boutons, champs et barre de l'utilisateur à 8 ; panneaux et menus à 12 ; grandes popups à 16.
- Des espacements nommés (xxs à xxl) que la densité redéfinit, avec la hauteur des lignes.
- La hauteur se marque par la clarté. L'ombre est réservée aux menus, popovers et popups.

**La typographie.** Des variantes fixes taille et graisse : corps 12, 14, 16 et 20 ; titres 14, 16, 20, 24 et 32. La couleur se choisit à part. Geist pour le texte, Martian Mono pour les identifiants et les chemins seulement.

**Les réglages d'apparence** (dans la popup des réglages) :
- les pastilles Cendre, Sombre et Onyx, avec un anneau d'accent et une coche sur celle choisie ;
- la densité compacte, normale ou aérée ;
- l'application immédiate par des classes sur la racine, et la mémorisation dans les réglages de Jarvis, pas dans le stockage du navigateur.

**Le français hors du code**, zone par zone :
- les noms de style ;
- les identifiants et les fichiers ;
- les commentaires ;
- les textes d'écran du processus principal, de shared et de mcp, déplacés vers `fr.json` ;
- les textes envoyés à l'IA, en anglais ;
- les titres de tests ;
- les scripts (dont l'outil de capture) ;
- les clés de traduction.

Exception : les noms de tables et de colonnes des anciennes migrations de base restent tels quels. Seuls leurs libellés peuvent être traduits, car les migrations sont suivies par index.

## Testing Decisions

Un bon test vérifie ce qu'on voit ou ce qu'on ne doit plus pouvoir écrire, jamais la façon dont c'est codé à l'intérieur. Trois filets, validés par Theo :

1. **Les captures comparées, le filet principal.**
   - Une commande photographie une quinzaine d'écrans fixes du Jarvis d'essai, animations coupées, puis compare avec la référence : Accueil, aperçu d'un projet, une discussion, une mission avec son tableau déplié et replié, la popup d'un ticket sur ses onglets, le panneau de droite, les réglages, la question, un menu.
   - Pendant le ménage et la pose du kit et des rôles, une étape passe à zéro pixel changé. Seule exception voulue : les popups.
   - Au passage à Cendre, la différence est voulue : l'avant/après est montré à Theo.
   - Le Jarvis d'essai tourne à part : données dans `~/.jarvis-test`, port 9341, arrêté par son PID seulement. On s'appuie sur l'outil de capture qui existe déjà.
2. **Le test gardien.** Il lit les sources et compte :
   - les boutons faits main ;
   - les couleurs en dur et les valeurs arbitraires de couleur et de taille ;
   - les calques plein écran faits main ;
   - les fichiers inatteignables ;
   - les fichiers de plus de 400 lignes ;
   - les identifiants en français ;
   - les textes d'écran qui ne passent pas par `t()` ;
   - les variables qui ne sont pas des rôles.

   Chaque compteur part de sa valeur d'aujourd'hui et ne peut que baisser. Un dernier contrôle casse si un rôle manque dans Cendre, Sombre ou Onyx. Les scripts de mesure de l'audit servent de point de départ.
3. **Un test de rendu par pièce du kit** : elle s'affiche, elle réagit (clic, clavier, ouverture et fermeture), et elle n'utilise que des rôles. Il faut poser l'environnement de test DOM, qui n'existe pas encore. Ce sont les seuls tests de composants : on ne teste pas chaque écran.

Prior art : les tests unitaires purs existants du renderer (par exemple ceux des marques de mission, du choix de l'onglet d'un ticket, de la preuve de livraison) pour le style des tests. L'outil de capture du dépôt pour les photos.

## Out of Scope

- Le thème clair, le contraste élevé, la saturation et les thèmes de couleur en dégradé : la structure les prévoit, mais l'interface pour les choisir viendra plus tard.
- Toute nouvelle fonctionnalité ou refonte d'écran au-delà de ce que le kit impose. Les retouches de design en cours (tableau, popup du ticket…) gardent leur disposition.
- Les personnages dessinés (casting et illustrations), qui sont un chantier à part.
- Le flux d'installation façon Discord.
- Le processus principal au-delà du français et des textes d'écran à sortir.
- Les noms de tables et de colonnes dans les anciennes migrations.

## Further Notes

- Règles de Theo à tenir dans chaque ticket : jamais de barre d'accent à gauche, d'emojis en liste, d'encadrés colorés, de barres arc-en-ciel ni de petites capitales « TITRE — N » ; semibold aux titres seulement ; un seul bouton plein par zone ; peu de surfaces emboîtées ; un bon contraste du texte secondaire.
- Le texte d'écran est en français via `fr.json`. Le code, les commentaires et les briefs d'agent sont en anglais.
- Ne jamais lancer Prettier. Ne jamais toucher le dépôt principal `jarvis` ni `~/orca/`. Un agent neuf par ticket.
- Theo valide chaque changement visible sur une capture avant de passer à la suite.
