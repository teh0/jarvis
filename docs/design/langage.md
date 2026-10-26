# Le langage visuel de Jarvis

Octobre 2026, réécrit à blanc le 25 après la refonte « Toile grise, un accent »
([029](../decisions/029-toile-grise.md)). Ce document fixe la forme de Jarvis : ce qui est écrit ici existe dans
le code, et rien d'autre. Le code vit dans `apps/atelier/src/renderer/src/index.css` (l'échelle, les surfaces, les
tons d'état), `jarvis.css` (les jetons de la peau Jarvis : surfaces, rayons, filets, encre, ombres, barre),
`bureau.css` (les règles communes aux deux peaux et les jetons de la peau XP), `components/bureau/` (la fenêtre,
la colonne, la tête d'une mission, l'installeur, le toast, la jauge, le carré, la scène, les règles du fenêtrage),
`components/design/` (les pièces communes : états, faits, formats, prose, code) et `src/shared/format.ts` (les
formats). **La page Système** (menu Jarvis › Système) joue chaque pièce avec les vrais composants sur un
échantillon ; une pièce neuve y vient d'abord.

**En une phrase** : une toile gris-noir, le texte fait la hiérarchie, un accent, l'ambre à ce qui t'attend ; un
état se dit une fois, avec un mot ; un fait de la machine s'écrit en mono, une phrase jamais.

## La direction

**Toile grise, un accent.** Jarvis est un OS à l'écran — un bureau, des fenêtres libres, une barre en bas — pour
des devs qui vivent dans Claude Code et Cursor, sans costume. Les références, regardées en vraies captures avant de
dessiner : Linear, Raycast, Vercel, l'app de bureau de Claude Code, Codex. Theo, le 25 octobre : « mettre le
curseur entre le style dev puant et les apps modernes » — ni un terminal déguisé (un carré plein comme bouton, un
mot nu comme onglet), ni une app à bulles. Ce qui fait la finesse, c'est le détail : un disque qui tourne, une
jauge, des contrôles doux, un rayon de 4 px. Sombre seul en v1.

## Ce qui tient tout

- **Le texte fait la hiérarchie, par la taille, la graisse et l'encre** (Theo, 2026-10-26 : « très peu de jeu sur
  les tailles de polices, des graisses, les espacements »). Trois encres : forte pour les titres et ce qu'on lit
  d'abord, l'encre pour le texte, douce pour les faits, les heures, les étiquettes — **un titre n'est jamais gris** ;
  la pâle seulement pour un désactivé ou un texte d'exemple dans un champ. Trois graisses : 400 le texte, 500 un
  titre, un nom, ce qui se clique ; 600 pour un 14 qui doit trancher. Le gras pour un titre, jamais dans une phrase
  pour attirer l'œil ; pas d'icône pour dire ce qu'un mot dit.
- **Trois pas d'espace** (`--spacing-inline` 8, `-row` 12, `-section` 32) : dans une ligne, entre deux lignes,
  entre deux sections. Un titre est collé à ce qu'il nomme (`inline`) et loin de ce qui le précède (`section`) ;
  une marge ne s'ajoute jamais à celle de son parent.
- **Un état, dit une fois, là où il est possédé.** La tête d'une mission dit « T'attend » ; sa ligne dans la
  fenêtre du projet est sur le fond ambre ; son onglet dans la barre a sa ligne ambre ; son carré sur le bureau
  compte. Chacun le dit une fois, à sa place ; jamais deux fois dans la même fenêtre.
- **L'ambre à ce qui t'attend, seulement.** Toute autre couleur d'état est un rappel gris, sauf là où l'on agit.
- **Le mono porte un fait, jamais une phrase.** Branche, worktree, chemin, id, heure, durée, compte, commande,
  `+n −m` : une ligne de faits sous le titre (`Facts`), jamais dans la prose ; « depuis 2 j », « 2/5 livrés »,
  « Vérifier la branche » sont des mots, en sans (les chiffres tabulaires).
