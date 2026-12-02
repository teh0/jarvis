# Le langage visuel de Jarvis

26 octobre 2026. Ce document fixe la forme de Jarvis : **la peau du 22 octobre, posée sur le bureau OS**. Theo,
ce jour-là : « je voudrais qu'on reparte de la belle UI que j'avais faite à l'époque pour jarvis (avant l'idée de
faire du windows xp). Elle était trop belle. Mais l'appliquer avec cette nouvelle idée de bureau OS » ; « il faut
vraiment qu'on ait le même design ». Ce qui est écrit ici existe dans le code, et rien d'autre. Les numéros entre
crochets renvoient aux sources de [la recherche](../recherche/ux-outils-dev.md).

Le code vit dans `apps/atelier/src/renderer/src/index.css` (l'échelle, les surfaces, les tons d'état, les phases,
les trois pas d'espace, `--radius: 0`), `jarvis.css` (les jetons du bureau sous `[data-os='jarvis']` : sols,
fenêtres, filets, encres, boutons, barre, la texture de cases), `bureau.css` (les règles communes du bureau),
`components/` rangé par ce que montre l'écran (`ui/` le kit et les pièces communes : états, faits, icônes, toast ;
`content/` la prose, le code, ce que l'IA dessine ; `shell/`, `conversation/`, `mission/`, `project/`, `settings/`,
`setup/`, `question/`)
et `src/shared/format.ts` (les formats). **La page Système** (menu Jarvis › Système) joue chaque pièce avec les
vrais composants sur un échantillon ; une pièce neuve y vient d'abord.

**En une phrase** : un fond neutre et dense ; la couleur ne sert qu'à dire un état, et toujours avec un signe et
un mot ; tout ce qui vient de la machine s'écrit en mono ; angles droits ; Martian Mono pour les titres qui
donnent le ton ; des cases.

La structure — un bureau, des fenêtres libres, une barre en bas, la conversation, la mission, le projet — reste
celle de l'OS ; seule la peau change. Un thème ne change que l'habillage, jamais la disposition.

## Ce qui tient tout

- **Angles droits, partout.** Tous les rayons valent 0 (`--radius`, `--radius-*`, `--bureau-r-*`) : une fenêtre,
  un menu, un bouton, une carte, un champ, une touche, le carré d'un projet. Seul `rounded-full` reste rond : le
  point d'un état, un disque. Theo, 2026-10-16 : « unifier les angles, des composants angulaires », comme les
  cellules.
- **Quatre fonds, un rôle chacun** (« Surfaces ») : le sol, le cadre, le travail, ce qui flotte. On n'écrit pas
  un gris à la main dans un conteneur.
- **La couleur dit un état, rien d'autre** — et deux fois au plus par écran : là où l'on lit, là où l'on agit.
  L'ambre est le seul ton qui crie, pour ce qui t'attend.
- **Le mono porte un fait de la machine**, jamais une phrase. **Martian Mono porte un titre qui donne le ton**,
  jamais un texte courant.
- **Trois encres** : forte (`--bureau-ink-strong`, `#ececef`) pour un titre et ce qu'on lit d'abord ; l'encre
  (`--bureau-ink`, `oklch(0.87 0 0)`) pour le texte — l'encre de lecture, ni le blanc qui fatigue ni un gris qui
  s'efface ; douce (`--bureau-ink-muted`, `#93939c`) pour les faits, les heures, les amorces. La pâle
  (`--bureau-ink-faint`, `#63636c`) seulement pour un désactivé, un indice, un texte d'exemple. **Un titre n'est
  jamais gris.**
- **Trois pas d'espace** (`--spacing-inline` 8, `-row` 12, `-section` 32) : dans une ligne, entre deux lignes,
  entre deux sections. Un titre est collé à ce qu'il nomme et loin de ce qui le précède ; une marge ne s'ajoute
  jamais à celle de son parent.
- **Un état, dit une fois, là où il est possédé.** La tête d'une mission dit « T'attend » ; sa ligne dans la
  fenêtre du projet est sur le fond ambre ; son onglet dans la barre a sa ligne ambre ; son carré sur le bureau
  compte. Jamais deux fois dans la même fenêtre.
- **La structure se sent, elle ne se voit pas** : un filet de 1 px ou une nuance de fond [2] ; une ombre
  seulement sous ce qui flotte.
- **Une seule chose bouge par écran**, et seulement quand quelque chose tourne. Une scène (« Les scènes ») bouge à son
  entrée et sous le pointeur, puis se tait. Rien sous `prefers-reduced-motion`.
- **shadcn pour le comportement, nos jetons pour l'habit.** On ne réécrit pas un composant ; on lui donne les
  valeurs du bureau. Sur-mesure seulement sans équivalent (la fenêtre, la colonne, la jauge).

## Couleur

**Neutres.** Des gris sans teinte (chroma 0, en `oklch`), sans bleu, pour les fonds, les filets et le texte
[1][2]. Sombre seul en v1 sur le bureau ; les tokens de `index.css` gardent leurs deux thèmes, et `color-scheme`
est posé [12][32].

**Le bouton principal est neutre** : plein à l'encre forte (`--bureau-bouton-principal`, `#ececef`), ses mots
sombres (`#18181b`), comme chez Vercel et Linear. Un seul par écran. Les autres boutons sont **du verre** : un
fond blanc à 3 % (`--bureau-bouton`), un filet de 1 px — le sol se devine au travers — ou nus (ghost). Le violet
est retiré : il disait « IA », il ne disait pas un état [8]. Le bleu reste au focus (`--ring`,
`--bureau-focus`), aux liens (`--bureau-lien`, `#6cb0ff`) et à ce qui tourne.

**Cinq tons d'état, un sens chacun** (rôles fonctionnels de Primer [8][12]) :

| Ton | Jeton | Sens | Exemple |
|---|---|---|---|
| neutre | `--state-neutral` (`#7d7d87`) | rien ne bouge : à faire, en attente, arrêté, terminé | à faire |
| actif | `--state-active` (`#4493f8`) | ça travaille, ou c'est sélectionné (focus) | au travail |
| attention | `--state-attention` (`#e3a008`) | **toi**, tu dois faire quelque chose | t'attend |
| succès | `--state-success` (`#3fb950`) | c'est prêt ou c'est réussi | à vérifier, fini |
| danger | `--state-danger` (`#f85149`) | ça a échoué | erreur, échoué |

Chaque ton a une variante `-text` (contraste 4,5:1) pour le mot qui l'accompagne ; le bureau a les mêmes valeurs
sous `--bureau-actif`, `--bureau-attention` (`-texte`, `-fond` : ambre à 12 %), `--bureau-succes`,
`--bureau-danger`. L'ambre est le seul ton qui crie, et il ne sert qu'à « t'attend » (Linear : ne pas réclamer
une attention qu'on n'a pas méritée [2]).

**Une couleur d'état crie à deux endroits au plus par écran : là où l'on lit l'état, et là où l'on agit.** Sur
BAS-1, une seule chose t'attendait et l'écran la disait sept fois en ambre. Quand tout clignote, plus rien
n'alerte. Donc, dans une fenêtre de mission : le mot « T'attend » dans sa tête (où l'on lit), la carte du ticket
sur le fond ambre avec son bouton (où l'on agit). Partout ailleurs — onglets, étapes, lignes du journal, colonne
— l'état est un **rappel** : même signe, même mot, en gris. Le rouge et le bleu suivent la même règle : en
couleur là où l'on décide, en neutre là où l'on rappelle. Un échec qui demande une décision (une PR refusée, un
lancement en panne) garde son rouge.

**Le diff, seule exception sémantique.** Le vert et le rouge d'un diff (`--diff-add-*`, `--diff-remove-*`,
`--bureau-diff-ajout-*`, `--bureau-diff-retrait-*`) ne disent pas un état de Jarvis : ils disent « ligne ajoutée »
et « ligne retirée », comme sur GitHub et Zed [22]. Toujours doublés du signe `+` ou `−`, sur un fond à 12 %.

**Les phases, seconde exception.** `--phase-plan`, `--phase-implement`, `--phase-review`, `--phase-demo` : violet,
sarcelle, mauve, olive, sourdes (chroma ≤ 0,09) et loin des cinq tons d'état. Elles disent « ce morceau-là
appartient à telle phase », toujours avec le nom de la phase à côté ou au survol. Elles ne servent pas à
distinguer des séries dans un graphique : elles échouent au contrôle daltonien.

**L'état d'une PR, troisième exception.** Sur la carte d'une PR dans le fil, son état est celui de GitHub, avec ses
couleurs (Theo, 2026-11-18) : ouverte en vert (`--success`), fusionnée en violet (`--pr-merged`, le seul rôle qui ne
dit qu'elle), fermée en rouge (`--danger`), brouillon en gris. Il ne dit pas un état de Jarvis mais celui du monde
dehors ; toujours avec son signe et son mot (« Fusionnée »).

**Jamais la couleur seule** [12][15][24][32] : un état s'affiche avec son signe (le point, l'icône de cases)
**et** son mot. Le signe seul n'est permis que dans une ligne dense dont le mot est lu juste à côté (une ligne
d'outil, une carte de ticket sous sa colonne) ; il garde alors son mot en info-bulle et pour les lecteurs
d'écran. Le type d'un ticket n'a pas de couleur : un bug n'est pas une erreur de l'outil (`TicketTypeLabel`,
`components/ui/ticket-type.tsx`).

## Surfaces

**La règle : quatre niveaux, un rôle chacun**, ceux du 22 octobre posés sur le bureau. Le sol presque noir ; le
corps d'une fenêtre nettement plus clair, pour qu'on y lise bien, et ses barres un cran plus sombres que lui pour
qu'elles s'en détachent (Theo, 2026-10-26 : « on distingue très mal le header des sections […] il faudrait que le
fond soit plus clair, même pour la lisibilité des textes »). Des pas réguliers
(≈ 0,02 à 0,03 de luminosité) : assez pour distinguer les zones, trop peu pour faire patchwork.

| Niveau | Jetons | Valeur | Sur le bureau |
|---|---|---|---|
| 0 le sol | `--surface-frame`, `--surface-stage`, `--bureau-scene` | `oklch(0.1 0 0)` | le sol du bureau, sous le logo en cellules ; le terminal d'une commande (`--bureau-console`) |
| 1 le travail | `--surface-work`, `--bureau-fenetre` | `oklch(0.21 0 0)` | une fenêtre : ce qu'on y lit ; la barre du bas ; un menu, un toast, un dialogue |
| 2 le cadre de la fenêtre | `--bureau-entete` (0,14), `--surface-panel`, `--bureau-panneau` (0,19) | `oklch(0.14 / 0.19 0 0)` | sa barre de titre, la ligne « En direct » et les têtes de ses colonnes (`PaneTitle`), sa bande d'en-tête, sa ligne de faits, une barre d'onglets |
| 3 ce qui se lève | `--surface-raised`, `--bureau-bubble`, `--bureau-liste-choisie` | `oklch(0.255 / 0.27 0 0)` | tes mots dans la conversation, la ligne choisie, l'onglet de la barre devant, ce qui flotte au-dessus d'une fenêtre |

- **Les creux** (`--bureau-creux`, `oklch(0.175 0 0)`) : un champ, une recherche, une touche (`--bureau-touche`),
  un bloc de code (`--bureau-bloc`, 0,25 pour se lire) — un cran sous la fenêtre.
- **Les filets** : 1 px en `--bureau-bord` (`oklch(0.28 0 0)`), choisi pour se voir contre les deux fonds qu'il
  sépare ; `--bureau-filet-fort` (0,28) sous des onglets, autour d'une jauge, autour de tes mots ;
  `--bureau-filet-pale` (0,18) pour un filet discret ; `--bureau-filet-focus` (0,4) pour un champ qui a le focus
  — le filet s'éclaircit, aucune couleur (Theo, 2026-10-25 : le contour bleu avait l'air d'un bug).
- **Les ombres, seulement sous ce qui flotte** : la fenêtre qui a le focus (`--bureau-ombre-fenetre`), un menu,
  un toast, un dialogue. Une fenêtre inactive, une carte, une ligne n'en ont pas.
- **Le survol** éclaire à blanc 4 % (`--bureau-survol`), une entrée de menu à 6 % (`--bureau-highlight`).
- **Mappés sur shadcn** : `--background` et `--card` valent le travail, `--sidebar` le cadre, `--popover` la
  surélévation. Les utilitaires sont `bg-surface-frame`, `bg-surface-work`, `bg-surface-panel`,
  `bg-surface-raised`, `bg-surface-stage`.
- **Une barre d'onglets est un cran en retrait du contenu qu'elle sert** : l'onglet actif prend le fond du contenu
  et son filet d'encre dessous ; il « sort » de la barre.
- **Texte** : l'encre et l'encre forte dépassent 13:1, l'encre douce 4,9:1 sur chaque niveau (AA).
- Les infobulles restent inversées (encre sur fond) : elles ne sont pas une surface de travail.

**D'où vient l'idée.** La hiérarchie de VS Code (barre d'activité, éditeur, panneau, widgets flottants ont chacun
leur couleur) et la refonte 2025 de Linear, qui met la barre latérale en retrait du contenu et retire le bleu de
ses gris [2]. Primer sépare de même les tokens neutres des tokens fonctionnels [8][12] : aucune surface ne touche
aux couleurs d'état.

## États : un vocabulaire fermé

Composants : `StateIcon` et `StateLabel` (`components/ui/state.tsx`), `Dot` (le point de 6 px des lignes
denses, `conversation/thread.tsx`). Un état qui n'est pas dans ces listes n'existe pas ; en ajouter un est une décision, pas
un détail d'écran (Sentry, Linear : chaque état a une condition testable [38][7]).

**Une mission** (`missionState`, `missionHeader.tsx`) — le mot de sa tête, de sa ligne, de son onglet :

| Mot | Ton | Condition |
|---|---|---|
| T'attend | attention | une question ouverte, ou un ticket qui attend ton test ou ton oui |
| Au travail | actif | un agent tourne, ou le cerveau réfléchit |
| En discussion | neutre | rien ne tourne : le cerveau attend que tu lui parles |
| En pause | neutre | mise en pause |
| Terminée | neutre | tous ses tickets livrés |

**Un ticket** — ce que *toi* tu as à faire, dans cet ordre fixe ([010](../decisions/010-deux-etats-par-ticket.md),
catégories ordonnées de Linear [5]) :

| État | Icône | Ton | Condition |
|---|---|---|---|
| À faire | la graine (une case) | neutre | pas de session |
| En cours | la ligne (trois cases) | actif | un agent travaille |
| T'attend | le « + » | attention | une question, ton test, ton oui |
| À vérifier | l'anneau | succès | son travail est fini, sa démo passée |

Livré ferme la liste.

**Une session, une étape, un agent** — calqué sur les six états de session de Linear [7] :

| État | Icône | Ton | Linear |
|---|---|---|---|
| En attente | la graine | neutre | `pending` |
| Actif | le planeur, vivant | actif | `active` |
| T'attend | le « + » | attention | `awaitingInput` |
| Erreur | le X | danger | `error` |
| Fini | le bloc plein | succès | `complete` |
| Arrêté | la diagonale | neutre | (arrêt demandé) |

Les icônes d'état sont des **cases sur une grille de 3 × 3** (14 px), dans le monde du jeu de la vie : une colonie
qui se remplit. Les cases éteintes restent à peine visibles. C'est la forme qui distingue, pour qu'on les lise
sans la couleur. **Seul « Actif » s'anime** : un planeur qui vit sur place, et à un seul endroit par écran — là
où le travail se fait (la ligne vivante, le point du journal) ; ailleurs il reste immobile (`StillMotion`). Pas
de halo ni de pulsation au repos (Geist [15], VS Code [16]).

## Typographie

**Figtree** pour l'interface et la lecture (`--font-sans`, embarquée ; Theo, 2026-10-28 : « J'aime beaucoup la
police D », plus chaleureuse que Geist, proche de la police de Discord), **Google Sans Code** pour la machine
(`--font-mono`), **Martian Mono** (`--font-display`) pour un grand chiffre, un identifiant, un chemin — jamais un
titre ni du texte courant. Pas de police en pixels : les cases sont dans les dessins, pas dans les lettres. L'échelle,
celle de Discord (2026-10-28), est dans `index.css` ; le garde-fou compte toute autre taille :

| Jeton | Taille / interligne | Usage |
|---|---|---|
| `text-xs` | 12 / 16 | secondaire : une heure, un identifiant, une étiquette sur une valeur, un compteur |
| `text-sm` | 14 / 18 | l'interface : lignes, boutons, menus, champs, le contenu d'une carte (par défaut) |
| `text-md` | 15 / 22 | ce qu'on lit longtemps : les messages d'une conversation, un nom d'auteur |
| `text-lg` | 18 / 24 | un grand chiffre en mots |
| `heading-sm` · `-md` · `-lg` · `-xl` | 14/18 · 16/20 · 18/24 · 22/28, à 600 | un titre : section, dialogue ou question, page |
| `heading-2xl` | 30/36, à 600 | le titre qui ouvre une scène : l'ajout d'un projet, le bonjour de l'accueil — nulle part ailleurs |