- **Aucun filet dans une liste.** Des lignes de 36 px (40 dans le volet d'un outil, 44 quand une ligne porte
  deux lignes de texte, 28 pour une ligne du fil d'une conversation), le survol éclaire, la ligne choisie est sur
  une seule surface levée, celle qui t'attend sur le fond ambre (`.bureau-rang`). Un titre de groupe ou de volet
  (`PaneTitle`) est en `text-body` 500 en encre forte, son compte sur une touche (`CountCap`) ; le titre d'une
  section d'une page (`SectionTitle`) en `text-heading` 500. Un volet commence par sa tête
  (`PaneHead` : l'icône à 20 px, le nom en `text-heading` 600, une amorce grise) ; une liste vide est une composition
  centrée (`EmptyState` : l'icône à 32 px, une phrase, le geste), jamais une ligne grise en haut à gauche.
- **Des filets de 1 px, des ombres sous ce qui flotte seulement**, une fenêtre plus claire que la scène, ses
  creux plus sombres qu'elle.
- **Des rayons petits** : 8 px sur ce qui flotte (un menu, un toast, la zone de saisie, une carte du ⌃Tab), 10
  sur le carré d'un projet, 6 sur un contrôle (un bouton, une entrée de colonne, une ligne de liste, un onglet de
  la barre), 4 sur un champ et une touche. Rien de pixel art, rien de bulle. Le carré à 90° n'est que dans le logo
  et ses petits carrés.
- **Une seule chose bouge par écran** : la ligne vivante, le point qui respire, le disque. Rien sous
  `prefers-reduced-motion`.
- **shadcn pour le comportement, nos jetons pour l'habit.** On ne réécrit pas un composant ; on lui donne les
  valeurs du bureau. Sur-mesure seulement sans équivalent (la fenêtre, la colonne, la jauge).

## La forme par jetons

Tout est dans `jarvis.css`, sous `[data-os='jarvis']` ; les composants ne nomment que des jetons. Les gris sont des
`oklch` à teinte 260 à peine, jamais du noir pur.

| Jeton | Valeur | Sert à |
|---|---|---|
| `--bureau-scene` | `oklch(0.185 0.004 260)` | la scène, le sol du bureau |
| `--bureau-fenetre` | `oklch(0.21 …)` | une fenêtre, un menu, un toast, un dialogue, la barre |
| `--bureau-entete` | `oklch(0.25 …)` | la barre de titre, la bande d'en-tête, la ligne de faits, les onglets texte |
| `--bureau-panneau` | `oklch(0.23 …)` | la colonne d'une fenêtre, la carte d'une question, le panneau ⌃Tab |
| `--bureau-creux` / `--bureau-console` | `oklch(0.17 …)` / `0.16` | un champ, une recherche / le terminal d'une commande |
| `--bureau-liste-choisie` | blanc à 8 % | la ligne choisie, l'entrée de colonne choisie, la ligne éclairée d'une question |
| `--bureau-survol` / `--bureau-highlight` | blanc à 5 % / 7 % | le survol d'une ligne, d'un onglet ; une entrée de menu |
| `--bureau-bord` (= `--bureau-filet`) | blanc à 9 % | LE filet : autour d'une fenêtre, sous une bande, entre deux zones |
| `--bureau-filet-pale` / `-fort` / `-focus` | blanc à 5 % / 16 % / 28 % | un filet discret / sous des onglets, la jauge / un champ qui a le focus : aucune couleur |
| `--bureau-carre-bord` / `--bureau-bord-survol` | blanc à 10 % / 24 % | le filet d'un carré au repos / sous le pointeur |
| `--bureau-r-controle` · `-item` · `-icone-projet` | 4 px | un champ, une touche, le creux de la jauge, la pastille, un segment de réglette |
| `--bureau-r-entree` · `-tache` · `-demarrer` · `-fenetre` · `-carte` | 6 px | une entrée de menu ou de colonne, une ligne de liste, un onglet de la barre, « Jarvis », une fenêtre, une carte de ticket |
| `--bureau-r-menu` · `-popup` · `-selection` | 8 px | un menu, le ⌘K, le toast, la zone de saisie, une carte du ⌃Tab, la sélection d'un carré |
| `--bureau-r-icone` | 10 px | le carré d'un projet (6 à 28 px, 4 à 16, `squareRadius`) |
| `--bureau-touche` · `--bureau-touche-bord` | un creux sous le panneau, un filet | une touche (`.bureau-touche`), le compte sur une touche (`CountCap`) |
| `--bureau-ink` / `-strong` | `oklch(0.9 0 0)` / `0.97` | le texte d'interface / ce qui compte : un titre, un nom, le titre de la fenêtre active |
| `--bureau-ink-muted` / `-faint` | `oklch(0.68 …)` / `0.52` | le gris des faits, des amorces / les indices, un titre de groupe |
| `--bureau-lien` / `--bureau-bouton-principal` | `#6cb0ff` / `oklch(0.95 0 0)` | un lien / le seul bouton plein d'un écran : l'encre presque blanche, ses mots sombres (Theo, 2026-10-26 : « il y a un bouton bleu encore ? ») ; le bleu reste au focus, aux liens et à ce qui tourne |
| `--bureau-actif` · `--state-active` | `#4493f8` | ça travaille ; le filet de l'aperçu d'ancrage |
| `--bureau-attention` · `-texte` · `-fond` | `#e3a008` · `#f2c04c` · ambre à 12 % | ce qui t'attend : le point, le mot, le fond de la ligne |
| `--bureau-succes` · `-texte` | `#3fb950` · `#56d364` | prêt, réussi, une tâche faite |
| `--bureau-danger` · `-texte` | `#f85149` · `#ff7b72` | échoué ; le fond léger du × au survol |
| `--bureau-disponible` · `--bureau-termine` | `oklch(0.56 …)` | rien ne bouge : le gris |
| `--bureau-diff-ajout-*` / `-retrait-*` | vert / rouge à 16 %, texte `#56d364` / `#ff7b72` | une ligne ajoutée, une ligne retirée |
| `--bureau-ombre-fenetre` | `0 16px 48px` noir à 50 % | la fenêtre qui a le focus seule ; l'inactive n'en a pas |
| `--bureau-ombre-menu` · `-toast` · `-dialogue` | `0 8px 24px` · `0 12px 32px` · `0 24px 64px` | ce qui flotte |
| `--bureau-ui` / `--bureau-mono` | Geist Variable / Geist Mono Variable | l'interface / la machine |
| `--bureau-aurore-a` · `-b` · `-c` | `oklch(0.255 0.045 250)` · `(0.245 0.04 285)` · `(0.235 0.03 230)` | les trois lueurs de la scène |
| `--bureau-grille` | blanc à 2,5 %, pas de 32 px | la grille du logo sur la scène |
| `--bureau-aimant` | bleu à 12 % | où une fenêtre glissée va s'ancrer |
| `--bureau-jauge-creux` · `-vide` · `-expire` | blanc à 4 % · 12 % en pointillés · l'ambre | la jauge de l'IA ; sans forfait connu ; le jeton du compte expiré |

L'échelle (`index.css`, des pas qui se voient, comme celle de Geist chez Vercel) : `text-caption` 12/16
(compteurs, pastilles, touches, l'heure ou l'id à côté d'une ligne), `text-small` 13/18 (une ligne seconde : les
faits, ce que fait un agent), `text-body` 14/22 (listes, boutons, menus, titres de volet), `text-reading` 15/24 (ce
qu'on lit : ticket, plan, note, la conversation), `text-heading` 16/24 (le titre d'une section, la tête d'un volet,
le titre d'un dialogue), `text-title` 20/28 (le titre d'une vue), `text-display` 24/32 (ce dont parle une fenêtre :
le titre d'une mission). Les trois derniers à 500, l'interlettrage un peu serré dans le jeton (−0,01 à −0,02 em). Tout ce qui tourne en 120 ms : un survol, une ligne qui change de fond, le filet d'un carré.

## Le bureau

- **La scène** (`Desktop.tsx`, `sceneBackground.tsx`) : le gris-noir de `--bureau-scene`, et dessus l'**aurore** :
  trois grandes lueurs douces dans les teintes de la scène, un cran plus claires que le sol, qui dérivent sur un
  cycle de 90 s ; la grille de 32 px du logo, à peine visible ; sur la grille, trois à six carrés qui s'allument à
  6 % de blanc et s'éteignent en quatre à six secondes, au hasard. Douze images par seconde au plus, rien quand la
  fenêtre est cachée, une image fixe si le Mac réduit les animations ; ≈ 2 % du processus de rendu. Calme : Jarvis
  reste ouvert des heures. Pas de fond d'écran à choisir (XP seul en garde).
- **Un projet, un carré** (`projectSquare.tsx`, `.bureau-carre`) : 48 px à 10 px de rayon (Theo, le 26 octobre,
  sur les 64 px : « très gros, très grossiers »), un filet de 1 px à 10 %, la surface de la fenêtre, son image dedans
  sinon son initiale en mono ; son nom en blanc, 13 px à 500, dessous, sur une colonne de 80 px (`DESKTOP_ICON`) ; sélectionné, sur une surface levée à 8 px. « Ajouter un projet » en pointillés avec le +. Sous le
  pointeur il se soulève d'un pixel et son filet s'éclaircit. Ce qui t'attend y est compté une fois, en ambre, sur
  son coin (`.bureau-pastille`). Double-clic : sa fenêtre. « Ajouter un projet » est un carré comme les autres.
  Le même carré sert dans le menu de la barre, dans un toast, dans la vue d'ensemble.
- **La corbeille** (`Trash.tsx`) : un carré avec un bac dessiné, gris quand elle est vide, blanc quand un dossier
  peut partir (une mission finie, un ticket livré, une mise en place faite : `purge.ts`). Sa fenêtre : une barre de
  44 px où chaque geste a son icône (Vider la corbeille en outline, Supprimer, Ouvrir dans le Finder), des
  en-têtes en mono capitales, des lignes `.bureau-rang` de 40 px (ce que c'était à 500, le projet, la taille, l'état
  en un mot — ambre seulement pour ce qui garde du travail non commité, qui ne se coche pas), vide : la
  composition centrée ; les faits au pied. Supprimer demande d'abord. **Le clic droit sur le bureau** : ajouter un projet, F3, ⌘D, la
  cascade, les réglages.
- **La barre** (44 px, `BAR`, la surface de la fenêtre, un filet dessus, 10 px entre chaque zone), de gauche à droite :
  - le bouton **« Jarvis »** avec sa marque à 18 px (les cinq cases du planeur sur la grille 3 × 3, à 90°) et son
    menu (`menu.tsx` : 320 px, s'élargit à sa plus longue ligne jusqu'à 360, sa tête — la marque, « Jarvis », la
    version en mono —, puis Projets avec leur carré à 20 px, ce qui t'attend en ambre et un « + » sous le pointeur,
    Missions en cours, Outils, Fenêtres, Système ; une icône Carbon par ligne, le raccourci sur une touche) ;
  - **un onglet par fenêtre ouverte** (`TaskButton`, 34 px aux coins de 6 px) : son icône à 16 px (le carré du
    projet, sinon l'icône Carbon de l'écran, un globe pour une page), son nom en gris. Celui qui est devant : sur
    `--bureau-tache-active`, son filet, son nom en encre forte à 500 ; les autres plats ; survol en 120 ms. Au pied, **une ligne de 2 px** dit une fois ce qu'il tient : bleue, sa session tourne ; ambre qui
    respire (2,4 s), ça t'attend — tant que tu n'as pas regardé. Survol : l'aperçu de la fenêtre en carte ; clic
    droit : sa jump list (les missions en cours d'un projet, « Nouvelle mission », le projet d'une mission, réduire,
    fermer) ;
  - **les bureaux** : une touche par bureau (`.bureau-touche`), un point sous celles qui ont des fenêtres, « + »
    jusqu'à quatre ;
  - **le lecteur** (`TaskbarPlayer.tsx`) : un disque de 22 px au filet fin, un trou au centre, la pochette dessus
    quand Spotify la donne, sinon des sillons ; un tour en quatre secondes pendant la lecture, arrêté sur place en
    pause ; le titre en encre et l'artiste en gris, en sans sur 160 px, coupés par des points de suspension (jamais
    de défilement) ; deux glyphes, lecture/pause et suivant ; un clic sur les mots ramène Spotify. Rien quand rien
    ne joue ;
  - **la zone** : la cloche à 16 px (le carillon pour ce qui se met à t'attendre, coupé ou non, retenu), **la jauge
    de l'IA**, l'heure en mono `text-body` ; puis la bande fine « Afficher le bureau ».
- **La jauge de l'IA** (`aiGauge.tsx`, `.bureau-jauge`) : un creux de 28 × 10 px au filet de 1 px, rempli depuis
  la gauche de ce qui reste de la semaine du forfait Claude ; gris, ambre sous 20 %, rouge sous 5 % ; le
  pourcentage en mono à côté. Au survol, une carte détaille chaque fenêtre du forfait (les cinq heures, la
  semaine, un modèle) avec ce qui est consommé et quand ça repart ; son titre nomme le forfait (« Consommation de
  l'IA · forfait Max », « forfait inconnu » sinon). Sans forfait connu : le creux seul, en pointillés à 12 %, rien à
  côté, et la carte dit pourquoi — un état vide se lit comme un état, pas comme une case cassée. Le jeton du compte
  a expiré : le même creux, ses pointillés en ambre (`--bureau-jauge-expire`, dit une fois, là), et la carte dit de
  qui, depuis quand, et la commande qui le rafraîchit (`CLAUDE_CONFIG_DIR=… claude`) en mono, copiée d'un clic ;
  Jarvis ne rafraîchit jamais un jeton lui-même. Le point d'usage qui refuse : les dernières fenêtres restent, une
  ligne grise le dit. Relue toutes les trente secondes, et tout de suite quand le compte change dans les Réglages.
- **Le toast** (`toast.tsx`, `.bureau-toast`) : une carte de 360 px à 8 px de rayon et 14 px d'air en bas à
  droite, au-dessus de la barre — le carré du projet à 28 px (sinon celui de Jarvis), le verbe en blanc, une ligne
  grise (deux au plus), le × de la fenêtre, un rail de 2 px dans la couleur de son état (`tone` : ambre pour ce qui
  t'attend, vert pour ce qui est fait, rien pour un mot) — ; un filet, l'ombre de ce qui flotte, glisse en 160 ms,
  reste quelques secondes ; un clic n'importe où fait ce qu'il dit. Un seul carillon, pour ce qui se met à t'attendre ; jamais pour ce qui attendait déjà à l'ouverture. Pas de
  centre de notifications.
- **La vue d'ensemble** (F3) et **le panneau ⌃Tab** (`windowCard.tsx`) : chaque fenêtre en carte sur la surface du
  panneau, 8 px de rayon, 12 px d'air — le carré du projet à 28 px (le logo pour celles de Jarvis), le titre de la
  fenêtre à 500 en encre forte, son projet en gris et l'état d'une mission en un mot avec son point. Le ⌃Tab est un
  panneau centré comme un menu (8 px d'air), la carte choisie sur la surface levée avec un anneau ; en F3 les
  cartes flottent sur une ombre, à 16 px d'écart, et montent d'un pixel sous le pointeur.

## Les fenêtres

Le fenêtrage est une fondation écrite et testée (`windows.ts`, 21 tests ; Theo, 2026-10-25 : « la gestion des
fenêtres dans un OS, c'est la base ») ; la fenêtre se dessine depuis ses règles (`window.tsx`, sur react-rnd).

**Le chrome.** Une barre de titre de 44 px sur la surface d'en-tête (Theo, 2026-10-26 : « les headers des fenêtres
sont tous rikiki »), le titre en `text-reading` 500 : gris, blanc sur la fenêtre qui a le focus. **La barre porte
l'identité** de ce que la fenêtre montre (`TitleSlot` : le carré du projet, son nom, « › » et l'identifiant —
`larder › LAR-M3`) à la place du titre texte ; la bande d'en-tête dessous ne la répète pas (« on stack un peu
trop »). À droite, **trois glyphes fins** (−, +, ×) dans des boutons de 32 px en encre douce, plus
clairs sous le pointeur, le × sur un fond rouge léger, pâles sur une fenêtre inactive ; chacun dit son geste et sa
touche en info-bulle. Pas de feux colorés : ils doublaient ceux du Mac juste au-dessus. Un filet de 1 px autour ;
**l'ombre à celle qui a le focus seule**. Double-clic sur la barre : agrandir ou restaurer ; clic droit : le menu
de la fenêtre (réduire ⌘M, fermer ⌘W, envoyer sur un bureau). Sous la barre, selon la fenêtre : une **bande
d'en-tête** (`WindowBand` : un titre en encre forte, ce qui se tient à sa droite, une ligne de faits ou une
amorce grise dessous) ou une **ligne de faits** de 28 px ; puis une **colonne** (`WindowColumn`, 200 px sur la
surface du panneau, un filet à droite : des entrées de 36 px, un mot avec son icône Carbon de 16 px, l'entrée
choisie sur la surface levée en encre forte à 500, un compte sur une touche, un petit titre en sans à 500 gris (`MENU_LABEL`, celui des menus aussi) par
groupe, ↑↓ et Entrée) et **la page**. Un dialogue est une petite fenêtre : le même filet, 8 px de rayon, 20 px
d'air, l'ombre de ce qui flotte, son titre en `text-heading` 600 avec l'icône de ce qu'il demande, ses champs de
36 px sous une étiquette à 500, ses boutons de 32 px au pied, son × en glyphe fin.

**Les cinq règles** (`windows.ts`) :

1. **La zone de travail.** Une fenêtre vit entre la bande du haut (36 px, celle des boutons du Mac : elle déplace
   la fenêtre de l'app, rien d'autre n'y est cliquable) et la barre (40 px) : jamais dessous, jamais hors de
   l'écran. Sa barre de titre reste toujours atteignable (`clampPlace`). Jamais sous 280 × 220 px.
2. **Normale ou ancrée.** Une fenêtre est à sa place à elle, ou ancrée : tout l'espace, une moitié, un quart
   (`frameOf`). Ancrée, elle garde sa place pour y revenir ; la glisser la décroche à sa taille, sous le pointeur
   (`releasedPlace`) ; la redimensionner la décroche aussi.
3. **L'ancrage au glisser, décidé par le pointeur.** À 24 px d'un côté, la moitié ; du haut, tout ; d'un coin, le
   quart ; du bas seul, rien — la barre n'est jamais couverte (`snapFor`). Un aperçu (`.bureau-aimant` : un filet de
   1 px `--state-active`, un fond bleu à 12 %, 120 ms) montre la zone avant qu'on lâche.
4. **La mémoire des places.** Chaque fenêtre ouverte, sa place et son ancrage reviennent au prochain lancement ;
   pas son état réduit. Une fenêtre fermée garde sa place dans un carnet (`jarvis.bureau.places`, 200 entrées) et
   rouvre là, ancrée si elle l'était, ramenée dans l'écran ; une fenêtre ouverte pour la première fois prend la
   place qu'on lui offre.
5. **Le clavier fait le tour de la pile** (`cycled`) : la suivante vient devant, celle de devant passe derrière.
   Une fenêtre amenée devant par le clavier (⌘`, ⌃Tab) montre un filet de 1 px (`.bureau-focus-clavier`,
   `--bureau-filet-focus`) pendant 600 ms, le temps que l'œil la trouve ; jamais au clic.

Et : **une fenêtre par chose** (rouvrir un projet ramène sa fenêtre devant) ; **quatre bureaux** au plus, comme les
Spaces, ⌃1…⌃4 ; **⌘D** réduit tout puis ramène tout. Les touches sont dans « Raccourcis », plus bas.

## La conversation

`ChatThread.tsx`, d'après l'app de bureau de Claude Code et Codex, que les collègues connaissent. **Deux voix
seulement**, Jarvis et toi ; un agent est une ligne. La même session que le terminal, lue dans son transcript. Sa
tête (`ConversationHeader`) est la bande d'identité sur un rang : le carré du projet, son nom, « › Discussion », et
sur la même ligne sa branche en mono gris ; rien d'autre.

- **Tes mots** : le seul bloc. À droite, 75 % de large au plus, sur sa propre surface (`--bureau-bubble`, nettement
  plus claire que la fenêtre — Theo, 2026-10-26 : « gros soucis de contraste entre le fond et le message »), un filet
  fort, 8 px de rayon, 12 × 16 px d'air ; 24 px entre deux blocs d'un tour, 40 avant ton message. Quand le fil a
  dépassé ton dernier message, **son aperçu reste collé en haut** : une bande pleine largeur de 40 px sur la surface
  d'en-tête, avec son ombre — jamais une bulle, qu'on prendrait pour un message du fil — « ↑ Ton message · … » ; un
  clic y ramène.
- **Pas de marque dans la marge** : le logo de 10 px devant mes mots est parti (« illisible, il ne sert pas à grand
  chose ») ; il ne vit plus que sur la ligne vivante, où il respire.
- **La prose de Jarvis** : nue, pleine largeur sur 70 ch, `text-reading` (14 px, 1,65), en encre de lecture ; pas
  de « Jarvis dit : », pas d'avatar. Sous un message, au survol : copier, et l'heure (« 20 oct. 14:32 » un autre
  jour).
- **Un appel d'outil, une ligne** de 28 px, en mono gris `text-small` : un **point de 6 px** (gris fini, bleu en
  cours, rouge en échec, creux à faire, ambre s'il t'attend), le verbe au présent (« Lit », « Lance », « Cherche "worktree" »), la
  cible en quelques caractères, le `+n −m` d'une modification, un chevron vers le détail brut. Pas d'icône.
- **Une rafale** : trois appels de suite ou plus se replient en une phrase — « A lu 4 fichiers, fait 2 recherches
  › » — qui s'ouvre sur les lignes ; ce qui a échoué ou tourne encore reste visible dessous.
- **Le terminal d'une commande**, dans sa ligne : un creux sombre (`--bureau-console`) au filet de 1 px, la commande
  sur sa ligne `$`, puis ce qu'elle a imprimé, défilé dedans, jamais la fenêtre ; un rail rouge de 2 px en échec.
  Ouvert pendant qu'elle tourne, replié une fois finie, sauf si tu l'as ouvert. **Une modification** : une ligne
  mono — le chemin, son `+n −m` aux couleurs du diff —, ses premières lignes colorées au clic. **La réflexion** :
  une ligne grise « A réfléchi 3 s › » — son temps quand les enregistrements le donnent (du précédent au sien ; en
  direct, depuis le début du bloc), « A réfléchi › » sinon —, jamais ouverte seule.
- **La ligne vivante**, au-dessus de la zone de saisie : ce que je fais en ce moment, à la première personne (« Je
  lance pnpm test »), le temps écoulé depuis le début du tour, un point qui respire. **La seule chose à l'écran
  qui dit « ça tourne ».**
- **Un agent** : une ligne là où il a démarré — son point, l'emoji de son rôle (`agentEmoji`), son rôle, ce qu'il fait (la même phrase que la carte du
  ticket), depuis quand ; rentré, « planner a fini · 4 min › ». Dans une discussion elle s'ouvre sur son travail
  (ses mots en plus petit et plus gris que les miens) ; dans une mission elle mène au journal.
- **Un événement** sans que personne parle (une mémoire retenue, une interruption, une erreur) : une ligne grise.
- **Le bilan d'un tour** : un filet « A travaillé 6 min 40 s », puis, sur une carte de la surface du panneau, les
  fichiers que j'ai changés — une ligne de 28 px chacun avec l'icône de sa sorte (image, JSON, code, document) et
  ses comptes — lus dans git à la fin du tour quand le dossier est un dépôt (une photo au départ, une à l'arrivée contre
  le HEAD de départ : ce que j'ai commité compte encore), la ligne grise dit alors « d'après git » ; lus dans mes
  modifications sinon. Seulement si j'ai fait quelque chose.
- **La zone de saisie** : une carte à 8 px de rayon et 16 px d'air, à deux rangs — le texte, puis sa barre de
  44 px : joindre un fichier et le Wizz en icônes Carbon de 16 px sur des boutons de 32 px à gauche (le Wizz
  demande au cerveau où il en est, en deux lignes), l'envoi à droite, 32 px, plein à l'encre (le bouton principal) dès qu'il y a
  quelque chose à envoyer, fantôme sinon — ; un filet de 1 px qui **s'éclaircit** au focus, jamais bleu. Dessous, les faits : le modèle, le forfait (« forfait
  Max », quand le login le dit), la part du contexte, ce que la conversation a consommé. Ce que tu écris est gardé par conversation, d'un écran à l'autre et après un
  rechargement. Une capture prise ou une image copiée se pose au-dessus, « Ajouter » la joint.
- **La ligne de faits** sous la barre de titre : 28 px, mono gris — `projet · branche` pour une discussion ; une
  mission les dit dans sa tête. Rien quand il n'y a pas de fait.

Deuxième passe du 2026-10-25 au soir (Theo, devant une longue réponse : « c'est très brut de décoffrage ici ») :

- **Le rythme de la prose** (`.bureau-prose`, le fil seulement) : 70 ch, interligne 1,6, 12 px entre les
  paragraphes ; une seule taille de titre dans une réponse (`text-body` + 1, gras, encre forte, 24 px au-dessus,
  8 dessous), jamais plus grand que l'interface ; des puces carrées de 4 px à 40 % ; le code en ligne en puce sur
  le creux, 2 px de rayon ; les liens à l'accent, soulignés au survol seulement ; une citation avec un rail de
  2 px ; un tableau à filets de 1 px, ses nombres en mono à droite ; un bloc de code avec son en-tête (le langage
  en mono gris, « Copier » au survol).
- **La voix** : la marque du logo à 10 px, en encre de lecture, dans la marge de la première ligne de chaque tour
  de Jarvis — une fois par tour, jamais sur une ligne d'outil ni sur ton bloc. C'est le « ● » de Claude Code, à
  nous.
- **Copier et l'heure** n'apparaissent que sous le pointeur, sur 20 px qui ne prennent pas de place.
- **L'air** : 16 px entre les blocs d'un tour, 28 px quand la voix change.
- **Le mouvement dit quelque chose, ou n'est pas** : un bloc qui arrive monte de 4 px en 160 ms, une fois ; un
  curseur de 2 × 14 px à l'accent clignote au bout du texte pendant que j'écris ; la ligne vivante porte la marque
  du logo dont les cases s'allument tour à tour (1,2 s) ; une ligne d'outil qui tourne compte son temps en mono et
  son point se pose en 120 ms ; le filet du bilan arrive en fondu, la carte des fichiers se déplie. Tout cela
  s'éteint si le Mac demande moins de mouvement.
- **« ↓ Nouveaux messages »** : une pastille sur la surface du panneau (filet de 1 px, 6 px de rayon) au-dessus de
  la zone de saisie, seulement quand le fil a grandi pendant que tu étais remonté ; un clic redescend.

## La question

`QuestionCard.tsx` ; Theo : « le bloc "Jarvis te demande" n'est pas du tout UX, ça permet d'afficher peu de
choses ». La question est **une carte dans le flux**, là où je l'ai posée, large comme la prose, sur la surface du
panneau avec un filet et **un rail ambre de 3 px à gauche** — la seule chose ambre pour cette question. Sa tête :
« Question » en mono ambre (« Question 1/2 » dans une série), la question en encre forte, pourquoi je demande en
prose grise : son premier paragraphe, le reste derrière « Lire le détail » (Theo, le 26 octobre : « avant il y avait
l'explication réduite et on pouvait la lire en cliquant pour développer »). Les choix empilés, une ligne sans filet
chacun : un point (une case quand plusieurs réponses vont ensemble), les mots à 500, « recommandé » en mono après
celui que je prendrais, la raison et le coût en gris **dessous** (« en stack plutôt qu'aligné »), son chiffre sur une touche à droite ; la ligne éclairée sur la surface levée avec ↩. ↑↓ déplacent, ↩ prend la ligne
éclairée (la recommandée d'abord), 1–9 choisissent, Esc passe, Espace coche. Tes propres mots vont dans la zone de
saisie (« Autre… », ou ce que dit le champ de la question, y met le curseur) : une question à champ texte reste
une carte comme les autres, jamais une grille de cartes. Une série tient dans la même carte, une question ouverte à la fois, une
répondue repliée en une ligne « Question 1 · Jauge seule ✓ » ; la série part entière une fois tout répondu. Une
question plus riche (stacks, catalogue, un lien) garde son écran (`AskView.tsx`) sous la même tête. Répondue, la
carte perd son rail et se replie en une ligne grise « Question · Jauge seule », qu'un clic rouvre avec la réponse
marquée. Une question restée sans réponse le dit en mots, jamais l'erreur de connexion.

## La mission

Une fenêtre par mission : la conversation d'un côté, l'explorateur de l'autre. Elle se lit dans l'ordre où l'on
demande (Theo, 2026-10-26) : est-ce qu'elle m'attend, où elle en est, ce qui bouge, de quoi elle parle.

- **Sa tête** (`missionHeader.tsx`) sur la surface d'en-tête, 24 px de côté. L'identité — le carré du projet à
  20 px, son nom en gris, « › », l'identifiant de la mission en mono (`APP-M1`) — est dans la barre de la fenêtre ;
  la tête commence par **son titre**, avec à sa droite **son état en un mot** du
  vocabulaire fermé — « T'attend » en ambre seulement quand quelque chose t'attend, sinon « Au travail »,
  « En pause », « Terminée », « En discussion » en gris —, « Tout arrêter » en bouton discret tant que quelque chose
  tourne, et ses gestes dans un menu « … » (Ouvrir le dossier, Copier la branche, Voir les livraisons). Le titre
  est la plus grande chose de la fenêtre (`text-display` 500, encre forte), son but dessous en gris ; quand
  quelque chose t'attend, **une ligne ambre** : le point, ce qu'elle attend à 500 (« À tester »), l'id et le titre du
  ticket, dans **un encadré ambre** (filet ambre, fond ambre à 10 %, 8 px de rayon) ; puis ses **propriétés en
  pastilles** (Theo : « un seul gros bloc monochrome sans contraste ») — chacune 28 px sur le creux, un filet, 6 px
  de rayon, son icône grise de 14 px : la **réglette** (un segment de 10 × 6 px par ticket dans la couleur de son
  état) et « 2/5 livrés », la `branche` en mono (copiée d'un clic), le `…/worktree`, le `+81 −3` lu dans git toutes
  les quinze secondes, « depuis 2 h », « 1 agent au travail ». 16 px entre chaque rang, 24 px sous le dernier. Plus d'image, plus de
  message perso, plus de second état nulle part dans la fenêtre.
- **L'explorateur** (`MissionExplorer.tsx`) : une vue à la fois, jamais de panneaux emboîtés ; des **onglets
  texte** sur la surface d'en-tête (`textTabs.tsx` : gris, l'actif en encre forte avec un filet de 1 px dessous, une
  icône Carbon de 14 px dans la même encre devant le mot — Theo, 2026-10-26 : « ça manque d'icônes pour illustrer
  les onglets ») : Tickets, Journal des agents, Fichiers modifiés, Livraisons, Note de mission ; ⌘[ ⌘] reviennent et
  avancent. **Le volet « En direct »** au pied de la fenêtre (Theo, 2026-10-26 : remonté sous la tête un essai, il
  revient en bas) : sa ligne de 40 px dit « En direct » à 500 et ce qui tourne (l'agent à 500, ce qu'il fait, un
  point qui respire) ou quand la mission a bougé ; il s'ouvre seul quand un agent travaille (les agents à gauche,
  les fichiers à droite) et se replie sur sa ligne au calme.
- **Les tickets** : un tableau (Theo, 2026-10-26 : « laisse-la en mode board kanban », après un jour de listes
  planes) — quatre colonnes côte à côte dans l'ordre d'un ticket, À venir, En cours, T'attend, Livrés, chacune un
  titre à 500 en encre forte avec son compte en mono gris, 300 px fixes depuis la gauche (« trop étirées »), qui défilent chacune pour soi (le tableau sur le côté
  sous 900 px). Une **carte** par ticket : la surface de panneau un cran plus claire, un filet de 1 px, 6 px de
  rayon, 12 px de marge ; le point de 6 px et l'id en mono 12 gris, le titre en `text-body` 500 en encre forte, en gris ce que fait son
  agent (le mot de l'étape, la même phrase que le journal, le temps en mono), l'âge en bas à droite en mono. La
  carte qui t'attend sur le fond ambre avec son filet ambre, une fois, et son seul bouton (Voir la démo, Voir la
  livraison, Répondre) ; un ticket abandonné barré sous « À venir » ; le ticket ouvert à côté sur la surface levée.
- **Le journal** (Agents) : **un seul fil** (Theo, 2026-10-26 : « un seul feed plutôt qu'agent et cerveau
  séparés »), les agents et les gestes du cerveau mêlés, le plus récent en haut ; des lignes de 36 px en sans —
  l'heure en mono 12 gris (avec le jour quand ce n'est pas aujourd'hui : « hier 00:13 ») · point · **l'emoji du
  rôle** (`agentEmoji` : 🧠 cerveau, 🧭 planner, 🛠️ implementer, 🧱 builder, 🔍 reviewer, 🎬 demo, 🚀 release, 📚
  researcher, 🤖 sinon ; le même devant un agent dans la conversation) · le rôle à 500 en encre forte · l'id en mono
  12 · la tâche en encre · comment ça a fini en gris · la durée en mono 12 ; une commande sans description reste en
  mono ; l'agent au travail dit ce qu'il fait à côté d'un point qui respire, un échec son point rouge et le mot
  « échoué », les enfants d'un agent sous un filet fin.
- **Les fichiers** : une ligne mono par fichier — chemin · `+n −m` · heure —, ses lignes colorées au clic.
- **Les livraisons** : les tickets avec leurs PR et leur CI en liens texte ; chaque partie du projet en groupe, une
  ligne par étape (point et mot d'état dans une seule teinte, la dernière preuve et ses liens) ; l'historique des
  envois ligne par ligne.
- **Le plan** (`PlanView.tsx`) : une liste numérotée — numéro en mono pâle, ✓ vert pour une tâche faite en gris, un
  point bleu pour la tâche en cours en encre forte sur la surface levée, ses cases en ✓ et · —, une ligne mono en
  tête (« 1 tâche sur 4 faite »), le choix Tâches / Texte. **La note** : une page qu'on lit (comme un projet
  Linear), 32 px de côté, 78 ch au plus : « Brief » en titre de section puis sa prose, un pas `section`, « En route »
  avec son compte puis ses lignes datées — le type en sans 13 gris à 500, l'heure en mono 12 dessous, les mots en
  `text-reading` —, un pas `row` entre deux lignes. Les intertitres du Markdown en 14 à 600, encre forte.
- **La fiche d'un ticket** (`TicketSheet`, la fenêtre d'un ticket aussi) : une tête comme celle de sa mission (Theo,
  2026-10-26). Dans sa propre fenêtre, son identité est dans la barre (le carré, le projet, « › », l'id). Dans celle
  de sa mission, **une seule rangée d'onglets à la fois** (« on a du mal à comprendre la logique de navigation ») :
  ouvert, le ticket remplace les onglets de la mission par sa barre de 40 px — « ← Tickets » (Échap y revient),
  « › », son id en mono à 500, ↑ ↓ vers le ticket voisin dans l'ordre du tableau, un filet, puis ses onglets. Puis **son titre** (24 px seul,
  20 dans la mission, à 500), à droite son état en un mot (À faire, En cours, T'attend en ambre, Livré, Abandonné) et
  ses gestes dans un menu « … » (le dossier, la branche, la PR) ; ce qu'il attend de toi dans l'encadré ambre — une
  ligne simple dans la fenêtre de sa mission, dont la tête le dit déjà — ou ce que fait son agent (son emoji, le mot
  de l'étape à 500, sa phrase) ; ses six étapes en **barre de progression** (`StepBar`, 480 px : un segment par
  étape, 6 px de haut, 2 px d'écart, 4 px de rayon, faites en vert, la courante en bleu ou en ambre si elle
  t'attend, à venir creuses ; les noms dessous, faits en encre, la courante à 500 en encre forte avec son temps en
  mono 12, à venir en gris) ; ses **propriétés en pastilles** — sa sorte, sa branche (copiée d'un clic), son
  worktree, sa PR. Puis ses onglets texte avec leur icône ; l'onglet Ticket est **une page à lire** (32 px de côté,
  78 ch au plus, 32 px entre deux sections) : son texte, sinon la demande d'origine, sinon une ligne grise — jamais un
  vide —, chaque section titrée en `text-heading` 500, « Fini quand » en lignes ✓ ou · avec son compte en mono 12 ;
  puis « Ses étapes » en titre de section, une ligne de 36 px par étape (point, emoji, l'étape à 500, ce qu'a fait
  l'agent, la durée en mono 12). La démo garde ses deux boutons et son filet ambre au pied, là où l'on agit.

## Le projet

`ProjectWindow.tsx` : **une seule fenêtre par projet** (960 × 640), façon Réglages du Mac. Son identité — le carré
du projet à 20 px, le nom — est dans la barre de la fenêtre ; sa **bande d'en-tête** dessous porte ses
**propriétés en pastilles** avec leur icône (la branche en mono, « 4 missions », « 4 issues », « dernière livraison
21 oct. », la date lue dans ce que l'agent de livraison a déclaré, rien avant le premier envoi), « T'attend » en
ambre une fois si une de ses missions t'attend et ses gestes dans un menu « … » (image, Finder, GitHub, chemin,
retirer). La page à droite de la colonne a une mesure : 1 200 px au plus, alignée à gauche, ses actions près de son
titre sur un écran large. Sa **colonne**
(`column.tsx`, un mot et son icône Carbon de 16 px dans la même encre, 36 px par entrée) : « Missions » avec son
compte sur une touche (ce qui n'est pas terminé), un blanc, puis Fondation, Mémoire, Figma, Secrets, MCP ; les
Réglages ont la même colonne, une icône par section. Le **volet des missions** : sa tête comme celle d'un outil (`PaneHead`, « Missions », une amorce, « Nouvelle
mission » le seul bouton plein à droite avec sa fusée), la recherche sur un creux de 36 px avec sa loupe, puis une
liste plate, une
ligne de 44 px par mission sur deux lignes — point d'état · titre à 500 en encre forte, dessous en gris ce qu'elle
fait maintenant ; à droite la réglette de ses tickets (`ProgressStrip`, celle de la tête de mission) et l'âge en
mono —, groupées dans l'ordre T'attend (le fond ambre, une fois), Au travail, En discussion, En pause, Terminées
repliées avec leur compte ; sans mission, la fusée, la phrase et le bouton au centre du volet. Un clic ouvre la
fenêtre de la mission. Un **outil** s'ouvre dans le volet de droite avec sa tête (`PaneHead` : son icône à 20 px,
son nom en `text-title` 500 en encre forte, une amorce grise, « Réviser la fondation » à droite, 32 px de côté
comme la page dessous), ses onglets texte de 36 px avec
leur compte sur une touche, ses listes en lignes `.bureau-rang` de 40 px avec l'icône de leur sorte (une clé pour
un secret, le glyphe Figma pour un fichier, un livre pour une décision, un carnet pour une mémoire), ses
formulaires en champs de 36 px sous une étiquette à 500, son geste principal plein. `openApp('memory', projet)` ouvre la fenêtre du
projet sur cette entrée.

## L'installeur

`SetupWizard.tsx`, `installer.tsx` : la structure du programme d'installation d'époque, gardée (Theo : « il faut
envisager plus d'étapes »), dans les habits du bureau. Une fenêtre de 880 × 600 : sa **tête** — « Nouveau projet »
ou « Importer un projet », un seul fait en mono à droite, « étape 3 / 8 » — ; une **colonne** de 220 px où chaque
étape est un mot nu numéroté en mono (01 Bienvenue, 02 Le code, 03 Analyse du dossier, 04 Ce que j'ai compris, un
chapitre par étape, Terminé) sur des lignes de 36 px, le numéro sur une touche : l'étape en cours sur la surface
levée en encre forte à 500, les faites en gris avec une coche verte à la place du numéro (un clic y revient), les
suivantes pâles, **un point ambre sur le chapitre où une question attend** ; la **page** : le titre de l'étape en
`text-title` 600, une amorce grise, puis les faits lus en lignes de 36 px avec l'icône de leur sorte (dossier,
branche, code, terminal, lien), la valeur en mono, « Ce que j'ai compris » en prose, les points d'un chapitre en lignes (coche,
mot, valeur, d'où ça vient) ; là où je travaille, la ligne vivante et le journal de ce que je lis en lignes mono ;
une question vient **dans la carte de la conversation**, sous ce que je sais, jamais seule. Le **pied** sous un
filet : à gauche en gris ce qui vient (« Je lis le dossier ») et « Parler à Jarvis » (la conversation de côté) ; à
droite « Fermer », « Précédent » discret, « Suivant » le seul bouton plein, son ↩ sur une touche. ↩ hors d'un champ
avance, Échap ferme. Bienvenue : le carré du logo à 56 px, un titre, une amorce, trois lignes illustrées (le
dossier, l'ampoule, le livre) sur des cases de 28 px. Terminé : une coche de 48 px sur le fond vert, « Le projet
est prêt », ce qui est écrit coché en vert, ce qui reste à compléter, « Ouvrir le projet » plein.

## Les réglages

`Settings.tsx` : le cadre de la fenêtre d'un projet. Pas de bande : la barre de la fenêtre dit « Réglages » et, en
mono gris, le Jarvis qui tourne et son commit ; une colonne de 200 px groupée sous de petits titres en sans à 500
gris (Jarvis, Comptes, Agents, Machine), une icône par entrée ; la section à droite sur 800 px au plus, 32 px de
côté : sa tête (l'icône de la colonne à 20 px, son nom en `text-title` 500 en encre forte, une amorce grise ; une
sous-section en `text-heading` 500), ses champs et ses listes en lignes de 40 px — 44 sur deux lignes,
l'étiquette à 500 en encre forte, l'icône de leur sorte — sans cadre ni filet (`components/design/settings.tsx`),
des segments texte de 28 px sur un creux pour un choix. Un compte (Claude, GitHub, Figma) est une ligne avec son
carré de 28 px à l'initiale (`AccountSquare`), son nom à 500, son forfait ou son état en gris, et des boutons qui
disent leur verbe avec une icône (Utiliser, Connecter, Se déconnecter, Ajouter plein).
**Apparence** est une ligne discrète, « Le bureau : Jarvis » ; XP n'y est proposé que s'il est déjà allumé à la
main (`atelier:os` = `xp`). L'inventaire MCP et l'organigramme des skills prennent toute la place.
`openSettings(section)` ouvre la fenêtre sur une section.

**Les petites fenêtres** suivent les mêmes pièces : le gestionnaire des tâches (⌘⇧Échap : onglets texte avec leur
icône, en-têtes en mono capitales, lignes de 36 px avec le mot d'état et son point, mémoire et tokens en mono à
droite, « Basculer vers » et « Fin de tâche » avec leur icône) ; la consommation (des barres horizontales de 6 px
d'une seule teinte : le nom sur 120 px, la barre, les tokens et la part en mono, le total sous un filet) ; la
demande de secret (la clé dans le titre, le nom sur un rang, la valeur en champ de 36 px, « Ranger » plein avec le
cadenas, « Ne pas donner » discret) ; la palette ⌘K (560 px, un champ de 44 px en tête avec la loupe, des lignes
de 36 px avec le carré d'un projet, le point d'une mission, l'icône d'une application, la sorte en mono gris à
droite, la ligne éclairée sur la surface levée, une bande de touches au pied) ; le navigateur (une barre de 44 px,
ses boutons à 32 px, l'adresse en mono sur un creux avec son globe) ; la boîte d'erreur (`errorDialog.tsx` : le titre en bande,
le mot de la machine en mono sur un creux, « Réessayer », « OK », pas d'icône).

## Couleur d'état

**Cinq tons d'état, un sens chacun** (rôles fonctionnels de Primer) :

| Ton | Jeton | Sens | Exemple |
|---|---|---|---|
| neutre | `--state-neutral` | rien ne bouge : à faire, en attente, arrêté, terminé | à faire |
| actif | `--state-active` | ça travaille, ou c'est sélectionné | au travail |
| attention | `--state-attention` | **toi**, tu dois faire quelque chose | t'attend |
| succès | `--state-success` | c'est prêt ou c'est réussi | à vérifier, fini |
| danger | `--state-danger` | ça a échoué | erreur, échoué |

Chaque ton a une variante `-texte` (contraste 4,5:1) pour le mot qui l'accompagne. L'ambre est le seul ton qui
crie, et il ne sert qu'à « t'attend » (Linear : ne pas réclamer une attention qu'on n'a pas méritée).

**Une couleur d'état crie à deux endroits au plus par écran : là où l'on lit l'état, et là où l'on agit.** Dans
une fenêtre de mission : le mot « T'attend » dans sa tête (où l'on lit), la ligne du ticket sur le fond ambre avec
son bouton (où l'on agit). Partout ailleurs — onglets, étapes, lignes du journal — l'état est un rappel : même
point, même mot, en gris. Le rouge et le bleu suivent la même règle. Quand tout clignote, plus rien n'alerte.

**Le diff, seule exception.** Le vert et le rouge d'un diff (`--diff-ajout-*`, `--diff-retrait-*`) disent « ligne
ajoutée » et « ligne retirée », comme sur GitHub et Zed ; toujours doublés du signe `+` ou `−`, sur un fond discret.

**Jamais la couleur seule** : un état s'affiche avec son point **et** son mot. Le point seul n'est permis que dans
une ligne dense dont le mot est lu juste à côté (une ligne d'outil, une ligne de ticket) ; il garde alors son mot
en info-bulle. Le type d'un ticket n'a pas de couleur : un bug n'est pas une erreur de l'outil (`TicketTypeLabel`,
`components/design/type.tsx`).

## États : un vocabulaire fermé

Composants : `Dot` (le point de 6 px des lignes, `ChatThread.tsx`), `StateLabel` et `StateIcon`
(`components/design/state.tsx`, le mot avec son signe, lisible sans couleur). Un état qui n'est pas dans ces listes
n'existe pas ; en ajouter un est une décision, pas un détail d'écran (chaque état a une condition testable).

**Une mission** (`missionState`, `missionHeader.tsx`) — le mot de sa tête, de sa ligne, de son onglet :

| Mot | Ton | Condition |
|---|---|---|
| T'attend | attention | une question ouverte, ou un ticket qui attend ton test ou ton oui |
| Au travail | actif | un agent tourne, ou le cerveau réfléchit |
| En discussion | neutre | rien ne tourne : le cerveau attend que tu lui parles |
| En pause | neutre | mise en pause |
| Terminée | neutre | tous ses tickets livrés |

**Un ticket** — ce que *toi* tu as à faire, dans cet ordre fixe ([010](../decisions/010-deux-etats-par-ticket.md)) :
À faire (neutre, pas de session), En cours (actif, un agent travaille), T'attend (attention : une question, ton
test, ton oui), À vérifier (succès : son travail est fini, sa démo passée) ; Livré ferme la liste.

**Une session, une étape, un agent** — les six états de session de Linear : En attente (neutre), Actif (actif),
T'attend (attention), Erreur (danger), Fini (succès), Arrêté (neutre). **Seul « Actif » bouge**, et à un seul
endroit par écran : là où le travail se fait (la ligne vivante, le point du journal) ; ailleurs il reste immobile
(`StillMotion`). Rien sous `prefers-reduced-motion`.

## Typographie de la machine

**Mono pour tout ce qui vient de la machine** (Geist Mono) : identifiant, branche, chemin, hash, commande, durée,
compteur, part, verbe d'un outil, titre d'un groupe. Chiffres tabulaires partout où l'on compare des nombres
(`.font-mono`, `kbd`, `time`). Les jetons de taille de `index.css` : `text-caption` 11, `text-small` 12, `text-body` 13,
`text-reading` 14, `text-heading` 15, `text-title` 20 ; `cn` les connaît (`lib/cn.ts`). Pas d'« antialiased » : sur
macOS il amincit le texte clair sur sombre.

## Formats

`src/shared/format.ts`, testés. Composants : `Ident`, `RelativeTime`, `Facts` (`components/design/misc.tsx`).

| Donnée | Format | Source |
|---|---|---|
| Identifiant de ticket | `BAS-12` : préfixe de 3 lettres tiré du nom du projet + numéro séquentiel par projet, en mono | Linear ENG-123 |
| Temps relatif | `à l'instant`, `4 min`, `2 h`, `3 j`, date absolue au-delà de 30 j ; date complète en info-bulle | Primer RelativeTime |
| Durée | `53 s`, `2 min 13 s`, `1 h 04` | GitHub Actions |
| Jetons | `812`, `42 k`, `1,2 M` | Zed, Copilot |
| Diff | `+81 −3` (vrai signe moins), vert et rouge | GitHub, Zed |
| Place d'un dossier | `8,2 Go`, `340 Mo` | la corbeille |
| Git | `3 modifiés · 2 à pousser · 18 à tirer` : trois choses différentes | `gitMoves` |
| Faits | `branche · …/worktree · 3/4 tickets livrés · +81 −3`, un point médian entre chaque | `Facts` |

Le numéro d'un ticket est posé à sa création et ne change jamais ; le préfixe se dérive du nom du projet à
l'affichage. Pas de prose quand un chiffre suffit : « 3 t'attendent », pas « 3 tickets ont besoin de ton
attention ». **Jetons** : ce qu'une conversation a consommé, sous-agents compris — entrée neuve, mise en cache et
sortie, chaque message compté une fois (`main/transcript.ts`) ; les relectures du cache restent à part. **La part
du forfait** : ce qui reste de la semaine, en pour cent ; plus de dollars.

## Ce qu'on lit dans une fenêtre

**Lire un message** — une mesure de 70 ch, 14 px, une ligne de 1,65 et de l'air entre les paragraphes, en encre de
lecture (0,87 : ni le blanc de l'interface, qui fatigue, ni un gris qui s'efface). Jarvis écrit pour être survolé :
l'essentiel d'abord, des listes, des titres quand c'est long.

**Code dans une phrase** — `calc.js`, `divide` : une pastille mono, un fond doux (l'encre à 8 %), sans bordure —
vingt dans un paragraphe ne font pas un damier (`.prose code`).

**Bloc de code** — `CodeBlock` (`components/design/code.tsx`), dans tout le Markdown que Jarvis affiche : coloré par
Shiki (grammaires de VS Code, couleurs sombres), dans notre cadre, mono 12 px ; une ligne trop longue défile dans
le bloc, jamais la fenêtre. **Un document** (ticket, plan, note : `.doc`) prend la typographie dense de GitHub :
des titres à 18 / 15 / 14 px semi-gras, un corps à 14 px.

**Diff** — les fichiers modifiés d'une mission ou d'une mise en place, sur le modèle de « Files changed » d'une PR :
une ligne mono par fichier avec son `+n −m`, son diff unifié à la demande. Au-delà de 1 500 lignes, un diff se
coupe et le dit. Lu par `git` depuis l'ancêtre commun avec la base distante — le même point qu'une PR.

**Question** — la carte (« La question », plus haut) ; une question riche garde son écran (`AskView.tsx`) : la
question, puis les choix l'un sous l'autre, le recommandé en tête avec « recommandé » en mots, sa raison et son
coût à part, le contexte replié au-delà de son premier paragraphe.

**Démo** — une démo bloquée ou ratée ouvre sur son résumé : « Pourquoi », puis « À faire de ton côté », un geste
par ligne ; dessous le scénario, une étape par ligne, qui s'ouvre sur « Geste », « Attendu », « Vu » et sa capture.

**Mémoire** — une entrée de la colonne d'un projet : ce que ses sessions ont retenu (une mémoire par projet, dans
son dépôt) ; « Modifier » ouvre son fichier, « Supprimer » demande une seconde fois. Quand une session retient
quelque chose, un toast « Mémorisé » ouvre la fenêtre du projet sur Mémoire ; l'index (`MEMORY.md`) ne se montre
jamais. **Éditeur par défaut** — Réglages › Machine › Éditeurs (`lib/editors.ts`) : partout où l'on ouvre un
fichier, l'éditeur par défaut est l'action directe, « Ouvrir dans un autre éditeur… » le sous-niveau.

**Une liste vide** dit ce qui viendra, en une ligne grise (`EmptyRow`), jamais un paragraphe ni une icône :
« Aucune mission ici pour l'instant : dis à Jarvis ce que tu veux faire. »

**Les icônes** — IBM Carbon, 16 px (`components/design/icons.tsx`), seulement là où l'icône porte un sens : le
genre d'un outil dans un menu, l'écran d'une fenêtre dans la barre, joindre et le Wizz dans la zone de saisie, et
depuis le 26 octobre devant un onglet texte (14 px) et une entrée de colonne (16 px), dans l'encre du mot. Un verbe
écrit vaut mieux qu'une icône ; pas d'emoji ; aucune icône dans une ligne de liste, une section ou un état, ni
dans la conversation.

## Rédaction

Casse de phrase, un verbe en tête des boutons, pas de point d'exclamation, des points de suspension pour ce qui
ouvre une suite (« Parcourir… »). Un seul bouton plein par écran ; les autres au filet (outline) ou nus (ghost).
**Jarvis parle à la première personne** : « Je lis le dossier », « Je n'ai pas pu lire tes projets », jamais
« Jarvis est en train de… » ; il tutoie. Un appel d'outil fini se dit au passé composé en une phrase (« A lu 4
fichiers »), en cours au présent (« Lit ») ; la ligne vivante à la première personne (« Je lance pnpm test »). Un
état vide ou inconnu se dit en mots (« Aucun quota connu pour l'instant… »), jamais par un tiret ni une case vide.

## Raccourcis

Un raccourci s'affiche à côté de l'action qu'il déclenche — entrée de menu, info-bulle d'un contrôle — pour qu'on
l'apprenne en le voyant (`Shortcut`, `components/design/misc.tsx` ; `Key` dans les menus, en mono pâle), et la liste
entière vit dans le menu « Jarvis », sous « Raccourcis ». Jamais quand on écrit dans un champ.

| Touches | Action |
|---|---|
| `⌘K` | la recherche : projets, missions, applications, commandes |
| `⌘↑` | agrandir ou restaurer la fenêtre devant |
| `⌘←` `⌘→` | l'ancrer à la moitié gauche ou droite |
| `⌘M` / `⌘↓` | la réduire |
| `⌘W` | la fermer |
| `` ⌘` `` / `` ⇧⌘` `` | la fenêtre suivante / la précédente, tour à tour (celle devant passe derrière) |
| `⌃Tab` | le panneau des fenêtres (maintenu : Tab avance, lâcher ⌃ ramène) |
| `⌃1`…`⌃4`, `⌃←` `⌃→` | passer d'un bureau à l'autre |
| `F3` | la vue d'ensemble de toutes les fenêtres |
| `⌘D` | afficher le bureau, puis ramener les fenêtres |
| `⌘⇧Échap` | le gestionnaire des tâches |
| `⌘[` `⌘]` | précédent et suivant dans l'explorateur d'une mission |
| `↑↓ ↩ 1–9 Esc Espace` | dans une carte de question : déplacer, prendre, choisir, passer, cocher |
| `↩` / `⌘↩` | dans l'installeur : « Suivant », hors d'un champ / partout |
| `Échap` | fermer ce qui est ouvert par-dessus (menu, vue d'ensemble, boîte, installeur) |

## Ce qui est parti

Le costume XP et Messenger, le 25 octobre, et pourquoi : les contacts Messenger et leurs statuts (« Disponible »,
le cadre coloré de l'avatar : un état dit deux fois, une métaphore que les collègues n'ont pas) ; la scène d'une
discussion et d'une mission (image, message perso) ; les bulles jaunes de XP (le toast dit la même chose en moins
de place) ; le volet « Missions en cours » (le menu de la barre et les onglets le disent) ; le wizz qui secoue une
fenêtre (le Wizz reste un bouton de la zone de saisie qui demande au cerveau où il en est) ; les pense-bêtes, le
fond d'écran et les cases vivantes (la scène est l'aurore) ; les quatre listes planes de tickets (le tableau à
quatre colonnes est revenu le 26 octobre, en cartes sobres) ;
les cartes de message, les boutons gel, les barres de progression XP, le camembert, les icônes Fugue (Carbon, et
rarement), Selawik et Cascadia (Geist et Geist Mono), le dessin SVG des livraisons, les dollars (la part du
forfait). La peau XP tout entière reste un easter egg (`atelier:os` = `xp`), jouable, plus rustique : elle revient
par ⌘K en tapant « xp » (« Peau Windows XP (easter egg) »), et s'en va par la même commande ou le « Revenir au
bureau de Jarvis » des Réglages, qui ne la proposent que tant qu'elle est allumée.

## Histoire

Jarvis a d'abord été des **cellules** : une grille de cases vivantes, angulaire, rayon 0, jusqu'au 23 octobre
(`.scratch/da-cellules/`). Le 23, un **bureau façon Windows XP et Messenger** (`references-xp.md`,
`recherche-hierarchie-mission.md`, `maquettes/`) : un projet par icône, les missions en contacts, les bulles, le
lecteur, la corbeille ; une peau moderne « Jarvis » dans les réglages le 24. Le 25, **une journée** : une direction
Windows 10 sombre et « finesse », puis « un seul système » façon Vercel AI, puis la décision 028 (la file, la carte,
les tuiles) et sa première tranche — tout reverté le soir (« absolument pas satisfait », « mélange foireux », « la
directive n'était pas la bonne »). Le soir même, un cadrage en entretien, une veille en 29 vraies captures, trois
directions, et Theo a choisi **« Toile grise, un accent »** : six tranches sur `feat/toile-grise`, une par écran, ce
document réécrit à blanc à la fin. Les décisions renversées et l'historique git gardent le reste.