Les titres sont à 600 (500 en Martian Mono) ; le texte à 400 ; 500 aussi pour un nom, ce qui se clique, une étiquette. Le gras
pour un titre, jamais dans une phrase pour attirer l'œil. Pas de phrase d'accroche sous un titre [2] : une amorce
grise d'une ligne au plus. `cn` connaît ces jetons (`lib/cn.ts`). Pas d'« antialiased » : sur macOS il amincit le
texte clair sur sombre.

**Mono pour tout ce qui vient de la machine** : identifiant, branche, chemin, hash, commande, durée, compteur,
part, progression (`code 2/5`), `+n −m` [31]. Une ligne de faits sous un titre (`Facts`), jamais dans la prose ;
« depuis 2 j », « 2/5 livrés », « Vérifier la branche » sont des mots, en sans. Chiffres tabulaires partout où l'on
compare des nombres (`.font-mono`, `kbd`, `time` les ont d'office) [32].

## Densité

- **Des lignes sans filet dans une liste** : 36 px (40 dans le volet d'un outil, 44 quand une ligne porte deux
  lignes de texte, 28 pour une ligne d'outil dans la conversation). Le survol éclaire, la ligne choisie est sur
  la plaque de sélection, celle qui t'attend sur le fond ambre (la `Row` du kit, `rowStates` pour une ligne en grille).
- **Barres** : la barre de titre d'une fenêtre 44 px, une bande d'onglets 36 à 40 px, une ligne de faits 28 px, la
  barre du bas 44 px. Une seule ligne chacune.
- **Une colonne de fenêtre** : 200 px, des entrées de 36 px, texte `text-body`, icône 16 px.
- Espacements sur une grille de 4 px, rangés en trois pas (8, 12, 32) [29].
- **Rayons : 0.** Pas de carte flottante ni d'ombre pour séparer : un filet ou une nuance de fond [2].

## Cases vivantes

La direction artistique de Jarvis : des **cases carrées**, comme le jeu de la vie. L'équilibre voulu : l'effet
waouh *et* un outil qu'on garde ouvert toute la journée (Theo, 2026-10-16). Sur le bureau, **les cases vivent
sur le sol** :

- **le terrain vivant partout** (`Shade.tsx`, à plat, comme l'accueil du 22 octobre ; Theo, 2026-10-26 : « que Jarvis
  blanc soit parmi un amas de cellules partout sur le bureau, toutes les cellules doivent vivre ») : une cellule
  tous les 7 px (5,5 px dessinés, **carrée mais douce** : coins arrondis à 1,6 px et un bord flouté d'un demi-pixel,
  « pas avec autant de sharpness, une délimitation plus organique »), un terrain qui dérive lentement dans la pénombre, qui s'écarte sous la souris et
  bat quand un agent travaille ; jamais ambre, le bureau reste en noir et blanc ;
- **le logo de Jarvis dedans** (`logoCells.tsx` ; « juste le logo en blanc centré, composé de cellules qui pulsent
  très légèrement et qui mettent en valeur pleinement le logo pendant le pulse ») : au centre, à plat, ses cinq
  carrés sur la grille de 3 × 3, chacun 9 × 9 cellules **de la grille même du terrain**, blanches. Au repos à 26 % ;
  une pulsation lente part du centre, éclaire tout le logo (88 %) puis le laisse retomber, toutes les 4,8 s, toutes
  les 2,6 s quand un agent travaille. Pas de volume ; immobile sous `prefers-reduced-motion`.
- **une case dit un état ou reste au fond** : l'icône d'un état, une réglette découpée en cases, la marque de
  Jarvis — ou la texture, jamais derrière un texte à lire ;
- **en gris, à l'encre du texte** ; la couleur reste aux états ;
- **le vivant à un seul endroit par écran**, et seulement quand quelque chose tourne : la ligne vivante, le
  planeur d'un agent au travail ; au repos, rien ne bouge (et rien sous `prefers-reduced-motion`) ;
- carrées ne veut pas dire arrondies : pas de rayon sur une case.

**La marque** : les cinq cases du planeur sur la grille 3 × 3, à 90°. Elle vit sur le bouton « Jarvis » de la
barre et sur la ligne vivante, où ses cases s'allument tour à tour.

Inspirations (planche `.scratch/da-cellules/`) : Warp (une case = une tâche d'agent), monome, le calendrier de
GitHub, Conductor et Ghostty (le vivant à un endroit, le reste sobre).

## Icônes

Un seul jeu : **Carbon** (IBM, depuis le 2026-10-16) — des formes droites, techniques, de la même famille que les
cases. Un écran les prend dans `components/ui/icons.tsx`, jamais dans une bibliothèque : changer de jeu, c'est
ce seul fichier. 16 px dans une colonne, une barre, la zone de saisie ; 14 px devant un onglet texte et dans une
ligne dense ; 12 px dans les métadonnées ; dans l'encre du mot qu'elle accompagne. Une icône est neutre, sauf
l'icône d'état. Une icône complète un mot, elle ne le remplace pas (Primer [13]) ; moins d'icônes, plus petites
(Linear 2025 [2]). Elle vit là où elle porte un sens : le genre d'un outil dans un menu, l'écran d'une fenêtre
dans la barre, joindre et le Wizz dans la zone de saisie, un onglet texte, une entrée de colonne, la sorte d'une
ligne (une clé pour un secret, un livre pour une décision).

**Une autre exception, voulue** : **l'icône d'un fichier ou d'un dossier dans un arbre** est en couleur, celle du
Material Icon Theme de VS Code (Theo, 2026-11-18 : « plus d'icônes de dossier ou de fichier en fonction de
l'extension ») — le seul endroit où la couleur aide à s'y retrouver (« L'arbre des fichiers »). Elles servent aussi,
les mêmes, partout où le fil montre un fichier : un fichier joint, les fichiers d'un bilan. Nulle part ailleurs.

**Interdits** : les emojis dans l'interface (VS Code, Primer [14][28]), les étincelles et `Sparkles`, les
dégradés, tout ce qui signale « IA » plutôt qu'un état [8].

**Une exception, voulue** : **un emoji par rôle d'agent**, dans le journal d'une mission et devant un agent dans
la conversation (`agentEmoji`, `components/mission/agentEmoji.ts` : 🧠 cerveau, 🧭 planner, 🛠️ implementer, 🧱
builder, 🔍 reviewer, 🎬 demo, 🚀 release, 📚 researcher, 🤖 sinon). Theo l'a demandé le 26 octobre : le rôle se
reconnaît d'un coup d'œil dans un fil mêlé. Il ne dit pas un état et ne sert nulle part ailleurs.

## Le bureau

- **Le sol** (`Desktop.tsx`, `Shade.tsx`, `logoCells.tsx`) : `--bureau-scene`, presque noir, le terrain de cellules
  vivantes partout et le logo de Jarvis blanc au centre (« Cases vivantes »). Calme : Jarvis reste ouvert des heures. Pas de fond d'écran à choisir.
- **Les widgets** (`widgetFrame.tsx`, `weekWidget.tsx`, `tokensWidget.tsx` ; Theo, 2026-10-26 : « appliquer un certain
  niveau de transparence, il ne faut pas qu'ils prennent trop d'attention », « pouvoir les placer comme on veut ») :
  **au verre** — la surface de la fenêtre à 45 %, un flou de 6 px, un filet adouci, jamais assombris (« je ne veux pas
  que tu les obscurcisses ») —, 320 px de large, une tête de 36 px (icône, nom à 600, amorce grise) qui sert de
  poignée : on les **pose où l'on veut** sur le bureau, sur un pas de 8 px, gardés dans le bureau, leur place
  retenue ; jamais déplacés, ils s'empilent en haut à droite. Un clic sur la tête n'est pas un déplacement (4 px).
- **« En cours »** : ce qui vit, tous les projets — les missions pas finies, ce qui t'attend d'abord avec sa raison
  en ambre (une question, à tester, une livraison à valider), puis ce qui travaille en bleu, puis ce qui se
  discute —, et les discussions ouvertes ; une ligne chacune avec le carré du projet, un clic ouvre sa fenêtre.
- **« Cette semaine »** : le récap de l'activité — deux grands chiffres en Martian Mono sous leur icône (tickets
  livrés en sept jours, heures de travail), les derniers livrés avec le carré de leur projet, et quand j'ai
  travaillé, une case par heure sur sept jours (l'heure en cours respire), comme l'accueil du 22 octobre.
- **« Consommation »** (`tokensWidget.tsx` ; Theo, 2026-10-26 : « un graph de notre consommation de tokens
  en fonction du temps, les 7 derniers jours », « plutôt en forme de graph que des barres ») : 
  le total de la semaine en Martian Mono, puis **une courbe** sur sept jours — un trait fin blanc à 70 %, une aire
  très pâle dessous, deux repères discrets, un petit carré par jour (celui d'aujourd'hui blanc plein), le chiffre
  du jour au survol —, l'initiale de chaque jour dessous. « Voir le détail → » ouvre la page « Consommation », qui
  n'est pas encore faite et le dit. Les tokens comptés comme le total d'une session : entrée, écritures de cache et
  sortie, sans les relectures de cache, sous-agents compris (`home.ts`, `tokensOf`). Pas d'autre widget sans un
  vrai besoin.
- **Un projet, un carré** (`projectSquare.tsx`, `.project-square`) : 48 px, à angles droits (Theo, le 26 octobre,
  sur les 64 px : « très gros, très grossiers »), un filet de 1 px (`--bureau-carre-bord`), la surface de la
  fenêtre, son image dedans sinon son initiale en mono ; son nom en encre forte, `text-body` à 500, dessous, sur
  une colonne de 80 px (`DESKTOP_ICON`, `DESKTOP_LABEL`) ; sélectionné, sur la surface levée. Sous le pointeur
  son filet s'éclaircit. Ce qui t'attend y est compté une fois, en ambre, sur son coin (`.count-pill`).
  Double-clic : sa fenêtre. « Ajouter un projet » est un carré comme les autres, en pointillés avec le +. Le même
  carré sert dans le menu de la barre, dans un toast, dans la vue d'ensemble.
- **La corbeille** (`shell/trash.tsx`) : un carré avec un bac dessiné, gris quand elle est vide, en encre quand un
  dossier peut partir (une mission finie, un ticket livré, une mise en place faite : `purge.ts`). Sa fenêtre : une
  barre de 44 px où chaque geste a son icône (Vider la corbeille au verre, Supprimer, Ouvrir dans le Finder), des
  lignes de 40 px sur les états de ligne du kit (ce que c'était à 500, le projet, la taille en mono, l'état en un mot — ambre
  seulement pour ce qui garde du travail non commité, qui ne se coche pas) ; vide : la composition centrée ; les
  faits au pied. Supprimer demande d'abord.
- **Le clic droit sur le bureau** : ajouter un projet, F3, ⌘D, la cascade, les réglages.
- **La barre** (44 px, `BAR`, la surface de la fenêtre, un filet dessus, 10 px entre chaque zone), de gauche à
  droite :
  - le bouton **« Jarvis »** avec sa marque à 18 px et son menu (`menu.tsx` : 320 px, s'élargit jusqu'à 360, sa
    tête — la marque, « Jarvis », la version en mono —, puis Projets avec leur carré à 20 px, ce qui t'attend en
    ambre et un « + » sous le pointeur, Missions en cours, Outils, Fenêtres, Système ; une icône Carbon par
    ligne, le raccourci sur une touche, les petits titres de groupe en sans à 500 gris (`MENU_LABEL`)) ;
  - **un onglet par fenêtre ouverte** (`TaskButton`, 34 px) : son icône à 16 px (le carré du projet, sinon
    l'icône Carbon de l'écran, un globe pour une page), son nom en gris. Celui qui est devant : sur la surface
    levée (`--bureau-tache-active`), son filet, son nom en encre forte à 500 ; les autres plats ; survol en
    120 ms. Au pied, **une ligne de 2 px** dit une fois ce qu'il tient : bleue, sa session tourne ; ambre qui
    respire (2,4 s), ça t'attend — tant que tu n'as pas regardé. Survol : l'aperçu de la fenêtre en carte ; clic
    droit : sa jump list (les missions en cours d'un projet, « Nouvelle mission », le projet d'une mission,
    réduire, fermer) ;
  - **les bureaux** : une touche par bureau (`.bureau-touche`), un point sous celles qui ont des fenêtres, « + »
    jusqu'à quatre ;
  - **le lecteur** (`shell/player.tsx`) : un disque de 22 px (rond : c'est un disque), un trou au centre, la
    pochette dessus quand Spotify la donne ; un tour en quatre secondes pendant la lecture, arrêté sur place en
    pause ; le titre en encre et l'artiste en gris sur 160 px, coupés par des points de suspension ; lecture/pause
    et suivant ; un clic sur les mots ramène Spotify. Rien quand rien ne joue ;
  - **la zone** : la cloche à 16 px (le carillon pour ce qui se met à t'attendre, coupé ou non), **la jauge de
    l'IA**, l'heure en mono ; puis la bande fine « Afficher le bureau ».
- **La jauge de l'IA** (`aiGauge.tsx`, `.bureau-jauge`) : un creux de 28 × 10 px au filet fort, rempli depuis la
  gauche de ce qui reste de la semaine du forfait Claude ; à l'encre, ambre sous 20 %, rouge sous 5 % ; le
  pourcentage en mono à côté. Au survol, une carte détaille chaque fenêtre du forfait (les cinq heures, la
  semaine, un modèle) avec ce qui est consommé et quand ça repart ; son titre nomme le forfait. Sans forfait
  connu : le creux seul, en pointillés à 12 %, et la carte dit pourquoi — un état vide se lit comme un état, pas
  comme une case cassée. Le jeton du compte a expiré : les pointillés en ambre (`--bureau-jauge-expire`), et la
  carte dit de qui, depuis quand, et la commande qui le rafraîchit (`CLAUDE_CONFIG_DIR=… claude`) en mono, copiée
  d'un clic ; Jarvis ne rafraîchit jamais un jeton lui-même. Relue toutes les trente secondes, et tout de suite
  quand le compte change dans les Réglages.
- **Le toast** (`toast.tsx`, `.bureau-toast`) : une carte de 360 px, 14 px d'air en bas à droite, au-dessus de la
  barre — le carré du projet à 28 px (sinon la marque), le verbe en encre forte, une ligne grise (deux au plus),
  le ×, un rail de 2 px dans la couleur de son état (ambre pour ce qui t'attend, vert pour ce qui est fait, rien
  pour un mot) ; un filet, l'ombre de ce qui flotte, glisse en 160 ms, reste quelques secondes ; un clic n'importe
  où fait ce qu'il dit. Un seul carillon, pour ce qui se met à t'attendre ; jamais pour ce qui attendait déjà à
  l'ouverture. Pas de centre de notifications.
- **La vue d'ensemble** (F3) et **le panneau ⌃Tab** (`windowCard.tsx`) : chaque fenêtre en carte sur la surface
  du cadre, 12 px d'air — le carré du projet à 28 px (la marque pour celles de Jarvis), le titre de la fenêtre à
  500 en encre forte, son projet en gris et l'état d'une mission en un mot avec son point. Le ⌃Tab est un panneau
  centré comme un menu, la carte choisie sur la surface levée avec un filet fort ; en F3 les cartes flottent sur
  une ombre, à 16 px d'écart.

## Les fenêtres

Le fenêtrage est une fondation écrite et testée (`windows.ts` ; Theo, 2026-10-25 : « la gestion des fenêtres dans
un OS, c'est la base ») ; la fenêtre se dessine depuis ses règles (`window.tsx`, sur react-rnd).

**Le chrome.** Une fenêtre au fond du travail (`--bureau-fenetre`), à angles droits, un filet de 1 px autour ;
**l'ombre à celle qui a le focus seule**. Une barre de titre de 44 px sur la surface du cadre, le titre en
`text-reading` 500 : gris, en encre forte sur la fenêtre qui a le focus. **La barre est au verre** comme les widgets (« applique les niveaux de transparence aux fenêtres, au moins leurs
headers ») : la surface des barres à 72 % sur un flou de 14 px, les 44 px du haut de la fenêtre laissés clairs
(`--bureau-verre`) pour que le sol vivant s'y devine. **La barre porte l'identité** de ce que
la fenêtre montre (`TitleSlot` : le carré du projet, son nom, « › » et l'identifiant en mono —
`larder › LAR-M3`) à la place du titre texte ; la bande d'en-tête dessous ne la répète pas (« on stack un peu
trop »). **À gauche, comme sur le Mac** (Theo, 2026-10-26 : « je bug trop de voir les boutons tout à droite alors que
je suis sur Mac »), **trois glyphes fins** dans l'ordre du Mac (×, −, +), devant l'identité, dans des boutons de 32 px en encre douce, plus clairs sous le
pointeur, le × sur un fond rouge léger, pâles sur une fenêtre inactive ; chacun dit son geste et sa touche en
info-bulle. Pas de feux colorés : ils doublaient ceux du Mac juste au-dessus (« ça fait ton sur ton »).
Double-clic sur la barre : agrandir ou restaurer ; clic droit : le menu de la fenêtre (réduire ⌘M, fermer ⌘W,
envoyer sur un bureau).

Sous la barre, selon la fenêtre : une **bande d'en-tête** (`WindowBand` : un titre à 600 en encre forte,
ce qui se tient à sa droite, une ligne de faits ou une amorce grise dessous) ou une **ligne de faits** de 28 px ;
puis une **colonne** (`WindowColumn`, 200 px sur la surface du cadre, un filet à droite : des entrées de 36 px, un
mot avec son icône Carbon de 16 px dans la même encre, l'entrée choisie sur la surface levée en encre forte à 500,
un compte sur une touche, un petit titre en sans à 500 gris par groupe, ↑↓ et Entrée) et **la page**, au fond du
travail.

**Un dialogue** est une petite fenêtre : le même filet, à angles droits, 16 à 20 px d'air, l'ombre de ce qui
flotte, son titre en `text-heading` avec l'icône de ce qu'il demande, au plus une ligne grise dessous, ses champs
de 36 px sur un creux sous une étiquette à 500, ses boutons de 32 px au pied avec leur raccourci — `Esc` pour
renoncer, `⌘↵` pour valider (`components/ui/dialog.tsx`, marche depuis un champ). Le bouton de validation
est plein à l'encre ; il n'est rouge (`--bureau-bouton-danger`) que si l'action détruit. Le voile, `--bureau-voile`,
noir à 50 %.

**Les cinq règles** (`windows.ts`) :

1. **La zone de travail.** Une fenêtre vit entre la bande du haut (36 px, celle des boutons du Mac : elle déplace
   la fenêtre de l'app, rien d'autre n'y est cliquable) et la barre : jamais dessous, jamais hors de l'écran. Sa
   barre de titre reste toujours atteignable (`clampPlace`). Jamais sous 280 × 220 px.
2. **Normale ou ancrée.** Une fenêtre est à sa place à elle, ou ancrée : tout l'espace, une moitié, un quart
   (`frameOf`). Ancrée, elle garde sa place pour y revenir ; la glisser la décroche à sa taille, sous le pointeur
   (`releasedPlace`) ; la redimensionner la décroche aussi.
3. **L'ancrage au glisser, décidé par le pointeur.** À 24 px d'un côté, la moitié ; du haut, tout ; d'un coin, le
   quart ; du bas seul, rien — la barre n'est jamais couverte (`snapFor`). Un aperçu (`.bureau-aimant` : un filet
   de 1 px `--state-active`, un fond bleu à 12 %, 120 ms) montre la zone avant qu'on lâche.
4. **La mémoire des places.** Chaque fenêtre ouverte, sa place et son ancrage reviennent au prochain lancement ;
   pas son état réduit. Une fenêtre fermée garde sa place dans un carnet (`jarvis.bureau.places`, 200 entrées) et
   rouvre là, ancrée si elle l'était, ramenée dans l'écran ; une fenêtre ouverte pour la première fois prend la
   place qu'on lui offre.
5. **Le clavier fait le tour de la pile** (`cycled`) : la suivante vient devant, celle de devant passe derrière.
   Une fenêtre amenée devant par le clavier (⌘`, ⌃Tab) montre un filet de 1 px (`.bureau-focus-clavier`,
   `--bureau-filet-focus`) pendant 600 ms, le temps que l'œil la trouve ; jamais au clic.

Et : **une fenêtre par chose** (rouvrir un projet ramène sa fenêtre devant) ; **quatre bureaux** au plus, comme
les Spaces, ⌃1…⌃4 ; **⌘D** réduit tout puis ramène tout.

## Les icônes illustrées

`components/design/illustrations.tsx`, de la main de la corbeille (`shell/trash.tsx`) — Theo, 2026-10-26 : « des icônes dans
cette DA, qui remplaceraient certains Carbon ». Un corps sombre éclairé de la gauche, du métal clair, du papier blanc,
**une seule touche ambre**, un filet noir à 45 %, une ombre douce dessous ; dessinées sur 48 × 48 en grandes formes pour
se lire encore à 22 px. **Elles disent un lieu ou une chose, jamais une action** : le bureau, la colonne d'un projet
(Aperçu, Missions, Discussions, Fondation, Mémoire, Figma, Secrets, MCP, à 22 px), une tête de page, un écran vide.
Les boutons, menus, lignes et barres gardent Carbon : deux vocabulaires, chacun à sa place, jamais dans la même ligne.

## Les scènes

Les pages qui ouvrent quelque chose — l'ajout d'un projet, l'accueil, la bienvenue — sont des **scènes** (`ui/scene.tsx`,
`ui/scene.css` ; Theo, 2026-11-18, sur l'ajout d'un projet : « ça donne envie d'appliquer cette DA de partout »,
« j'aime bien le fond en canvas avec les points et l'anim de fond au passage de la souris »). **La vie vient du
mouvement, pas des couleurs** : une seule touche d'accent, sobre ; une animation dit quelque chose, jamais un décor.
Une seule pièce, jamais recopiée :

- **le sol** (`Scene`) : une trame de points pâles tous les 22 px, éclairée d'en haut et qui s'efface vers les bords, une
  lumière douce posée au-dessus de la mascotte ; **une grande lumière pâle suit le pointeur** ; les yeux de la mascotte
  (`scene-mascot`, la marque de Jarvis) le regardent, un pixel et demi au plus. Rien ne tourne au repos : la lumière ne
  bouge qu'avec le pointeur ;
- **l'entrée**, en moins d'une seconde : le sol apparaît, la mascotte aussi, ses yeux glissent vers toi ; le titre
  s'écrit lettre à lettre (`SceneTitle`, `heading-2xl`) ; l'amorce vient quand il est écrit (`scene-lead`) ; puis les
  blocs montent l'un après l'autre, 80 ms d'écart (`scene-rise`, `SceneBlock`). Un bloc coupé par le bas de la page
  attend qu'on y descende, et vient alors tout de suite : ce qui se dessine dedans se voit se dessiner ;
- **la carte vivante** (`LiveCard`, `useCardLight`, `scene-card`) : un clic l'ouvre ; sous le pointeur ou le focus du
  clavier, elle monte de 4 px, une lumière la suit dedans, son filet s'éclaire près de lui, elle penche de 5° au plus
  vers lui, la flèche vient (`scene-go`) ; **à plat** dans une pile (`data-flat`, les choix d'une question), seulement
  sa lumière et son filet, sans pencher ni monter ;
- **la carte qui grandit** (`growCard`) : la carte choisie a un double qui grandit jusqu'à remplir la page et finit en
  son sol ; la page suivante en sort sans couture (`scene-arrive-page`) ; on revient en arrière en glissant depuis la
  gauche (`scene-back-page`) ;
- **le fil des pages** (`SceneTrail`) : quand une scène a plusieurs pages, un point par page en haut (● ━ ○), la page en
  cours étirée en encre forte, les faites grises, celles à venir creuses, son nom à côté en `text-xs` pâle ; une page
  qu'on peut rejoindre est un clic. Le même pour l'ajout d'un projet et la bienvenue ;
- **ce qui se dessine en venant** (`appear` sur `ProgressRing` et `AreaChart`, `ui/appear.css`) : la part d'un anneau
  se remplit depuis rien ; la courbe d'un graphe se trace de gauche à droite, chaque point du jour quand elle l'atteint,
  le nombre de tickets livrés juste après, l'aire en dernier. Ils partent avec leur bloc.
- **l'état vide qui invite** (`EmptyState` avec `art`, `ui/emptyArt.tsx`, `ui/emptyArt.css`) : là où rien ne s'est
  encore passé, un petit dessin de ce qui s'y passera, sur un carré de la trame de points — une bulle où l'on écrit puis
  où je réponds (pas de discussion), une discussion d'où tombent des tickets (pas de mission, pas de ticket), un tableau
  qui s'assemble (un livrable de design vide), un téléphone dont les écrans sont capturés (le Catalogue vide), une
  branche qui pousse (aucun worktree, aucun dépôt), une loupe qui passe (aucun résultat), un graphique gardé dans la
  galerie, un colis d'étape en étape (aucune livraison), une page qui s'ouvre (le navigateur), une feuille qui s'écrit
  ou un plan qui se coche, un dossier rangé. Il raconte une fois en venant et de nouveau sous le pointeur, puis se tait
  sur son moment parlant — celui qu'on voit sous mouvement réduit ; une seule touche d'accent. Dessous, une phrase
  courte et, quand une action existe, son bouton. Une liste dense d'une page de travail (réglages, panneaux d'une
  mission) garde sa ligne grise (`inline`).

Transformations, opacité et tracés seulement, 60 images par seconde. Sous `prefers-reduced-motion` : ni entrée, ni
lumière qui suit, ni inclinaison ; tout est là, entier et immobile.

## L'accueil

`shell/homeScene.tsx`, `homeBlocks.tsx`, `homeSay.ts` : la page hors de tout projet, une scène (Theo, 2026-11-18).
**En tête**, au centre : la mascotte à 56 px, qui travaille quand je travaille ; « Bonjour Theo » qui s'écrit
(« Bonsoir », « Bonne nuit » selon l'heure) ; **le jour en une phrase**, à la première personne, tirée des mêmes faits
que le reste — « 2 choses t'attendent, je travaille sur 3 autres. », « Rien ne t'attend, je travaille sur une
chose. », « Rien ne t'attend. Par quoi on commence ? », sans projet « Ajoute un premier projet, je m'occupe du
reste. » ; jamais un zéro. **Puis les blocs**, dans cet ordre : **ce qui t'attend**, une carte vivante par chose — le
carré du projet et son nom, ce que c'est, une ligne grise de pourquoi, au pied le verbe (« Tester », « Répondre »,
« Dire oui à la prod ») et son point ambre, la seule couleur, là où l'on agit ; deux par ligne, trois au-delà de deux ;
**les missions en cours**, une ligne chacune comme dans la colonne, son anneau de tickets livrés qui se remplit ; **les
14 derniers jours**, la courbe des tokens qui se trace, les jours qui ont livré marqués, à côté de l'anneau du forfait
de la semaine qui se remplit ; **tes projets**, une carte vivante par projet qui a bougé en quatorze jours (un ou deux
faits en mots, le premier en ambre si quelque chose y attend), puis « Ajouter un projet », en pointillés, qui ouvre la
scène de l'ajout. **Un jour calme** — rien n'attend, aucune mission — garde la scène : la phrase qui demande par quoi
commencer, tes projets d'abord (tous, « Ouvrir le projet »), puis le forfait seul sur une ligne ; une page courte se
tient au milieu, comme celle de l'ajout. Ce qui t'attend arrive pendant que tu regardes : sa carte monte à son tour.

## La bienvenue

`onboarding/` (`onboarding.tsx`, `ends.tsx`, `marks.tsx`, une page par étape, `onboarding.css` ; les étapes et leurs
règles dans `shared/onboarding.ts`) : le premier lancement, **une seule scène** d'un bord à l'autre (Theo, 2026-11-18 :
« ça peut très bien s'appliquer sur le tunnel du début »). En haut, au milieu de la bande qui déplace la fenêtre, **le fil
des huit étapes** ; un clic va à n'importe laquelle. **Le premier moment** : je dors au milieu du noir, les yeux fermés en
un trait ; une lumière douce s'allume derrière moi, mes yeux s'ouvrent, clignent une fois, se tournent vers toi, puis
suivent le pointeur ; « Bienvenue dans Jarvis » s'écrit, ce que je fais en une phrase, « Commencer ». **Chaque étape**
est une page au centre : mon visage (relié par une ligne pointillée à la marque du service quand c'en est un — la ligne
se trace quand il est connecté), le titre qui s'écrit, une amorce, puis ce qu'elle tient ; au pied, à gauche « ↩
Suivant · esc Plus tard », à droite « Précédent » et « Suivant » plein quand l'étape est faite, sinon « Plus tard ».

- **Les outils** : un panneau, une ligne par outil avec sa marque d'une seule encre ; éteintes pendant que je cherche, une
  lumière passe dessus ; puis **chacune s'allume à son tour** (220 ms d'écart), sa version en mono et sa coche qui se
  trace ; il en manque un : « Absent » en ambre et la commande qui l'installe, à copier, puis « Revérifier ».
- **Claude, GitHub, Figma** : **un compte, une carte vivante** — sa photo ou son initiale, son nom, une ligne grise, où il
  en est à droite. **Elle se retourne à chaque réponse** (`AccountCard`, depuis son bord haut) : « Je regarde ton
  compte… » le temps que je lise, puis « Connecté » et sa coche, ou « Déconnecté » en ambre avec, sous un filet, de quoi
  s'y mettre (« Se connecter », le code GitHub à coller, les trois pas du jeton Figma).
- **Les outils MCP** : Context7 sur une carte vivante, « Recommandé », son interrupteur ; les autres serveurs déjà là,
  une carte chacun.
- **Tes projets** : les dossiers où je cherche en pastilles côte à côte, « Ajouter un dossier… », puis les dépôts trouvés
  qui arrivent l'un après l'autre en cartes, deux par ligne, le compte au-dessus.
- **C'est prêt** : ma lumière se rallume ; les six étapes en cases qui **s'allument l'une après l'autre**, la coche de ce
  qui est en place, « Plus tard » pour le reste ; puis la seule chose qui reste, « Ajouter ton premier projet », une
  carte vivante qui **grandit** jusqu'à remplir la page et ouvre la scène de l'ajout. « Plus tard » : la scène s'efface
  dans l'accueil.

Une page en avant monte, son titre s'écrit ; en arrière, elle glisse depuis la gauche, entière. ↩ avance, Échap remet
l'étape à plus tard (jamais la première). Sous `prefers-reduced-motion`, tout est là, immobile.

## L'aperçu d'un projet

`project/overview.tsx`, la page sur laquelle s'ouvre la fenêtre d'un projet (Theo, 2026-11-17 : « plus alléchante »,
et démarrer une conversation directement depuis elle) : **qui il est**, aéré — son carré à 48 px, son nom, ce qu'il
est en une phrase lue dans son README, son dépôt, ses liens et ses stacks en petites étiquettes ; à droite, en icônes
discrètes avec leur info-bulle, ce qu'on ouvre d'ici (le Finder, la prod, le simulateur) — ; **la zone de saisie des
discussions**, la même (fichiers, images, `@` commandes), « Qu'est-ce qu'on fait sur … ? » : envoyer ouvre une nouvelle
discussion sur ces mots (`overviewStart.tsx`) ; dessous quatre façons d'entrer — `@design` et `@mission` s'écrivent
dans la zone, « Corriger un bug » l'ouvre sur « Il y a un bug : », « Faire le point » envoie tout de suite ; **ce qui
t'attend**, une carte par chose, le verbe (« Répondre », « Tester », « Valider ») et son point ambre ; **reprendre** —
les missions en cours puis les dernières discussions, les lignes de leurs listes — à côté du **dépôt** en quatre
lignes : la branche, le dernier commit (son sujet seul sur une ligne, le message entier en info-bulle), la dernière
livraison et ce qui est en route, les 14 jours en une ligne (une barre par jour, les chiffres, la comparaison au
survol) ; quand `main` est en retard sur GitHub, une ligne discrète de plus, « 10 commits sur GitHub à récupérer », et
« Mettre à jour », qui le dit dans une notification. Vide, il garde la zone de saisie en tête et dit en quelques mots ce qui manque (« Reprendre » vide : l'état
qui invite, la bulle). **C'est une scène** (Theo, 2026-11-18) : la trame et la lumière derrière sa tête seulement ; en
moins d'une seconde, son carré apparaît, son nom vient, la phrase du README s'écrit (en 0,6 s quelle que soit sa
longueur), la zone de saisie monte, puis les blocs ; ce qui t'attend en cartes vivantes, les mêmes que l'accueil sans
la ligne du projet ; les lignes de « Reprendre » glissent de 3 px sous le pointeur, l'anneau des missions se remplit ;
les barres des 14 jours poussent depuis leur pied, un jour après l'autre.

## Le Catalogue

`catalogue/` (`catalogueView.tsx`, `storeCards.tsx`, `catalogueParts.tsx`, `analysisView.tsx`, `gridSection.tsx`,
`catalogue.css`) : les apps analysées par le studio, rangées comme un store (Theo, 2026-11-18 : la même DA, la vie par
le mouvement). **La vitrine est une scène** : la trame et la lumière derrière sa tête seulement ; « Ce que font les autres
apps » s'écrit, l'amorce vient, puis les segments et les filtres, puis les étagères montent l'une après l'autre. Une
capture de paywall ou d'onboarding est une **carte vivante** : sous le pointeur ou le focus du clavier, n'importe où sur
la carte, la capture monte, sa lumière la suit, elle penche à peine ; une app est une carte vivante, sa flèche vient.
**Les étagères glissent** (`Rail`) : défilement doux, les cartes se calent sur leur bord, le côté qui a une suite
s'estompe, et sous le pointeur une flèche ronde de chaque côté qui en a une tourne presque une page. Le changement de
segment fait **glisser la plaque** d'un onglet au suivant (`Tabs glide`) et la page arrive (`scene-arrive-page`) ; une
pastille de filtre répond doucement, cède un peu sous le clic, son icône s'allume quand elle est prise. **La page d'une
app se lit** : ni trame ni entrée qui la retient ; en moins d'une demi-seconde son icône apparaît, son nom vient, puis
ses faits l'un après l'autre ; les bandes de captures glissent comme les étagères, une capture monte sous le pointeur ;
le résumé d'une grille en trois cartes calmes côte à côte quand la colonne le permet, la capture de tête tenue à côté
de ses champs.

## La page Design

`canvas/deliverableIndex.tsx`, `indexCard.tsx`, `deliverableArt.tsx`, `designIndex.css` : l'index des livrables de design
d'un projet, **une scène** (Theo, 2026-11-18 : la vie vient du mouvement, pas des couleurs). La trame et la lumière
derrière sa tête seulement. **En tête**, où en est le design, en mots qui s'écrivent — « 6 livrables sur 12 » (ceux
qu'on n'a pas écartés), « Rien de dessiné encore » avant le premier — ; dessous ce qui vient — « User flows en cours. »,
« Prochain : Moodboard. », « Tout est fait. » — ; à droite le seul geste, plein : « Lancer @design » avant tout,
« Continuer » ensuite, rien quand tout est fait — il ouvre une discussion, `@design` écrit dans sa zone de saisie (le
départ de l'aperçu). Sous la tête, **une case par livrable**, rangées par phase : faites à l'encre, celle en cours dans
l'accent, à faire en creux ; elles se remplissent de gauche à droite à l'entrée. **Puis les phases**, une rangée de
cartes vivantes chacune (les fichiers Figma du projet d'abord, les mêmes cartes) : l'image du livrable dans son cadre,
son nom, son état en un mot après son point ; sous le pointeur ou le focus, la carte monte, sa lumière, sa flèche.
**Un livrable à faire** montre, au lieu d'un cadre vide, un petit dessin de ce qu'il sera, sur la trame de points :
des écrans comparés, un portrait qui apparaît, la courbe d'un parcours, un arbre qui pousse, un flow dont les flèches se
tracent, des blocs gris qui se posent, les tuiles d'un moodboard qui se rangent, la piste choisie qui se lève, une marque
tracée, une charte qui s'ouvre, des tokens ligne à ligne, des composants qui arrivent, un écran dans ses états. Le
registre nomme le dessin (`art`) ; il raconte une fois quand sa carte vient et de nouveau sous le pointeur, une touche
d'accent au plus ; un livrable écarté garde son dessin immobile et pâle. **Les écrans** disent où ils vivent (Theo, 2026-11-19 : il croyait travailler sur l'app, tout était dans la
galerie) : sur leur carte et en tête de leur canevas, « 14 écrans codés · 0 dans l'app » ; sous le titre de chaque
écran du canevas, « Dans la galerie · données fictives » après un point creux, ou « Dans l'app » après un point vert —
lu dans la liste de la galerie (`wired`), jamais deviné. **Notes** et **Autres** viennent en dernier,
plus calmes : une ligne plate chacune, son icône, son nom, ses fichiers. ← → passent d'une carte à l'autre, ↑ ↓ à la
rangée voisine, ↩ ouvre. L'entrée ne se joue qu'à la première venue ; au retour d'un livrable la page est là. Sous
`prefers-reduced-motion`, tout est là, immobile.

**Sortir le design** (Theo, 2026-11-23 : « ça manque de pouvoir télécharger les assets », « pour nous devs » ;
`canvas/frameActions.tsx`, `deliverableExport.tsx`, `logoExportDialog.tsx`, le détail dans
[canvas.md](canvas.md)). **Sur un élément du canevas**, sous le pointeur ou choisi, sa barre sur son étiquette, à droite
de son titre : le nom du fichier en mono pâle quand le titre en est un autre, « Copier » (bouton `quiet` en `xs`, son
icône et le mot), le téléchargement et ⋯ (icônes seules, leur nom en info-bulle). Rien tant que le pointeur n'y est
pas, rien pendant que le canevas bouge ; un cadre plus étroit que sa barre la laisse déborder plutôt que de couper le
titre. Télécharger part tout de suite quand le genre n'a qu'un format, sinon un menu : le format en mots, à droite le
nom qu'aura le fichier en mono pâle. ⋯ : le chemin en tête en mono, « Afficher dans le Finder », l'éditeur, « Copier
le chemin ». **Sur un livrable** : en tête de son canevas « Tout télécharger » (bouton `secondary`, l'icône et le mot)
et pour le logo « Exporter les déclinaisons… » avant ; sur sa carte de l'index, le même téléchargement en icône dans
le coin de l'image, sous le pointeur — à côté de la carte, jamais dedans : la carte est un bouton. **Les
déclinaisons** dans un dialogue : la marque (un choix seulement s'il y en a plusieurs), l'icône en aperçu à trois
tailles sur son fond, la couleur de la marque (« Ses couleurs » ou « Une couleur » et son hexa), le fond, ce qui sera
écrit en mono, « Un .zip » ou « Un dossier », « Exporter… ». Chaque enregistrement passe par la boîte du Mac ; le
toast dit « Enregistré » et le nom, un clic l'affiche dans le Finder ; ce qui prend un moment (une page dessinée, un
zip) dit « Je prépare l'export… » pendant ce temps.

## La barre, ⌘K et la barre du bas

`shell/sidebar.tsx`, `columns.tsx`, `rows.tsx`, `sidebar.css`, `commandPalette.tsx`, `taskbar.tsx` : ce qui est toujours à
l'écran (Theo, 2026-11-18 : finir la passe globale). **Le vocabulaire commun seul, net et rapide** : ni trame ni entrée ;
la vie vient du mouvement, une seule touche de couleur, et rien ne bouge au repos. La structure reste celle de Linear
strict (l'arbre des projets, Aperçu · Missions · Discussions · À faire · Design, Outils, le rail replié).

- **La plaque de sélection** (`SelectionPlate`, `ui/selection-plate.tsx`) : le sol de ce qui est choisi est **un seul**, et
  il glisse d'une ligne à l'autre comme la plaque des onglets (`Tabs glide`) — dans la barre (pleine ou en rail), dans les
  résultats de ⌘K (aux flèches comme au pointeur), sous l'onglet de la barre du bas (son trait d'accent avec lui). Quand
  la liste bouge seulement sous elle (un projet qui se déplie au-dessus, une chose qui arrive), elle suit sans glisser.
- **Un projet qui s'ouvre** déplie ses entrées en douceur, leur hauteur depuis rien (220 ms) ; une catégorie aussi.
- **Les compteurs** : ce qui t'attend (le rouge) fait un saut quand il change ; un simple nombre (les discussions) monte
  de 3 px en venant.
- **« T'attend »** : une chose qui se met à t'attendre monte dans la liste, son sol éclairé d'ambre une fois puis éteint
  (1,6 s) — la seule couleur de la barre.
- **Le rail** : les noms en info-bulles nettes, la première après 300 ms, les suivantes tout de suite tant que le pointeur
  passe d'icône en icône (`TooltipGroup`).
- **⌘K** vient d'un fondu et d'une légère mise à l'échelle depuis son haut (140 ms) et part plus vite encore ; aucun
  résultat : l'état qui invite, la loupe qui passe.
- **La barre du bas** : les vues ouvertes en onglets, survol doux, la plaque et le trait qui glissent vers celui qu'on
  montre ; la jauge de l'IA se remplit depuis rien en venant puis suit la part en douceur (600 ms).
- **Le signe d'une conversation** (`shell/sign.ts`, `signMark.tsx`) : un seul, à la place de l'icône de son onglet —
  épinglé compris — et en tête ou en bout de sa ligne dans la barre de gauche ; une seule fonction le calcule pour les
  deux (Theo, 2026-11-23 : « on a du mal à voir les conversations en cours de réflexion ou qui viennent de rendre une
  réponse pas encore vue »). Dans cet ordre :
  - **elle t'attend** : le point rouge sur l'icône, l'onglet qui clignote tant que tu es ailleurs (inchangé) ;
  - **elle travaille** : un anneau fin couleur accent dont un arc fait le tour en 2,4 s (`ProgressRing turning`) ;
  - **elle a répondu sans que tu l'aies vue** : le point accent et son nom à l'encre forte. Il s'allume quand son tour
    finit (le travail s'arrête, ou de nouveaux derniers mots arrivent) pendant que son onglet n'est pas à l'écran, et
    s'éteint dès qu'il y est ; gardé avec l'onglet, il passe un redémarrage ;
  - **une mission** : au travail son anneau de tickets livrés, qui tourne ; en pause le même figé, gris ; livrée la
    coche verte ; en discussion son icône. Après son nom, « 3/5 » à l'encre douce, le premier à céder la place.
  L'info-bulle le dit en mots : « Mission en cours · 3 tickets livrés sur 5 », « Mission livrée », « En pause »,
  « Je travaille… », « Nouvelle réponse ». Sous `prefers-reduced-motion`, l'arc reste immobile.

Rien ne joue au premier affichage (la barre n'est vivante qu'à partir de sa deuxième image, `data-live`). Sous
`prefers-reduced-motion`, tout est là, immobile.

## L'arbre des fichiers

`project/files.tsx` (l'`Explorer`), `fileTree.tsx` et `fileTree.css` (ses lignes), `filePeek.tsx` (l'aperçu au survol) ;
les icônes dans `ui/file-icons.tsx`, leur choix dans `ui/file-icon-names.ts` (testé). L'arbre d'un dossier, d'une mise
en place, des Modifs (Theo, 2026-11-18 : « le rendre plus beau ») : le vocabulaire de la barre, et la couleur aux icônes.

- **Une icône par sorte de fichier**, celles du Material Icon Theme (MIT, sa licence à côté : `assets/file-icons/`),
  un jeu choisi et non le paquet entier : le nom entier d'abord (`package.json`, `Podfile`, `pubspec.yaml`), puis
  l'extension la plus longue (`d.ts` avant `ts`) ; un nom inconnu, le fichier simple. **Adoucies** au repos (un peu
  moins saturées et opaques, une règle CSS), en pleine couleur sur la ligne survolée ou choisie.
- **Des dossiers qui disent quelque chose** : ouverts ou fermés, une icône à eux pour les noms courants (`src`, `lib`,
  `assets`/`Resources`/`res`, `test`, `docs`, `ios`, `android`, `components`, `screens`, `.github`, `node_modules`,
  `build`/`dist`…) et pour un paquet d'Xcode ; `.jarvis` porte ma marque. Une chaîne lue d'une ligne
  (`.github/workflows`) prend l'icône du plus profond de ses noms qui en a une.
- **Des guides** : un filet de 1 px par niveau sous le chevron du dossier, un cran plus clair sur la branche de la
  ligne survolée ou choisie.
- **Le mouvement** : un dossier se déplie en douceur, sa hauteur depuis rien (220 ms, comme la barre ; un dossier de
  plus de 120 lignes s'ouvre d'un coup), le chevron tourne, le survol éclaire doucement, la sélection glisse sur la
  plaque commune (`SelectionPlate`). Le fichier qui vient d'être écrit s'éclaire un moment puis s'éteint. Rien au
  premier affichage, rien au repos ; immobile sous `prefers-reduced-motion`.
- **Git en points nets**, au bout de la ligne : vert nouveau, ambre modifié, rouge supprimé (les jetons d'état), le mot
  au survol et pour un lecteur d'écran ; le nom dans la même encre (supprimé : barré, gris). Un dossier qui contient
  un changement porte un petit point gris, discret. Ignoré par git : aucun point, le nom en olive grisé. L'ambre
  dit ici « modifié », comme dans tout éditeur : c'est l'exception de l'arbre, pas un « t'attend ».
- Les mots de la session à côté d'un dossier (« la fondation », « l'app iOS ») en encre pâle ; un nom trop long se
  coupe par « … », jamais il n'élargit le volet.
- **Des milliers de lignes** restent fluides : une image par icône, aucun effet propre à chaque ligne, l'aperçu au
  survol monté seulement sur la ligne sous le pointeur.
- **Un fichier ouvert** (`project/fileReader.tsx`, sur `ui/diff-view.tsx`) : depuis « Fichiers », tel qu'il est sur le
  disque (Theo, 2026-11-23 : « je ne peux pas consulter un fichier librement pour voir son contenu ») — tout le
  fichier, coloré, numéroté, rien de replié ni de teinté, une barre pâle dans la marge où il a changé depuis le dernier
  commit (verte ajoutée, ambre modifiée, comme les points de l'arbre) ; une image s'affiche telle quelle, un clic
  l'agrandit. Depuis « Modifs », son diff. Un fichier qui a des changements porte dans sa tête un choix
  « Contenu · Modifs » (les `Tabs` du kit) ; à l'étroit, « Ouvrir dans … » devient son icône. Au-delà de 5 000 lignes
  ou 1 Mo, le fichier est coupé et le dit.

## La conversation

`conversation/thread.tsx`, d'après l'app de bureau de Claude Code et Codex, que les collègues connaissent. **Deux voix
seulement**, Jarvis et toi ; un agent est une ligne. La même session que le terminal, lue dans son transcript. Sa
tête (`ConversationHeader`) est la bande d'identité sur un rang : le carré du projet, son nom, « › Discussion »,
et sur la même ligne sa branche en mono gris ; rien d'autre.

- **Tes mots** : le seul bloc. À droite, 75 % de large au plus, sur la surface levée (`--bureau-bubble`, nettement
  plus claire que la fenêtre — Theo, 2026-10-26 : « gros soucis de contraste entre le fond et le message »), sans
  filet (le cran de lumière suffit, comme chez ChatGPT et Codex), à angles droits, 10 × 16 px d'air. Quand le fil a dépassé ton dernier message, **son aperçu reste
  collé en haut** : une bande pleine largeur de 40 px sur la surface du cadre, avec son ombre — jamais une bulle,
  qu'on prendrait pour un message du fil — « ↑ Ton message · … » ; un clic y ramène.
- **La prose de Jarvis** : nue, pleine largeur sur 70 ch, `text-reading`, en encre de lecture ; pas de « Jarvis
  dit : », pas d'avatar, pas de marque dans la marge. Sous un message, au survol, sur 20 px qui ne prennent pas
  de place : copier, et l'heure (« 20 oct. 14:32 » un autre jour).
- **Le rythme de la prose** (`.chat-prose`) : interligne 1,7, 14 px entre les paragraphes ; les titres plus bas ; des puces carrées de 4 px à 40 % ; le code en ligne en pastille sur le creux ; les liens au
  bleu de lien, soulignés au survol seulement ; une citation avec un rail de 2 px ; un tableau à filets de 1 px,
  ses nombres en mono à droite ; un bloc de code avec son en-tête (le langage en mono gris, « Copier » au survol).
- **Le travail se lit d'un bloc** : les lignes qui se suivent sans que je parle (appels, réflexion, agents, mémoire,
  événements) se serrent à 2 px l'une de l'autre ; 24 px les séparent de la prose. Jamais une ligne d'outil aussi
  aérée qu'un paragraphe.
- **Ce que je dessine** (`components/content/rich.tsx`) : un bloc de ma réponse que l'écran dessine, sans outil —
  ` ```mermaid ` un schéma (angles droits, les couleurs de la fenêtre, Figtree), ` ```chart ` un graphique en JSON
  (barres, courbe, aire ; la palette validée de la skill dataviz, `--viz-1…8`, dans cet ordre ; légende dès deux
  séries, valeurs au survol, « Tableau » pour les lire), `$…$` une formule (KaTeX), `> [!NOTE]`, `[!TIP]`,
  `[!WARNING]` un encadré (rail de 2 px et son mot dans le ton de l'état). Schéma et graphique dans le cadre du bloc
  de code : leur sorte en mono, leurs actions (Code, Agrandir, Copier) au survol. Tant qu'un bloc ne se lit pas (en
  cours d'écriture), il reste du code. Le rôle commun (`jarvisRole`) dit à l'IA quand dessiner : une structure, un
  chemin, une suite, une tendance, une comparaison ; jamais pour décorer (Theo, 2026-10-26 : « chat gpt affiche des
  graph, des schémas »).
- **Les titres d'une réponse** : trois tailles, 18 (une section), 16 (une partie), la taille de lecture (une étiquette),
  à 600 en encre forte. **Un tableau** : un seul cadre, sa tête un cran plus claire, ses rangs séparés d'un filet.
  **Le code dans une phrase** : un voile de 9 % de l'encre, sans fond plein.
- **Un appel d'outil, une ligne** de 28 px, en mono gris `text-small` : un **point de 6 px** (gris fini, bleu en
  cours, rouge en échec, creux à faire, ambre s'il t'attend), le verbe au présent (« Lit », « Lance »,
  « Cherche "worktree" »), la cible en quelques caractères, le `+n −m` d'une modification, un chevron vers le
  détail brut. Pas d'icône. Le verbe en mots (Figtree), la cible en mono ; pendant l'appel le verbe **luit** (une
  lumière le traverse en 1,8 s) et la cible prend l'encre forte, puis tous deux repassent en gris ; le temps écoulé
  n'apparaît qu'après une seconde.
- **Une rafale** : trois appels de suite ou plus se replient en une phrase — « A lu 4 fichiers, fait 2
  recherches › » — qui s'ouvre sur les lignes ; ce qui a échoué reste visible dessous. **Sous la phrase, une seule
  ligne qui reste** : l'appel en cours, sinon le dernier fini jusqu'à ce que le suivant commence ; l'appel suivant
  prend la même ligne, ses mots changent sur place (Theo, 2026-10-26 : « il affiche très rapidement une commande avant
  de l'enlever, comme un blink »). Jamais une ligne qui apparaît pour se replier un instant après.
- **Le terminal d'une commande**, dans sa ligne : un creux au niveau du sol au filet et au rayon des cartes du fil,
  la commande sur sa ligne `$`, tenue en haut, puis ce qu'elle a imprimé, défilé dedans, jamais la fenêtre ; tout son
  cadre rouge en échec, jamais un rail. Il ne s'ouvre seul, en se dépliant (200 ms), qu'après **3 s** de travail — une commande rapide
  ne clignote jamais ouverte puis fermée —, et se replie une fois finie, sauf si tu l'as ouvert. **Une
  modification** : une ligne mono — le chemin, son `+n −m` aux couleurs du diff —, ses premières lignes colorées
  au clic. **La réflexion** : une ligne grise « A réfléchi 3 s › », jamais ouverte seule.
- **La ligne vivante** (`conversation/working.tsx`, sa phrase dans `workModel.ts`), au-dessus de la zone de saisie,
  sur une bande de 44 px posée sur **le sol des scènes** (la trame de points pâles, qui monte en fondu vers la zone de
  saisie tant que quelque chose travaille) et qui reste là au repos pour que la zone ne bouge jamais. **Elle ne redit
  jamais le fil** (Theo, 2026-11-19 : la ligne d'un agent et, juste dessous, « L'Enquêteur travaille… », « ça fait
  doublon ») : un seul `IntersectionObserver` sur le fil regarde les lignes vivantes (`data-live` : un agent au
  travail, un appel en cours) ; rien mesuré au défilement.
  - **Un agent dont la ligne est à l'écran** : la ligne ne dit rien de lui. **Remontée hors de vue**, elle le rappelle
    en une phrase : « L'Enquêteur cartographie la vraie app Scannoo · 41 s ↓ » — sa tâche, un infinitif, conjuguée
    quand elle se lit en français (les verbes irréguliers dans `fr.json`, `grammar`), sinon « Le Relecteur : review
    the payments » ; « Un agent » pour un agent sans rôle ; plusieurs : « 3 agents travaillent : coder les écrans,
    écrire les tests, générer les icônes ». Ses visages devant : des **pastilles rondes empilées** (l'icône du métier),
    trois au plus puis « +2 », la première qui **respire** (un disque pâle qui grandit et s'efface, 2,4 s, comme la
    mascotte) ; son temps à droite en chiffres pâles, la flèche vers sa ligne (↑ ou ↓). Un clic, ou Entrée, y ramène,
    la ligne au milieu. En vue d'équipe, le bandeau du haut montre déjà les agents : la ligne n'en dit rien.
  - **Mon travail** : un petit dessin, sans cadre — la feuille lue ligne à ligne sous une bande d'accent, la loupe qui
    passe, la ligne qui s'écrit et son curseur d'accent, les lignes du terminal qui montent, le globe qui tourne, ma
    bulle qui s'écrit ; la mascotte qui respire quand je réfléchis —, puis ma phrase à la première personne qui luit
    (« Je lis… », « Je lance une commande… », « J'écris… », « Je réfléchis… »), en Figtree, jamais en mono. La cible
    de l'appel (`src/items.ts`, `pnpm test`) la suit en mono pâle **seulement quand sa ligne est hors de vue**, avec la
    flèche qui y ramène. Le temps du tour à droite.
  - Elle monte en arrivant ; la phrase change sur place en fondu. Rien ne bouge sous mouvement réduit (la mascotte et
    le disque immobiles). La même au pied du fil d'un agent, dite en son nom (« Le Chercheur travaille… »). Rien
    pendant une question. Dans la page Kit, « Au-dessus de la zone de saisie » joue chaque état dans un fil qui défile
    (`kitWorking.tsx`).
- **Un agent** : une ligne là où il a démarré — son point, l'emoji de son rôle (`agentEmoji`), son rôle, ce qu'il
  fait (la même phrase que la carte du ticket), depuis quand ; rentré, « planner a fini · 4 min › ». Dans une
  discussion elle s'ouvre sur son travail (ses mots en plus petit et plus gris que les miens) ; dans une mission
  elle mène au journal.
- **Les cartes du fil** (`conversation/threadCard.tsx`, `cards.css` ; Theo, 2026-11-18 : « les blocs comme ça peuvent
  être plus stylés par rapport à la refonte graphique ») : la carte vivante des scènes **à plat** — le sol levé
  (`--bg-base-low`), un filet de 1 px, le rayon des cartes, 12 × 14 px d'air, 520 px au plus. **Sa tête** dit ce qu'elle
  est : un signe et un mot dans l'encre de son état (« Fusionnée », « En cours », « À tester »), puis sa sorte en gris
  (« Pull request #2 », « Commit · 79cc0a3 ») et, à droite, ce qui se vérifie (« ✓ 30 vérifications »). Puis son
  titre en entier sur deux lignes au plus (`text-md` à 500, encre forte), une ligne mono grise (le dépôt et ses
  branches `refacto/domain → main`, une branche, une adresse), et **son pied** : le poids d'un changement (`DiffStat` :
  dix cases vertes puis rouges selon la part ajoutée et retirée, comme GitHub ; une petite modification n'allume que
  ses lignes) avec `+412 −187 · 23 fichiers`, et « Ouvrir ↗ » à droite quand un clic ouvre quelque chose. **Une qui
  ouvre** répond au pointeur et au clavier : son fond monte d'un souffle, son filet s'éclaire, une lumière le suit
  dedans et allume le bord près de lui, sa flèche avance ; ni inclinaison ni montée dans une colonne dense ; un seul
  écouteur pour tout le fil (`lit.ts`), rien au repos, rien sous mouvement réduit. **Une qui t'attend** a son filet
  ambre pâle. Une ligne d'agent s'éclaire de même ; les fichiers d'un bilan : le fond vient doucement, les mots
  glissent de 3 px.
- **Un événement** sans que personne parle (une mémoire retenue, une interruption, une erreur) : une ligne grise.
- **Le bilan d'un tour** : sur une carte du fil, « 6 fichiers changés » et la barre du changement entier, « J'ai
  travaillé 15 min · d'après git » en gris, puis les fichiers que j'ai changés — une ligne de 28 px chacun avec l'icône
  de sa sorte (celle de l'arbre), son dossier gris et son nom, ses comptes — lus dans git à
  la fin du tour quand le dossier est un dépôt (la ligne grise dit alors « d'après git »), dans mes modifications
  sinon. Seulement si j'ai fait quelque chose. **Huit fichiers au plus** : au-delà, la tête dit aussi le total `+n −m`, la carte montre
  les huit qui ont le plus changé et « Voir les n autres » ouvre le reste dans une liste qui défile en elle-même (Theo,
  2026-10-26 : une fusion a posé 449 lignes, « sans limite max »).
- **La zone de saisie** : une carte à angles droits sur la surface levée, 16 px d'air, à deux rangs — le texte,
  puis sa barre de 44 px : joindre un fichier et le Wizz en icônes Carbon de 16 px sur des boutons de 32 px à
  gauche (le Wizz demande au cerveau où il en est, en deux lignes), l'envoi à droite, 32 px, plein à l'encre dès
  qu'il y a quelque chose à envoyer, fantôme sinon ; un filet de 1 px qui **s'éclaircit** au focus, jamais bleu.
  **Plus rien dessous** (Theo, 2026-10-26 : « pas fan de cet affichage des infos en bas du textarea », montrant
  ChatGPT) ; au focus, une lumière douce vient de son bord haut (`conversation/composer.css`, la même sur l'aperçu d'un
  projet) ; plein, la flèche de l'envoi monte dans le bouton, et « Arrêter » y grandit quand je travaille ; les
  commandes `@` montent au-dessus, la ligne éclairée prend son fond doucement et ses mots glissent de 3 px. À droite de
  la barre, avant l'envoi (`conversation/composerTools.tsx`), **l'anneau du contexte** (16 px, son arc à
  l'encre douce, ambre passé 80 %) qui ouvre au survol la part du contexte, où sont partis les jetons, le coût si
  c'était l'API et « Exporter la conversation en texte » (`conversation/chatExport.ts`) ; puis **le modèle et sa réflexion**
  (« Opus 5.5 Élevée ⌄ », le nom à 500, la réflexion en encre douce), un vrai menu : les modèles du compte, puis
  les niveaux de réflexion du modèle choisi ; un choix vaut pour cette conversation dès sa prochaine réponse. Ce
  que tu écris est gardé par conversation, d'un écran à l'autre et après un rechargement.
- **Une capture proposée** (une capture d'écran repérée par Spotlight, une image arrivée dans le presse-papier) se
  pose au-dessus de la zone de saisie : sa miniature, « Ajouter » qui la joint comme un ⌘V, une croix ; sans
  geste, elle part après une minute. Un clic sur une miniature l'ouvre en grand sur un voile sombre.
- **La ligne de faits** sous la barre de titre : 28 px, mono gris — `projet · branche` pour une discussion ; une
  mission les dit dans sa tête. Rien quand il n'y a pas de fait.
- **L'air** : 16 px entre les blocs d'un tour, 28 px quand la voix change, 40 avant ton message.
- **Le mouvement dit quelque chose, ou n'est pas** (Theo, 2026-11-18 : la vie vient du mouvement, pas des couleurs ;
  ni fond de scène ni entrée ici, rien qui ralentit la lecture ou la frappe) : un bloc qui arrive monte de 6 px en
  240 ms, une fois, à la courbe des scènes ; une réponse que j'écris monte paragraphe par paragraphe (6 px, 320 ms), puis ne rejoue rien une fois entière ; un
  curseur de 2 × 14 px clignote au bout du texte pendant que j'écris ; une ligne d'outil qui tourne compte son
  temps en mono ; le filet du bilan arrive en fondu. Ce qui était déjà là à l'ouverture s'affiche d'un coup.
  Tout cela s'éteint si le Mac demande moins de mouvement.
- **« ↓ Nouveaux messages »** : une pastille sur la surface levée (filet de 1 px qui s'éclaire sous le pointeur, sa
  flèche qui descend d'un pas) au-dessus de la zone de saisie, seulement quand le fil a grandi pendant que tu étais
  remonté ; un clic redescend.

### Les blocs du fil

Tout ce que le fil dessine, chacun dans la page Kit (`conversation/kitConversation.tsx`, sur un échantillon joué par
le vrai réducteur, `kitSample.ts`). Une carte, c'est la carte du fil ; une ligne, la ligne de 28 px ; un creux, le
puits mono des sorties.

| Bloc | Où | Forme |
|---|---|---|
| Tes mots, ta citation | `rows.tsx` `YourWords` | le texte, la citation sur le creux avec ses guillemets |
| Une image envoyée | `rows.tsx`, `content/keep.tsx` | au rayon des cartes, son filet qui s'éclaire ; un clic l'agrandit |
| Un fichier, un lien joints | `attachmentCards.tsx` | une carte : l'icône de sa sorte (celle de l'arbre) ou le logo de Figma, son nom, sa sorte et son dossier |
| Ma prose | `rows.tsx` `MessageProse`, `.chat-prose` | titres, listes, code en ligne, liens |
| Un bloc de code, un schéma, un graphique, une image | `content/code.tsx`, `content/rich.tsx` | le cadre des cartes : sol levé, filet, rayon |
| Un tableau | `.chat-prose table` | un cadre au rayon des cartes, sa tête plus claire |
| Une citation, un encadré | `.chat-prose blockquote`, `rich.tsx` | le creux ; l'encadré sur le sol des cartes, son mot dans le ton de l'état |
| La réflexion | `rows.tsx` `Thinking` | une ligne « J'ai réfléchi 3 s › » |
| Un appel d'outil | `burst.tsx` `ToolRow` | une ligne : point, verbe, cible, comptes, temps ; son chevron s'éclaire sous le pointeur |
| Une rafale | `burst.tsx` `Burst` | la phrase « J'ai lu 2 fichiers, lancé 4 commandes… › », l'appel en cours dessous |
| Le terminal d'une commande | `burst.tsx` `TerminalOutput` | un creux, sa ligne `$` tenue en haut |
| Une modification, une sortie | `burst.tsx` `Output` | un creux mono, les lignes du diff sur leur fond |
| Un commit | `cards.tsx` | une carte : message, branche, barre et comptes (lus par `git show` s'il ne les a pas imprimés) |
| Une PR | `prCard.tsx` | une carte vivante, lue sur GitHub (ci-dessous) |
| Un ticket de la mission | `cards.tsx` | une carte : son numéro, son titre, son état sur la page de la mission ; un clic l'ouvre |
| Une page ouverte | `cards.tsx` | une carte : l'icône du site, son titre, son adresse, une petite capture à droite quand le navigateur de Jarvis l'a montrée |
| Une liste de tâches | `rows.tsx` `Todos` | une carte : « Tâches 1/3 », une coche, le point au travail, un anneau |
| Une mémoire retenue | `stream.tsx` | une ligne grise, le carnet devant |
| Une interruption, une erreur | `rows.tsx` `Event` | une ligne grise, rouge pour l'erreur |
| Un agent | `agents.tsx` `AgentLine` | une ligne qui s'éclaire : son visage, son rôle, sa tâche, ce qu'il fait ou dit, son temps |
| La question, une question répondue | `question/card.tsx`, `answered.tsx` | « La question » |
| Le bilan d'un tour | `changes.tsx` `RunEnd` | une carte, ses fichiers |
| Un secret demandé, une connexion demandée | `question/secretRequests.tsx`, `mcpLoginRequests.tsx` | le cadre de la question, qui t'attend |
| Une confirmation demandée par un serveur MCP | `question/elicitations.tsx` | le cadre de la question, qui t'attend : la marque du service (son logo, sinon l'icône de son site, sinon une prise), « Supabase demande ta confirmation », ce qu'il dit et son SQL en mono, ses champs s'il en a, « Refuser » et « Confirmer » (« Ouvrir » puis « C'est fait » pour une page) ; répondue, une ligne repliée après l'appel qui l'a faite |
| Un serveur MCP qui coince | `mcpAlerts.tsx` `McpAlertLine` | une carte qui t'attend : sa marque, pourquoi, « Ignorer », « Réparer » ou « Se connecter » |
| Un jour, « Nouveau » | `stream.tsx` | un filet et la date ; le filet rouge et son mot |
| « Messages précédents » | `older.tsx` `Older` | un bouton gris en haut du fil |
| Ton dernier message, collé en haut | `older.tsx` `YouAbove` | une bande sur la surface du cadre, sa flèche monte sous le pointeur |
| « ↓ Nouveaux messages » | `older.tsx` `BackToPresent` | la pastille |
| Ce que j'écris, la ligne vivante, ce qui attend | `writing.tsx`, `working.tsx` (`kitWorking.tsx`), `waiting.tsx` | ci-dessus |

**La carte d'une PR, vivante** (`conversation/prCard.tsx`, `main/pr.ts` `prCard`, `shared/prCard.ts`) : ce que GitHub
en dit maintenant, lu par `gh pr view <url> --json state,isDraft,title,additions,deletions,changedFiles,headRefName,
baseRefName,statusCheckRollup,author` côté main, en lecture seule, gardé une minute, relu chaque minute tant qu'elle
est à l'écran et quand la fenêtre revient devant (dix secondes au moins entre deux) ; une PR fusionnée n'est plus
relue. Son état aux couleurs de GitHub (« Couleur »), son titre entier, son dépôt et ses branches, sa barre, ses
fichiers, ses vérifications (« ✓ 30 vérifications », « ✗ 1 en échec », « 2 en cours » qui tourne). Fusionnée pendant la
discussion, elle dit « Fusionnée ». Tant que GitHub n'a pas répondu, ou s'il ne répond pas, ce que l'appel disait :
le titre, le dépôt, le numéro — jamais une erreur.

**La page ouverte** : son icône, celle que la page nomme (`<link rel="icon">`) sinon `/favicon.ico`, cherchée une fois
par site côté main ; une capture prise par le navigateur de Jarvis quand il l'a montrée (`main/pageLook.ts`, la page
à 480 px de large), posée petite à droite de la carte.

## La question

`question/card.tsx`, la même dans le fil d'une conversation, d'une mission et de l'installeur ; une question plus
riche (stacks, catalogue, un lien) garde son écran (`question/ask.tsx`) sous la même tête et les mêmes choix. La
question est **une carte dans le flux**, là où je l'ai posée, large comme la prose, sur la surface du cadre avec
un filet de 1 px qui **respire vers un ambre pâle** tant qu'elle t'attend (2,4 s, fixe si le Mac réduit les animations) — pas de rail.

- **Sa tête** : « Question » en mono ambre (« Question 1/2 » dans une série), puis la question en encre forte,
  `text-reading` à 500.
- **Pourquoi je demande** : en prose grise, **son premier paragraphe seul**, le reste derrière « Lire le détail »
  (Theo, le 26 octobre : « avant il y avait l'explication réduite et on pouvait la lire en cliquant pour
  développer »). Un bloc de code y défile en lui-même.
- **Les choix, l'un sous l'autre, chacun dans son cadre de 1 px** (« en stack plutôt qu'aligné ») : un point (une
  case quand plusieurs réponses vont ensemble), les mots en `text-body` à 500 en encre forte ; dessous, sa raison
  en gris ; puis **« Coût : »** en ambre (`--state-attention-text`) et ce qu'il coûte en gris — c'est ce qui
  tranche ; **« recommandé »**, une petite pastille au filet vert (`--state-success`) en Martian Mono `text-caption`,
  à côté des mots du choix que je prendrais ; **son chiffre** à droite, en mono gris pâle. **Chaque choix est une carte
  vivante à plat** (`Choice`, `question/choice.css` ; Theo, 2026-11-18 : la vie vient du mouvement) : sous le pointeur
  ou éclairé au clavier, une lumière le suit et son filet s'éclaire près de lui ; le choix pris sur la surface levée,
  au filet fort.
- **Au clavier** : ↑↓ déplacent, ↩ prend la ligne éclairée (la recommandée d'abord), 1–9 choisissent, Esc passe,
  Espace coche.
- **Tes propres mots** s'écrivent dans la carte : « Autre… » y ouvre un champ qui ne répond qu'à cette question (la zone de saisie, elle, répond à toute la série). **Une question qui attend un texte
  que toi seul as** (`input: text` : l'idée en tes mots, un nom) a **son champ dans la carte** — trois lignes sur le
  creux, son indication en gris, ↩ répond, ⇧↩ va à la ligne —, et « Répondre ↩ » à côté de « Passer » ; ses
  propositions, s'il en a, au-dessus (Theo, 2026-10-26 : « je ne comprends pas ce que je dois faire » devant une
  ligne grise qui renvoyait le curseur ailleurs). Jamais une grille de cartes.
- **Une série** tient dans la même carte (Theo, 2026-10-26 : « très compact et pas du tout lisible », « ne mets pas
  en haut la preview de la question précédente ») : en tête « Question 2 sur 3 » en Martian Mono ambre et une case
  par question (répondue verte, ouverte ambre, à venir éteinte), « ← Précédente » devant pour y revenir ; seule la
  question ouverte se montre, ni les répondues ni celles à venir. **Elle glisse** en arrivant (« montrer qu'on change de
  question ») : de la droite quand la série avance, de la gauche avec « Précédente », 240 ms, rien si le Mac réduit
  les animations ; la case de la question répondue passe au vert. La série part entière une fois tout répondu.
- **Choisir, puis répondre** (« il a fallu que j'appuie sur la card plutôt que sur le bouton valider ») : un clic
  coche un choix (la recommandation cochée d'office), « Répondre ↵ » l'envoie, un double-clic aussi ; les flèches
  déplacent le choix, les chiffres le cochent, ↩ envoie. Le choix coché sur la surface levée et le filet du focus ;
  sous le pointeur, le filet fort.
- **Un lien** (`input: link`, une maquette, une doc) : un champ encadré comme celui du texte, en mono, « Ajouter un
  lien » pour un autre ; plus l'ancien écran à champs soulignés. Toute réponse part par **« Répondre ↵ »**, à côté de
  « Passer » — sa touche ↵ prend l'encre du bouton. La carte a 24 px de côté et 16 px entre ses parties.
- **Répondue**, le filet cesse de respirer ; la carte dit « 3 questions répondues » sous une coche verte, puis chaque
  question en court et ta réponse dessous ; « Détail » la rouvre avec la réponse marquée. Une question restée sans réponse le dit en mots, jamais l'erreur de connexion.

- **Une question sur quelque chose de visuel le montre** (`question/visuals.tsx`, `main/questionVisuals.ts` ; Theo,
  2026-11-18 : « elle parle d'un truc qui se situe quelque part dans l'onglet design. Aucun lien entre la conv et les
  ressources pour lesquelles on demande mon avis ») : la session passe à chaque choix ses fichiers (`visuals` : une image
  du projet, une page ou un cadre de `.jarvis/design/`). Les choix deviennent **des cartes côte à côte** (deux, trois par
  rangée), chacune une carte vivante à plat : **l'image d'abord**, grande — une marque (un SVG) sur son papier clair, et
  dessous aux tailles où elle vivra (32, 24, 16 px sur le clair, 32 et 16 sur la nuit) ; des écrans en téléphones côte à
  côte, dessinés par le même rendu que le canevas (`FrameBody`, la capture d'une page) —, puis son point, son nom, la
  pastille « recommandé », son chiffre et sa raison sur deux lignes ; la raison entière et le coût derrière « Lire le
  détail » sous la rangée. Un clic sur l'image l'ouvre en grand dans la visionneuse de l'app (une page vivante à sa
  taille, ← → d'un choix à l'autre, Esc), sans quitter la question ; un clic sur les mots coche, un double-clic répond ;
  ← → aussi entre les cartes. Sous la question, **« Voir sur le canevas › Logo › Le logo »** ouvre la page Design à côté
  de la conversation, sur ce livrable et cette section, les cadres demandés cerclés dans l'accent ; la question reste
  ouverte. Les chemins sont vérifiés côté main (un projet connu, rien hors de lui, une image ou une page du design) ; un
  fichier absent devient une case pointillée qui dit pourquoi et son nom, jamais une carte cassée.

**Proposition de fiche** — un agent ne modifie jamais la fiche d'un projet : il la propose par la même carte
(`project_sheet_propose`), l'avant et l'après en blocs mono, le pourquoi ; Accepter, Refuser, ou ton propre
texte. L'agent attend.

## La timeline d'étapes

`ui/step-timeline.tsx`, `ui/step-timeline.css`, son modèle `shared/stepTimeline.ts` et sa lecture d'un workflow
`shared/flowTimeline.ts` (Theo, 2026-11-18 : « on peut faire mieux en termes d'affichage de la timeline d'étapes ») :
**une seule pièce partout où l'on montre des étapes** — la colonne de la mise en place, un workflow dans les Réglages,
le plan d'un ticket. Générique : l'hôte dit ses étapes (le `flow.yaml` déclare, l'écran dessine ; un plan donne ses
tâches), aucun workflow n'a de cas à lui.

```
 La mise en place                    10/18
 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━░░░░░░░░░░░░░
 ●━━ Le dépôt                    ✓  2/2  ›
 ┃
 ◉━━ La technique                   3/6  ⌄
 ┃    ✓ Les parties de l'app
 ┃  ┌──────────────────────────────────┐
 ┃  │ ◉ L'organisation du code         │
 ┃  │   ✓ App iOS   ◌ Serveur IA       │
 ┃  │   Je lis le dépôt du serveur…    │
 ┃  └──────────────────────────────────┘
 ┆    ○ Les briques, en code
 ○── Tester et livrer               0/3  ›
```

- **Un rail continu** relie les étapes : plein et éclairé jusqu'au pas en cours, en pointillés après ; quand un pas
  finit, sa lumière glisse jusqu'au suivant (600 ms). Mesuré sur l'écran, jamais deviné.
- **Une étape finie se replie** sur une ligne — sa coche dans son disque, son compte en mono (`2/2`) — ; un clic la
  rouvre. Celle en cours ouverte avec son compte ; celles à venir creuses, à l'encre douce, repliées. Un pas à venir est
  pâle, un pas fait gris ; seul celui en cours est à l'encre forte.
- **Le pas en cours est une petite carte** sur la surface levée : ses éléments (`each`) en pastilles — ✓ fait, ◌ en
  cours (un anneau en tirets qui tourne), ○ à faire — ; une ligne de ce que je fais maintenant, qui luit, quand l'hôte
  la donne ; **ambre seulement quand une question y attend** (son point, son filet, « t'attend » sur son étape).
- **Un pas d'une personne** (`by: human` : « Ton choix », « Ta validation ») porte un petit personnage gris, son mot
  pour un lecteur d'écran ; ceux de Jarvis et des agents n'en ont pas.
- **Décrit plutôt que joué** (`map`, les Réglages) : tout ouvert, ni compte ni barre, un filet sans lumière ; l'agent
  d'un pas en mono à droite ; un clic sur un pas ouvre sa carte (qui le fait, ses skills, ses choix en mots).
- **Le mouvement** : une coche se trace quand son pas vient de finir, jamais à l'ouverture (ce qui était fait est là) ;
  une étape ouverte et la carte qui arrive montent de 4 px ; le point en cours respire. Transformations, opacité et
  tracés ; rien sous `prefers-reduced-motion`. Chaque étape et chaque pas cliquable est un bouton, au clavier.

## La mission

Une fenêtre par mission, **composée comme le 22 octobre** (Theo, 2026-10-26 : « tout ne se joue pas dans le
changement micro des composants, mais aussi de leur composition sur chaque écran ») : une ligne de tête, puis des
volets côte à côte, chacun sous son onglet titré — la conversation, l'explorateur, la note —, et « En direct » au
pied. Elle se lit dans l'ordre où l'on demande : est-ce qu'elle m'attend, où elle en est, ce qui bouge, de quoi
elle parle.

**Une page de travail, pas une scène** (Theo, 2026-11-18) : ni sol, ni mascotte, ni entrée qui retarde la lecture ;
le vocabulaire des scènes seulement, et un mouvement qui dit quelque chose (`mission/motion.ts`, `mission/mission.css`).
**Sa tête** dit d'abord où elle en est (`mission/headState.tsx`) : l'anneau de ses tickets livrés et `3/6 livrés`, son
état en un mot à côté d'un seul point — ambre seulement quand elle t'attend, la seule couleur de la tête —, puis, quand
quelque chose t'attend, **le geste qui y répond** sur un bouton au verre : le verbe (« Tester », « Valider »,
« Répondre »), l'id et le titre du ticket ; un clic ouvre le ticket là où l'on répond, ou la zone de saisie pour une
question du cerveau ; il glisse en place s'il arrive pendant que tu regardes. **Les tickets** (le volet Tickets) sont
des cartes vivantes à plat dans leur pile, sous le mot de leur groupe : l'id en mono pâle, le titre, l'âge ; au
travail ses six étapes, celle en cours qui respire, et le mot de l'étape qui scintille, ou « Tester » ; prêt, la
phrase qui le dit ; livré, sa coche verte. **Un ticket qui change de groupe glisse** de là où il était à là où il
arrive, les autres se rangent autour, et sa carte s'éclaire une fois là (son filet et son fond, puis le repos) ; une
coche qui arrive saute. **Le journal** : l'agent au travail respire ; quand il finit bien, un anneau vert s'élargit
autour de son visage et s'efface. **La démo** : ses scénarios sur une seule carte, la coche d'un scénario qui passe
saute ; **les livraisons** : chaque livraison sur sa carte, l'historique sur la sienne. Sous mouvement réduit, rien
ne glisse ni ne saute.

- **Sa tête** (`missionHeader.tsx`) : **une seule ligne de 40 px** sur la surface du cadre. L'identité — le carré
  du projet, son nom en gris, « › », l'identifiant de la mission en mono (`APP-M1`) — est dans la barre de la
  fenêtre. Sur la ligne : **son titre** en `text-body` à 600 en encre forte, **son état en un mot mono**
  (« t'attend » en ambre seulement quand quelque chose t'attend, sinon « au travail », « en pause », « terminée »,
  « en discussion » en gris), **la réglette** de ses tickets en cases et « 0/1 livrés » en mono, **la branche**
  avec son icône et `· le worktree` en mono gris (la branche copiée d'un clic), le `+26 −1` lu dans git ; à droite
  « Tout arrêter » tant que quelque chose tourne et ses gestes dans un menu « … ». Ni grand titre, ni encadré, ni
  pastilles : ce qui t'attend se dit par le mot d'état ici et par la carte du ticket au tableau.
- **Ses volets** : chacun sous **un onglet titré** de 40 px (`textTabs.tsx` : le mot et son icône Carbon de 14 px,
  l'actif en encre forte avec un filet de 1 px dessous) — « Conversation » à gauche ; au milieu l'explorateur,
  une vue à la fois : Tickets, Journal des agents, Fichiers modifiés, Livraisons ; **« Note de mission » en volet
  à droite** quand la fenêtre a la place pour trois (1 200 px), sinon un onglet de plus de l'explorateur, jamais
  les deux. ⌘[ ⌘] reviennent et avancent. **Le volet « En direct »** au pied : sa ligne de 40 px dit « En direct »
  à 500 et ce qui tourne (l'agent à 500, ce qu'il fait, son planeur) ou quand la mission a bougé ; il s'ouvre seul
  quand un agent travaille (les agents à gauche, les fichiers à droite) et se replie sur sa ligne au calme.
- **Les tickets** : un tableau (Theo, 2026-10-26 : « laisse-la en mode board kanban ») — quatre colonnes côte à
  côte dans l'ordre d'un ticket, À venir, En cours, T'attend, Livrés, chacune un titre à 500 en encre forte avec
  son compte en mono gris, 300 px fixes depuis la gauche (« trop étirées »), qui défilent chacune pour soi (le
  tableau sur le côté quand la fenêtre est plus étroite), **l'icône de leur état en cases devant leur nom**. Une
  **carte** par ticket, comme le 22, **toutes de 148 px de haut** (« certaines cards sont plus hautes que
  d'autres ») : la surface de la fenêtre, un filet de 1 px, angles droits ; en tête l'id et
  l'âge en mono gris, puis le titre en `text-body` en encre forte, en gris ce que fait son agent ou ce qu'il
  attend ; **au pied**, sous un filet, ses six étapes en cases (faites en gris, la courante en bleu ou en ambre),
  son état en cases et en un mot dans son ton (« À tester » en ambre), le compte de sa démo en vert, et l'action
  qui l'attend (Voir la démo, Voir la livraison, Répondre). Celle qui t'attend a le filet ambre ; un ticket
  abandonné barré sous « À venir » ; le ticket ouvert sur la surface levée.
- **Le journal** (Agents) : **un seul fil** (Theo, 2026-10-26 : « un seul feed plutôt qu'agent et cerveau
  séparés »), les agents et les gestes du cerveau mêlés, le plus récent en haut ; des lignes de 36 px en sans —
  l'heure en mono `text-small` gris (« hier 00:13 » un autre jour) · point · **l'emoji du rôle** · le rôle à 500
  en encre forte · l'id en mono · la tâche en encre · comment ça a fini en gris · la durée en mono ; l'agent au
  travail dit ce qu'il fait à côté de son planeur, un échec son point rouge et le mot « échoué », les enfants d'un
  agent sous un filet fin.
- **Les fichiers** : une ligne mono par fichier — chemin · `+n −m` · heure —, ses lignes colorées au clic.
- **Les livraisons** : les tickets avec leurs PR et leur CI en liens texte ; chaque partie du projet en groupe,
  une ligne par étape (signe et mot d'état dans une seule teinte, la dernière preuve et ses liens) ; l'historique
  des envois ligne par ligne.
- **Le plan** (`mission/plan.tsx`) : **la timeline d'étapes** (« La timeline d'étapes ») — une tâche par étape du rail,
  ses pas dessous (le commit en dernier, son hash une fois fait), « Tâche 2 sur 4 » et `4/13` en tête ; une tâche ouverte
  dit d'abord ce qu'on verra, ce qu'elle attend, ses fichiers, « Pour l'implémenteur » replié ; le pas en cours sur sa
  carte avec son détail, un pas cliqué montre le sien ; un clic sur l'atterrissage d'une tâche l'ouvre, la montre et
  l'éclaire une fois ; puis le choix Tâches / Texte. **La note**, comme le 22 : 20 px de côté, « Brief » en
  étiquette mono grise puis sa prose ; sous un filet, « En route » en étiquette mono avec son compte, puis ses
  lignes — le type et l'heure en mono gris, les mots en `text-reading` —, 12 px entre deux.
- **La fiche d'un ticket** (`TicketSheet`, la fenêtre d'un ticket aussi), allégée (Theo, 2026-10-26 : « il y a
  énormément d'information […] on ne voit pas vraiment de clarté dans la liste des éléments ») : dans la fenêtre
  de sa mission, **une seule barre** — « ← Tickets » (Échap y revient), « › », son id en mono à 500 et sa sorte
  (`· Feature`), ↑ ↓ vers le ticket voisin, un filet, puis ses onglets Ticket, Plan, Démo, Livraison. Dessous,
  **sa tête** : son titre en Figtree à 600 (`text-title` dans la mission, `text-display` seul) avec à droite son
  état en un mot et ses gestes dans un menu « … » (dossier, branche, PR), puis ses six étapes en barre de
  progression (`StepBar`, toute la largeur). Rien d'autre : ni ligne ambre (la tête de la mission dit ce qui
  t'attend ; seul dans sa fenêtre, l'encadré ambre reste), ni pastilles, ni « Ses étapes » (le journal les a).
  « En direct » reste replié tant qu'un ticket est ouvert.
- **Une seule forme de liste** (`checkList.tsx` : `CheckRow`, `CheckBox`) pour tout ce qui se coche dans un
  ticket — « Fini quand », les tâches du plan et leurs sous-étapes, les scénarios de la démo : **une case carrée**
  de 14 px (vide à faire, cochée en vert une fois fait, une croix rouge en échec, ambre bloquée, un carré bleu qui
  respire en cours), les mots en `text-reading`, gris une fois faits, un fait en mono à droite (`6/6`, une durée) ;
  un clic déplie le détail dessous, sur un fond à peine levé. Plus de grille 3 × 3 ni d'emoji dans ces listes.
- **L'onglet Ticket** est une page à lire (24 px de côté, 78 ch au plus, 20 px entre deux sections) : le besoin,
  ce qui reste ouvert, « Fini quand » en cases avec son compte en mono, la partie technique repliée derrière un
  lien gris. **Le Plan** : une ligne mono de où il en est, le choix Tâches / Texte, puis les tâches en cases. **La
  démo** : une phrase de où elle en est (sur l'ambre quand elle t'attend), ses scénarios en cases numérotés, celui
  à la main déplié (« Attendu », « Constaté », la sortie), et au pied « Rejouer la démo » à gauche, « Signaler un
  problème » et « Valider » à droite.

## Le projet

`ProjectWindow.tsx` : **une seule fenêtre par projet** (960 × 640), façon Réglages du Mac. Son identité — le carré
du projet à 20 px, le nom — est dans la barre de la fenêtre ; dessous, **une ligne de 40 px** de ses faits en
mono gris, chacun avec son icône (la branche, « 4 missions », « 4 issues », « dernière livraison 21 oct. », rien
avant le premier envoi), « T'attend » en ambre une fois si une de ses missions t'attend
et ses gestes dans un menu « … » (image, Finder, GitHub, chemin, retirer). La page à droite de la colonne a une
mesure : 1 200 px au plus, alignée à gauche, ses actions près de son titre.

- **Sa colonne** (`column.tsx`) : « Missions » avec son compte sur une touche (ce qui n'est pas terminé),
  « Discussions », un blanc, puis Fondation, Mémoire, Figma, Secrets, MCP.
- **Les pages Discussions et Missions** (`shell/listPage.tsx`, un seul gabarit ; Theo, 2026-11-12 : « façon
  Linear ») : la tête du shell — le projet, la page et son compte —, un filtre à droite (titre et dernière phrase,
  `⌘F`, Échap le vide) et « Nouvelle discussion » au verre ; puis les lignes sous de petits mots gris avec leur
  compte. Les discussions par période (Aujourd'hui, Hier, Cette semaine, Plus ancien), une ligne de 44 px chacune :
  son état en tête (le planeur vivant au travail, ambre quand elle t'attend, la graine au repos), son titre à 500,
  dessous la dernière phrase échangée en gris (`shared/lastSaid.ts` : jamais un outil), à droite « T'attend » en
  ambre et son âge ; au survol, « Renommer » à la place de l'âge. Les missions en deux groupes, En cours puis
  Terminées. **En cours, une carte vivante chacune** (`shell/missionCard.tsx`, Theo, 2026-11-18), deux ou trois
  par ligne : son titre, dessous ce qu'elle fait maintenant (`#4 La démo · démo`, son brief sans ticket en cours),
  qui scintille quand je travaille dessus ; à droite l'anneau de ses tickets livrés, qui se remplit en venant et
  glisse vers sa nouvelle part quand un ticket est livré ; au pied son état en un mot à côté d'un seul point (ambre
  seulement pour « T'attend »), `1/5 livrés` en mono, son âge, la flèche sous le pointeur. Terminées, des lignes :
  l'anneau, le titre, ce qui a été livré, l'âge. Sans rien : ma mascotte, une phrase, « Nouvelle discussion ». Une icône par page (`PAGE_ICON`, `shell/placeIcon.tsx`), la même dans la barre
  latérale, la tête de la page et l'onglet.
- **Un outil** s'ouvre dans le volet de droite sous **une barre de 40 px** (`PaneHead` : son icône et son nom à
  600, « Réviser la fondation » à droite, l'amorce au survol), ses onglets texte de 36 px avec leur compte sur une touche, ses listes en lignes `Row variant="pane"` de 40 px avec
  l'icône de leur sorte (une clé pour un secret, le glyphe Figma pour un fichier, un livre pour une décision, un
  carnet pour une mémoire), ses formulaires en champs de 36 px sous une étiquette à 500, son geste principal
  plein. Un titre de section dans une page (`SectionTitle`) en `text-heading`, Figtree à 600.
- **Son icône** (`project/iconDialog.tsx`, Theo, 2026-11-19) : un clic sur son carré dans l'aperçu ouvre une petite
  fenêtre — le carré et d'où il vient en une ligne (« Image choisie », « Chemin : ios/…/Icon-1024.png », « Trouvée
  dans le dépôt : … », « Logo du design : … »), puis l'image choisie dans Jarvis (à soi seul, elle passe avant tout),
  puis le chemin dans le dépôt (`icon:` de `.jarvis/jarvis.yaml`, partagé, laissé à committer) en champ mono avec son
  aperçu à côté, « Parcourir… » ouvert sur le dépôt, l'erreur en une ligne rouge (hors du dépôt, absent, pas une
  image), « Revenir à la recherche automatique » ; au pied, sous un filet, ce que Jarvis trouve seul. L'ordre :
  l'image, le chemin, l'icône de l'app (iOS, Android, Expo, macOS), le logo du design, celle du site, l'initiale
  (`main/projectIcon.ts`, `main/repoIcon.ts`). Un logo tracé en `currentColor` prend l'encre du carré.
- **Mémoire** : ce que ses sessions ont retenu (une mémoire par projet, dans son dépôt) ; « Modifier » ouvre son
  fichier, « Supprimer » demande une seconde fois. Quand une session retient quelque chose, un toast « Mémorisé »
  ouvre la fenêtre du projet sur Mémoire ; l'index (`MEMORY.md`) ne se montre jamais. `openApp('memory', projet)`
  ouvre la fenêtre du projet sur cette entrée.

## L'installeur

`setup/wizard.tsx`, `installer.tsx` : la structure du programme d'installation d'époque, gardée (Theo : « il faut
envisager plus d'étapes »), dans la peau du bureau. Une fenêtre de 880 × 600 :

**Étape par étape, trois chemins** (Theo, 2026-10-26 : « reprendre les codes de l'installation d'une app sur un OS ») :
d'abord **la scène** (`kindScene.tsx`, `kindCard.tsx`, `kindArt.tsx`, `kindScene.css`, sur le sol commun des scènes —
« Les scènes » ; Theo, 2026-11-18 : « très
moche », « vraiment attractive et plus sensationnelle »), une page au lieu de Bienvenue puis Type. **L'entrée**, en
moins d'une seconde : la mascotte au centre (64 px) apparaît, ses yeux glissent vers toi, puis suivent le pointeur ; le
titre « Que veux-tu faire ? » s'écrit lettre à lettre (`heading-2xl`, 30/36) ; une amorce d'une ligne ; les trois
cartes montent l'une après l'autre (80 ms d'écart). Derrière, une trame de points pâles éclairée d'en haut. **Trois
cartes** — « Importer un projet », « Créer un projet », « Refaire une app » — chacune avec son dessin animé, en code, aux
encres de l'app, une seule touche d'accent : **Importer**, un dossier où une feuille de code défile, chaque ligne
s'allume en passant la bande où je lis, puis reste lue — au survol le dossier s'ouvre et la feuille monte ; **Créer**,
une page blanche sur une trame de points où un pointeur pose le squelette d'une app bloc par bloc ; **Refaire**, un
iPhone dont les écrans défilent, puis une version plus nette glisse par-dessus. Au repos ils tournent lentement (×0,35)
et un peu éteints ; sous le pointeur ou le focus du clavier, à pleine vitesse, et les trois étapes du chemin (01 02 03)
prennent la place de l'amorce. Sous le pointeur aussi : une lumière qui le suit dans la carte, son filet éclairé près de
lui, une inclinaison de 5° au plus ; une grande lumière pâle suit le pointeur sous les cartes. **Un clic lance le
chemin** — ni case ni « Suivant » — : la carte grandit jusqu'à remplir la page, et la première page du chemin en sort.
← → (et ↑ ↓) passent d'une carte à l'autre, ↩ lance, Échap annule ; au pied, ces touches à gauche, « Annuler » à droite.
Transformations et opacité seulement ; un dessin hors de l'écran ou une fenêtre cachée s'arrêtent ; si le Mac demande
moins de mouvement, rien ne bouge et chaque dessin montre son moment parlant.

**Les pages d'après, jusqu'à ce que le projet existe** (`start.tsx`, `startPage.tsx`, `sourcePicker.tsx`,
`repoCards.tsx`, `folderPages.tsx`, `importPages.tsx`, `startPage.css` ; Theo, 2026-11-18 : « c'est si décevant les
pages d'après quand on choisit d'importer un projet ») : le même sol de scène, jamais un formulaire. **Chaque page**
(`StartPage`) : en haut, discret, **le fil du chemin** — un point par page (● ━ ○), la page en cours étirée, les faites
grises (un clic y revient), celles à venir creuses, le nom de la page en cours à côté, en `text-xs` pâle ; la mascotte
(40 px) qui suit le pointeur ; le titre au centre qui s'écrit (`heading-2xl`) ; une amorce d'une ligne, équilibrée ;
puis **un grand champ au centre** (44 px, le coin des cartes) ou **des cartes**. **Un clic sur une carte avance** : elle
grandit jusqu'à remplir la page (`growCard`, la même que la scène des chemins) et la page suivante en sort ; un bouton
fait monter la page suivante ; « Précédent » la fait glisser depuis la gauche. Au pied, les touches à gauche, « Annuler »,
« Précédent » et, seulement quand un clic ne suffit pas, le bouton plein et son ↩.

- **Importer — « Où est le projet ? »** : deux sources en onglets, « Sur ton Mac » / « Sur GitHub », un grand champ de
  recherche, puis **les dépôts en cartes vivantes** sur trois colonnes qui défilent sous le champ, fondues en haut et en
  bas : le logo du projet quand il en a un (celui que Jarvis trouve déjà, `ProjectSquare`), son nom, son dossier en
  petit, coupé par le début (c'est la fin qui le distingue), ses stacks lues comme sur la page du projet (logo et nom),
  sa dernière activité ; un dépôt déjà dans Jarvis est grisé, « Déjà dans Jarvis », et ne se prend pas. La première
  carte, en pointillés : « Un autre dossier », la fenêtre du Mac. ↓ du champ va aux cartes, ← → ↑ ↓ entre elles (une
  carte grisée garde sa case et se saute), ↑ du premier rang remonte au champ, ↩ dans le champ prend le premier dépôt
  trouvé, Échap le vide.
- **Sur GitHub** : les dépôts de la personne et de ses organisations (`gh`, en lecture), les mêmes cartes : la photo du
  compte (ou le logo du clone quand il est là), le nom, le compte, la description sur deux lignes, le langage, le dernier
  push, un cadenas s'il est privé ; les comptes en onglets fondus à droite quand ils débordent. Un dépôt déjà cloné ici
  dit « Déjà sur ton Mac » et prend son dossier. Pendant la lecture, la phrase scintille (« Je lis tes dépôts
  GitHub… ») ; sans `gh`, déconnecté ou sans réponse, une phrase qui dit quoi faire (et « Réessayer »).
- **« Où le cloner ? »** : le dépôt sur une ligne, puis le dossier dans le grand champ, prérempli sous les dossiers où
  Jarvis cherche (`~/Sites/<organisation>/<dépôt>`, ou `~/Sites/<dépôt>` pour son propre compte), « Changer… » pour la
  fenêtre du Mac ; sous le champ, ce qu'est le dossier (« Un nouveau dossier : je le crée. », vide, ou pris : en rouge,
  et le bouton s'éteint — jamais dans un dossier qui n'est pas vide). « Cloner ici » : la barre se remplit et je dis où
  j'en suis (« Je clone… 45 % ») ; une erreur se dit en clair (l'accès, le dossier, le réseau, un dépôt introuvable), le
  bouton reste là pour réessayer ; partir pendant le clone l'arrête et retire ce qu'il avait écrit. Puis l'import
  continue comme pour un dépôt du Mac.
- **« D'autres dépôts pour ce projet ? »** : les dépôts pris en pastilles sous l'amorce (le principal nommé, son rôle
  dans l'infobulle ; les autres « Rendre principal » au survol et une croix), puis les mêmes sources et les mêmes
  cartes : un clic ajoute (la carte garde son filet allumé et sa coche), un second retire. « Passer », ou « Continuer »
  dès qu'il y en a un.
- **Déjà préparé** (`.jarvis/` présent) : ce que j'ai trouvé en pastilles mono, puis deux cartes — « L'ajouter tel
  quel » (ouvre le projet), « Refaire une passe » (la révision) ; « Précédent » revient au dépôt, pour un import par
  erreur. Sinon, l'analyse, ce que j'ai compris, l'entretien.
- **Créer — « Où créer le projet ? »** : un grand champ, le nom ; dessous, le dossier qu'il fera (`~/Sites/<nom>`) et
  « Changer… » (la fenêtre du Mac : un dossier vide, ou un nouveau) ; un dossier qui n'est pas vide est refusé en rouge,
  avec le chemin vers « Importer » ; « Créer le projet », puis l'entretien, dont le chapitre « Créer », qui décide de
  tout le reste.
- **Refaire — « Quelles apps refaire ? »** : un grand champ où l'on colle les liens App Store, chaque app lue devient
  une carte (son icône, son nom, son éditeur, une croix) ; puis le dossier, comme pour créer, puis la discussion.

**Puis l'enquête, en conversation** (Theo, 2026-10-26 : « l'installation devrait être une conversation, et Jarvis mène
une véritable enquête un peu comme grilling ») : une fois le projet créé, la page de l'installeur devient la
conversation (la même que celle d'une mission : ce que je lis, ce que je comprends, mes questions par rondes dans
leur carte, tes réponses dans tes mots) ; plus de pages à tourner ni de « Précédent / Suivant ». **Sur le sol des
scènes, comme les pages d'avant** (`wizard.tsx`, `InstallerFrame` `scene` ; Theo, 2026-11-18 : tout l'ajout d'un projet
d'un seul tenant) : la trame de points et la lumière qui suit le pointeur derrière la colonne et la conversation.

- **L'ouverture** (`SetupOpening`, `setupLive.tsx`) : tant que je n'ai rien dit, au milieu, la mascotte au travail, le
  nom du projet qui s'écrit, une ligne de ce qui vient (« Je lis pocket pour comprendre ce qui existe déjà. ») ; elle
  part dès ma première ligne. Avant que la session soit là, la même, « Je prépare la mise en place… » (ou, en rouge,
  pourquoi elle n'a pas démarré).
- **Ce que je fais** (`SetupNow`), à la place de la ligne qui dit « Jarvis écrit… », au-dessus de la zone de saisie,
  seulement quand je travaille et que rien ne t'attend : **une image du travail lui-même**, les dessins de la scène des
  chemins (`kindArt.tsx`, dans leur allure vivante, `kind-art-alive`) — je lis le dépôt : la feuille de code sort du
  dossier, chaque ligne s'allume en passant la bande où je lis ; je pose le squelette : l'app se construit bloc par
  bloc — sinon mon visage au travail ; puis la phrase à la première personne qui luit (« Je lis le dépôt… », « Je pose
  le squelette du projet… », « J'avance sur « Le produit »… ») et, dessous en mono pâle, l'appel en cours ou ce que
  font mes aides. Jamais un tourniquet.
- **La colonne** (`flowColumn.tsx`), 288 px, sur un voile du sol : **la timeline d'étapes** (« La timeline d'étapes ») du
  workflow, son nom et `12/22` en tête ; l'étape en cours sur sa carte, ses parties en pastilles, dessous en mono pâle
  l'appel en cours ou ce que font mes aides (le même que « Ce que je fais ») ; **ambre si une question y attend** (et
  « t'attend » sur sa phase). La colonne suit l'étape en cours.
- **À droite, rien tant que le code n'a pas bougé** (Theo, 2026-10-26 : « tu crois que ça donne envie de lire ? ») ;
  dès qu'un fichier change, l'arbre du projet (`SetupFiles`, 360 px, sur toute la hauteur) avec ce que la mise en
  place a écrit marqué, un clic ouvre le fichier dessous. Ce que l'enquête a appris se dit dans la conversation,
  jamais une seconde fois ici. Une session arrêtée : « Reprendre ».

**La fin** (`arrival.tsx`, `applyCard.tsx`, `applyTrail.tsx`), quand la session a dit son workflow fini et que rien
n'attend, est une scène **sur toute la largeur de la page** (Theo, 2026-11-18 : « dommage que sur ce dernier écran ce
soit tout sur une seule colonne », « mettre plus en avant le fait d'ouvrir la PR ») :

- **la tête, compacte** : la mascotte (48 px) qui se tourne vers toi, « scannoo est prêt » qui s'écrit, le produit en
  une ligne, les phases cochées tour à tour sur une ligne ;
- **juste dessous, la carte de la PR, en héros** : une carte de la largeur de la page, à plat, sa lumière sous le
  pointeur ; son signe dans un carré, ce qu'elle fait en mots simples et pourquoi ça compte — « Tout ce qu'on a posé vit
  sur la branche jarvis/setup. Une fois fusionnée dans main, chaque discussion et chaque mission partiront de là. » —,
  `jarvis/setup → main` discret à droite ; **le chemin en une ligne**, vivant : Branche prête — Envoyée — PR ouverte —
  Fusionnée — main à jour (coche tracée, anneau qui tourne, triangle rouge et les mots de git ou de GitHub dessous sur
  un échec ; une étape sous l'autre quand la page est étroite) ; puis **un seul grand bouton plein**, le geste suivant,
  son ↩ : « Ouvrir la PR sur GitHub », « Réessayer », « Relire la PR sur GitHub », puis, **la PR fusionnée** (lue sur
  le dépôt distant), « Mettre à jour main » — jusqu'à « main est à jour, la fondation est là ». Un projet sans dépôt
  distant : le formulaire du nouveau dépôt dans la même carte. Dessous, à droite, « Ouvrir le projet » et « Ouvrir une
  première discussion », plein (et son ↩) une fois la fondation dans main ;
- **puis le corps en colonnes** (deux ou trois selon la largeur, une seule en étroit) : **ce qu'on a décidé**, une
  petite carte à plat par enjeu tranché, ce dont il s'agit en petit au-dessus de ce qu'on a décidé ; à côté, **à
  compléter plus tard**, une carte d'une ligne par point, « En parler » au bout ; puis **les parties** sur toute la
  largeur, une carte chacune, son rôle et ses stacks en étiquettes (celles de l'aperçu d'un projet). Les deux groupes
  sont ceux que la session déclare (enjeux, parties), jamais devinés du texte.

Rien ne bouge si le Mac demande moins de mouvement : tout est là, entier.

**Après la fin** (`main/mainSync.ts`, `lib/mainSync.tsx` ; Theo, 2026-11-18 : la PR fusionnée sur GitHub, son `main`
local dix commits en retard, Jarvis disait encore « à appliquer ») : dans la barre, le mot au bout du projet dit où en
est sa mise en place — « PR à ouvrir », « PR à fusionner » (un clic ouvre la PR), « main à mettre à jour » (un clic le
met à jour) —, en gris discret, souligné sous le pointeur. **Mettre main à jour**, de la fin, de la barre ou de l'aperçu,
ne fait qu'avancer `main` sur celui de GitHub, et seulement sur `main`, sans changement en cours ni commit à soi ;
sinon rien ne bouge et je dis pourquoi (« Des changements sont en cours sur scannoo : je ne touche à rien »).

## Les réglages

`settings/window.tsx` : le cadre de la fenêtre d'un projet. Pas de bande : la barre de la fenêtre dit « Réglages » et,
en mono gris, le Jarvis qui tourne et son commit ; une colonne de 200 px groupée sous de petits titres en sans à
500 gris (Jarvis, Comptes, Agents, Machine), une icône par entrée ; la section à droite sur 800 px au plus, 32 px
de côté, comme le 22 octobre : son nom en `text-heading` à 600 en encre forte, sans icône, une amorce grise d'une
ligne ; ses champs et ses listes en lignes de 40 px — 44 sur deux lignes, l'étiquette à 500 en encre forte, la
description en `text-small` grise d'une ligne, l'icône de leur sorte, le contrôle à droite — **réunies dans un
cadre** au filet de 1 px, un filet fin entre deux (`components/settings/section.tsx`), des segments texte de
28 px sur un creux pour un choix parmi deux à quatre, sans couleur. Un compte (Claude, GitHub, Figma) est **une
carte vivante à plat**, celle de la bienvenue (`AccountCard` `flat calm`) : sa photo ou son initiale à 40 px, son
nom, une ligne grise (forfait et fenêtres, @login et où dort le jeton), et à droite « Connecté » ou « Utilisé » et
sa coche qui se trace, ou son mot ambre ; ses gestes juste avant (Utiliser, Se connecter, Changer…), ceux d'un
compte connecté qui servent rarement (Se reconnecter, Oublier) sous le pointeur ou au clavier ; ce qu'on y fait
sous un filet (le code GitHub, un jeton), les lignes d'un compte Figma (Affichage, Accès MCP) aussi. Un état
(compte connecté, droit manquant, identifiant en clair) passe par `StateLabel`. Un fichier de configuration
(le `.mcp.json` d'un projet) n'est pas un bloc brut : ses entrées sont des lignes de réglage, et le fichier une
dernière ligne dont l'action « Modifier le fichier » l'ouvre dans l'éditeur. **Éditeur par défaut** (Machine ›
Éditeurs, `lib/editors.ts`) : partout où l'on ouvre un fichier, l'éditeur par défaut est l'action directe,
« Ouvrir dans un autre éditeur… » le sous-niveau. L'inventaire MCP et l'organigramme des skills prennent toute
la place. Un workflow ouvert s'y lit sur la timeline d'étapes, décrite plutôt que
jouée (« La timeline d'étapes »). `openSettings(section)` ouvre la fenêtre sur une section.

**Une page de travail, pas une scène** (Theo, 2026-11-18 ; `settings/settings.css`) : ni sol, ni entrée qui retarde ;
le vocabulaire des scènes et un mouvement qui dit quelque chose. **La plaque de la colonne glisse** d'une entrée à
l'autre (`useGlide` en colonne, la plaque des onglets) ; la section choisie **arrive** (`scene-arrive-page`), celle
sur laquelle la fenêtre s'ouvre est déjà là ; son titre à l'encre forte. Ses cadres sont ceux des panneaux de la
bienvenue (le coin d'une carte, le filet qui s'éclaire sous le pointeur), une ligne dedans carrée. Les segments
(densité, langue, filtre MCP, vues des skills, durée d'un jeton) font glisser leur plaque. **Un champ qui a le
focus** s'entoure d'une lumière douce, sans couleur ; ce qui s'ouvre en place (« Ajouter un dossier », « Modifier »,
un jeton, les parties d'une entrée) se déplie depuis son haut. **L'interrupteur** (`ui/switch.css`) : le bouton
file d'un bord à l'autre, dépasse à peine et revient, s'étire sous le doigt. Une case cochée fait sauter sa coche ;
« Par défaut » d'un éditeur trace la sienne. **Le tableau des worktrees** garde sa forme : la ligne choisie sur le
fond de la sélection, celle qu'on supprime avec une lumière qui passe dessus, puis elle part sur la droite et celles
d'en dessous remontent (`useFlip`). Une liste vide qui attend un premier geste prend l'état qui invite (un dossier
qui se range, un tableau de design qui s'assemble, une loupe qui passe) ; « Je lis… » reste une ligne grise. Sous
`prefers-reduced-motion`, rien ne glisse ni ne s'ouvre.

**Les petites fenêtres** suivent les mêmes pièces : le gestionnaire des tâches (⌘⇧Échap : onglets texte avec
leur icône, lignes de 36 px avec le mot d'état et son signe, mémoire et tokens en mono à droite, « Basculer vers »
et « Fin de tâche » avec leur icône) ; la consommation (des barres horizontales de 6 px d'une seule teinte : le
nom sur 120 px, la barre, les tokens et la part en mono, le total sous un filet) ; la demande de secret (la clé
dans le titre, le nom sur un rang, la valeur en champ de 36 px, « Ranger » plein avec le cadenas, « Ne pas
donner » au verre) ; la palette ⌘K (560 px, un champ de 44 px en tête avec la loupe, des lignes de 36 px avec le
carré d'un projet, le signe d'une mission, l'icône d'une application, la sorte en mono gris à droite, la ligne
éclairée sur la surface levée, une bande de touches au pied) ; le navigateur (une barre de 44 px, ses boutons à
32 px, l'adresse en mono sur un creux avec son globe) ; la boîte d'erreur (`errorDialog.tsx` : le titre en bande,
le mot de la machine en mono sur un creux, « Réessayer », « OK », pas d'icône).

## Ce qu'on lit dans une fenêtre

**Lire un message** — une mesure de 70 ch, `text-reading`, une ligne de 1,6 à 1,65 et de l'air entre les
paragraphes, en encre de lecture. Jarvis écrit pour être survolé : l'essentiel d'abord, des listes, des titres
quand c'est long.

**Code dans une phrase** — `calc.js`, `divide` : une pastille mono, un fond doux (l'encre à 8 %), sans bordure ni
rayon — vingt dans un paragraphe ne font pas un damier (`.prose code`).

**Bloc de code** — `CodeBlock` (`components/content/code.tsx`), dans tout le Markdown que Jarvis affiche : coloré
par Shiki (grammaires de VS Code, couleurs sombres), dans notre cadre — le fond du bloc, un filet, angles droits,
mono 12 px ; une ligne trop longue défile dans le bloc, jamais la fenêtre. Sans langage nommé, le bloc reste en
mono sans couleur.

**Un document** (ticket, plan, note : `.doc`) prend la typographie dense de GitHub et d'une issue Linear : des
titres à 18 / 15 / 14 px à 600, un h2 qui ouvre sa section sur un filet, un corps `text-reading`, des listes
serrées, une mesure de 72 à 78 ch alignée à gauche (Primer : 80 caractères au plus [29]). Un document n'a jamais
de titre d'affiche.

**Diff** — les fichiers modifiés d'une mission ou d'une mise en place, sur le modèle de « Files changed » d'une
PR [11][22] : une ligne mono par fichier avec son `+n −m`, son diff unifié à la demande (numéros ancien / nouveau,
signe, ligne en mono, en-tête de bloc `@@` sur le creux). Au-delà de 1 500 lignes, un diff se coupe et le dit. Lu
par `git` depuis l'ancêtre commun avec la base distante — le même point qu'une PR.

**Démo** — une démo bloquée ou ratée ouvre sur son résumé : « Pourquoi », puis « À faire de ton côté », un geste
par ligne ; dessous le scénario, une étape par ligne façon GitHub Actions (chevron, signe d'état en gris, numéro
mono, le geste, la durée mono), qui s'ouvre sur « Geste », « Attendu », « Vu » (en rouge sur un échec) et sa
capture.

**Une liste vide** est une composition centrée (`EmptyState` : l'icône à 32 px, une phrase, le geste) dans un
volet ; une ligne grise (`EmptyRow`) dans une liste qui partage sa place : « Aucune mission ici pour l'instant :
dis à Jarvis ce que tu veux faire. » Jamais un paragraphe ni une illustration.

## Formats

`src/shared/format.ts`, testés. Composants : `Ident`, `RelativeTime`, `Facts` (`components/ui/misc.tsx`).

| Donnée | Format | Source |
|---|---|---|
| Identifiant de ticket | `BAS-12` : préfixe de 3 lettres tiré du nom du projet + numéro séquentiel par projet, en mono | Linear ENG-123 [4] |
| Temps relatif | `à l'instant`, `4 min`, `2 h`, `3 j`, date absolue au-delà de 30 j ; date complète en info-bulle | Primer RelativeTime [25] |
| Durée | `53 s`, `2 min 13 s`, `1 h 04` | GitHub Actions [9] |
| Jetons | `812`, `42 k`, `1,2 M` | Zed, Copilot [22][17] |
| Diff | `+81 −3` (vrai signe moins), vert et rouge | GitHub, Zed [22] |
| Progression | une case par étape + l'étape en clair : `▪▪▪▫ Code 2/5` | liste de cases Linear / Copilot [7][18] |
| Place d'un dossier | `8,2 Go`, `340 Mo` | la corbeille |
| Git | `3 modifiés · 2 à pousser · 18 à tirer` : trois choses différentes | `gitMoves` |
| Faits | `branche · …/worktree · 3/4 tickets livrés · +81 −3`, un point médian entre chaque | `Facts` |

Le numéro d'un ticket est posé à sa création et ne change jamais ; le préfixe se dérive du nom du projet à
l'affichage. Pas de prose quand un chiffre suffit : « 3 t'attendent », pas « 3 tickets ont besoin de ton
attention » [12][28]. **Jetons** : ce qu'une conversation a consommé, sous-agents compris — entrée neuve, mise en
cache et sortie, chaque message compté une fois (`main/transcript.ts`) ; les relectures du cache restent à part :
chaque tour relit tout le contexte, et les compter ferait d'une heure de travail des millions qui ne disent rien.
**La part du forfait** : ce qui reste de la semaine, en pour cent ; pas de dollars.

## Rédaction

Casse de phrase, un verbe en tête des boutons, pas de point d'exclamation, des points de suspension pour ce qui
ouvre une suite (« Supprimer… ») [28][32]. Un seul bouton plein par écran ; les autres au verre ou nus.
**Jarvis parle à la première personne** : « Je lis le dossier », « Je n'ai pas pu lire tes projets », jamais
« Jarvis est en train de… » ; il tutoie. Un appel d'outil fini se dit au passé composé en une phrase (« A lu 4
fichiers »), en cours au présent (« Lit ») ; la ligne vivante à la première personne (« Je lance pnpm test »). Un
état vide ou inconnu se dit en mots (« Aucun quota connu pour l'instant… »), jamais par un tiret ni une case vide.

## Raccourcis

Un raccourci s'affiche à côté de l'action qu'il déclenche — entrée de menu, bouton, info-bulle d'un contrôle — pour
qu'on l'apprenne en le voyant [14][34] (`Shortcut`, `components/ui/misc.tsx` ; `Key` dans les menus, en mono
pâle sur une touche), et la liste entière vit dans le menu « Jarvis », sous « Raccourcis ». Jamais quand on écrit
dans un champ.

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
| `↩` / `⌘↩` | dans l'installeur : « Suivant », hors d'un champ / partout ; dans un dialogue : valider |
| `Échap` | fermer ce qui est ouvert par-dessus (menu, vue d'ensemble, boîte, installeur) |

## Histoire

Du 15 au 22 octobre, Jarvis a trouvé sa peau : la direction des **cellules** (des cases vivantes, angles droits,
Carbon, Martian Mono, `.scratch/da-cellules/`) puis, le 22, cette peau — un fond neutre et dense, quatre surfaces,
la couleur aux états. Du 23 au 26, des détours : un **bureau façon Windows XP et Messenger** (le 23), une peau
moderne « OS angulaire » (le 24), une journée **Windows 10** et « un seul système » revertée le soir (le 25), la
**toile grise** à un accent et ses rayons de 4 à 10 px ([029](../decisions/029-toile-grise.md), le 25 au soir),
puis une **hiérarchie typographique 12 → 24** (le 26). Le 26 octobre, Theo revient à la peau du 22 (branche
`feat/retour-ui`) en gardant ce que les détours ont bâti de bon : **la structure du bureau OS** — le bureau, les
fenêtres et leurs cinq règles, la barre, la conversation, la question, la mission, le projet, l'installeur, les
réglages. La peau XP reste un easter egg (`atelier:os` = `xp`, par ⌘K en tapant « xp »). Les décisions renversées
et l'historique git gardent le reste.
