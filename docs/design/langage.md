# Le langage visuel de Jarvis

Octobre 2026. Ce document fixe la forme de Jarvis. Chaque règle renvoie à
[la recherche](../recherche/ux-outils-dev.md) : les numéros entre crochets sont ses sources.
Le code vit dans `apps/atelier/src/renderer/src/index.css` (les tokens),
`components/design/` (les composants) et `src/shared/format.ts` (les formats).

**En une phrase** : un vieux bureau de travail où chaque mission est un contact (voir « Le bureau »,
qui fixe la forme depuis le 2026-10-23) ; la couleur d'état ne sert qu'à dire un état, et toujours
avec un mot ; tout ce qui vient de la machine s'écrit en mono.

## Le bureau (direction du 2026-10-23)

**En une phrase** : Jarvis est un vieux bureau de travail, façon Windows Live Messenger. Chaque projet
est une icône sur le bureau ; ses missions sont des contacts, chacune avec son statut et son message
perso ; une conversation par mission, dans sa fenêtre ; une barre des tâches, un gadget et des
notifications qui disent ce qui t'attend (Theo, 2026-10-23 : « une DA comme MSN, en repartant sur
des composants OG », « un projet = un onglet sur le bureau », « il va falloir être bon sur l'UX et
l'UI, il ne faut pas se perdre »). Maquette de référence : `Bureau Jarvis`
(https://claude.ai/artifact/BRnb1kNjT1ouEWGvgJ7sRG).

Cette section **remplace**, pour la forme, « Surfaces », « Cases vivantes », les polices de
« Typographie », les rayons de « Densité », les neutres et le bouton primaire de « Couleur », et
l'interdit des dégradés dans « Icônes ». Elle **garde** le sens : le vocabulaire fermé des états et
leurs conditions, l'ambre réservé à « t'attend », jamais la couleur seule, deux endroits au plus par
écran pour une couleur d'état, la mono pour ce qui vient de la machine, les formats, la rédaction, et
Jarvis qui parle à la première personne. Les sections plus bas restent vraies pour tout ce qu'elles
disent du sens ; là où elles parlent de forme, celle-ci l'emporte.

### Les six règles, avant toute forme

1. **La métaphore sert, elle ne décore pas.** Chaque élément d'époque garde sa fonction : le statut
   dit l'état de la mission, le message perso ce qu'elle fait, la barre des tâches ce qui est ouvert,
   la notification ce qui t'attend, le wizz ce qui bloque. Rien de factice : pas de bouton qui ne fait
   rien (le « □ » d'une fenêtre l'agrandit vraiment), pas d'icône du bureau pour faire joli.
2. **Ce qui t'attend se voit d'où que tu sois** : le gadget, le bouton de la barre des tâches qui
   clignote, la notification. Jamais besoin de chercher une fenêtre pour le savoir.
3. **Pas de fouillis de fenêtres.** Jarvis range : la messagerie d'un projet à gauche, la
   conversation à côté ; une conversation ouverte remplace la précédente, sauf si tu la détaches.
   Tout se rejoint au clavier : ⌘K partout, un raccourci pour passer d'une conversation à l'autre.
4. **Une information, un seul endroit, la même partout.** L'état d'une mission vient des mêmes faits
   dans la liste, le gadget, la barre des tâches et la conversation : déduit de ce que Jarvis
   constate, jamais d'une étiquette à entretenir.
5. **Le brillant habille le cadre, le contenu reste net.** Dégradés, reflets et arrondis vont aux
   barres de titre, aux boutons, aux avatars, au gadget, à la barre des tâches. Le texte d'une
   conversation, un plan, du code, un diff : fond blanc, texte sombre, contraste AA, rien autour.
6. **Le travail sérieux prend la place.** Lire un plan, un diff, une démo : la fenêtre s'agrandit à
   tout le bureau, sans fioritures ; le bureau revient quand on la réduit.

### Composants : shadcn d'abord, l'époque par-dessus

On ne réécrit pas un composant : on prend celui de shadcn pour son comportement (clavier, focus,
accessibilité) et on lui pose le style du bureau (Theo, 2026-10-23 : « on reste sur les libs de
composants, on part des composants shadcn pour appliquer le style par-dessus »). Sur-mesure
seulement quand shadcn n'a pas d'équivalent, et alors construit sur ses primitives (Radix).

| Élément du bureau | Base | Ce qui change |
|---|---|---|
| Fenêtre et sa barre de titre | `Card` (sur-mesure : déplacer, réduire, agrandir) | cadre bleu clair, barre de titre en dégradé, boutons réduire, agrandir, fermer |
| Bouton « gel » | `Button`, variantes `gel` et `gel-vert` | reflet en haut, dégradé coupé à mi-hauteur, bord plus foncé |
| Avatar d'une mission | `Avatar` | cadre brillant à la couleur du statut ; dedans, la piste de la mission (un carré par ticket) |
| Groupes de contacts | `Collapsible` | titre gras, triangle, compte entre parenthèses |
| Message perso, recherche | `Input` | bord bleu clair, italique gris au repos |
| Menu « jarvis » | `DropdownMenu` | bandeau bleu en tête, ton nom et ton avatar, pied bleu |
| Notification | `sonner` (`toast.custom`) | petite fenêtre qui monte au-dessus de l'horloge, barre de titre bleue |
| Gadget du bureau | `Card` | verre sombre arrondi, reflet, barres de progression brillantes |
| Onglets d'une fenêtre | `Tabs` | onglets à l'ancienne, l'actif blanc et relié au contenu |
| Zone de saisie | `Textarea` | bord bleu clair, halo bleu au focus |
| Menus contextuels, infobulles, ⌘K | `ContextMenu`, `Tooltip`, `Command` | fond blanc, bord bleu clair, survol bleu plein texte blanc |

### Les statuts, à la manière de Messenger

Le cadre de l'avatar dit le statut, comme le cadre vert, rouge ou orange de Messenger, mais avec
**nos** couleurs d'état. Le rouge reste à l'erreur : une mission au travail n'est pas « occupée » en
rouge.

| Statut | Cadre | Mot | Condition |
|---|---|---|---|
| Disponible | vert | « Disponible » | en discussion : le cerveau attend que tu lui parles |
| Au travail | bleu (`--etat-actif`) | « Au travail » | un agent tourne, ou le cerveau réfléchit |
| T'attend | ambre (`--etat-attention`) | « T'attend » | une question ouverte, ton test, ton oui |
| Bloquée | rouge (`--etat-danger`) | « Bloquée » | une étape a échoué trois fois, ou une démo cassée |
| Terminée | gris | « Terminée » | tous ses tickets livrés |

Toujours le mot avec le cadre, entre parenthèses après le nom : « Des quantités justes (Au travail) ».
Le wizz est réservé à ce qui bloque un travail en cours : ton oui pour la prod, une démo cassée.

### Couleurs

| Token | Rôle | Valeur |
|---|---|---|
| `--bureau-ciel` | le fond du bureau | dégradé bleu, `#8ec4f2` → `#2a64b3`, collines vertes en bas |
| `--fenetre` | le fond d'une fenêtre, et de tout ce qu'on lit | `#ffffff` |
| `--fenetre-bord` | le cadre d'une fenêtre | `#8fb3d9` |
| `--bandeau` | barres de titre, bandeaux, barres d'outils | dégradé `#f4f9ff` → `#cde0f4` |
| `--encre` | le texte | `#1b2b3a` |
| `--encre-douce` | messages perso, métadonnées | `#5b6b7c` |
| `--lien` | liens, « ✉ 2 missions t'attendent » | `#1f5fbf` |
| `--survol` / `--selection` | survol et sélection d'une ligne | `#e8f2fd` / `#cfe4fb` |
| `--barre-taches` | la barre des tâches | dégradé `#3d84e8` → `#1d5bc6` ; bouton « jarvis » vert `#5cc25a` → `#2f8a2c` |

Les cinq tons d'état restent ceux du haut de « Couleur », en version claire. Clair d'abord, comme
l'original ; un thème sombre (« le bureau la nuit ») viendra s'il est voulu, jamais par défaut.

### Typographie

**Selawik** pour l'interface : la police libre (OFL) que Microsoft a dessinée pour remplacer Segoe UI,
aux mêmes mesures — l'époque sans dépendre d'une police qu'on ne peut pas embarquer. **Cascadia Mono**
(libre aussi) pour la machine. Les tailles de l'échelle restent ; le corps passe à 12 px dans les
listes de contacts, comme Messenger, 13 px dans une conversation, 14 px pour ce qu'on lit vraiment.
Le nom d'un contact en gras, son message perso en italique gris.

### Les fenêtres

Le fenêtrage est un pilier (Theo, 2026-10-23 : « il faut vraiment penser tout de suite le système de
fenêtrage de notre faux OS ») : une fenêtre qu'on ne sait plus remettre en place, c'est le bureau qui
devient un piège. Code : `components/bureau/windows.ts` (les règles) et `window.tsx` (la fenêtre,
posée sur **react-rnd**, MIT, pour le déplacement et le redimensionnement).

- **La zone de travail** : entre la **barre du haut** (36 px, les trois boutons du Mac à gauche,
  « Jarvis » au centre, la recherche ⌘K à droite ; elle déplace la fenêtre de l'app, rien d'autre n'y
  est cliquable) et la **barre des tâches** (34 px, toujours visible). Une fenêtre n'en sort jamais,
  ni dessous, ni hors de l'écran.
- **Quatre états** : à sa place, agrandie à la zone de travail, ancrée à la moitié gauche ou droite.
  Elle garde toujours sa place à elle pour y revenir.
- **L'ancrage, comme Windows 7** : glissée contre le haut, elle s'agrandit ; contre un côté, elle
  prend la moitié. Un aperçu bleu montre où elle se posera. Glisser une fenêtre agrandie ou ancrée
  la décroche à sa taille, sous le pointeur.
- **Restaurer** : le bouton (□ / ❐), le double-clic sur la barre de titre, ⌘↑, ou son bouton dans
  la barre des tâches (qui la réduit si elle est déjà devant).
- **Redimensionner** par les bords et les coins, à sa place seulement ; jamais sous 280 × 220 px.
- **Le clavier** : ⌘↑ agrandir ou restaurer, ⌘← ⌘→ une moitié, ⌘↓ réduire, Ctrl+Tab la fenêtre
  suivante. Jamais quand on écrit dans un champ.
- **Une fenêtre par chose** : rouvrir un projet ramène sa fenêtre devant, sans en créer une autre.
- **La mémoire** : les fenêtres ouvertes, leur place et leur état reviennent au redémarrage.
- **Plusieurs bureaux**, comme les Spaces du Mac : quatre au plus, un pager dans la barre des
  tâches (chaque numéro, ses fenêtres), ⌃1 à ⌃4 ou ⌃← ⌃→ pour passer de l'un à l'autre. Une fenêtre
  vit sur un bureau ; « Envoyer sur le bureau n » dans son menu. Ouvrir une fenêtre d'un autre
  bureau y emmène.
- **La vue d'ensemble** (F3) : toutes les fenêtres de tous les bureaux, en cartes ; un clic y va,
  Échap la ferme. **Ctrl+Tab maintenu**, comme Alt+Tab : le panneau des fenêtres du bureau, Tab
  avance, lâcher Ctrl la ramène devant.
- **⌘D, Afficher le bureau** : toutes les fenêtres réduites, puis ramenées telles quelles. La
  bande tout à droite de la barre des tâches fait de même.
- **Les clics droits** : sur le bureau, une mission dans un projet, ajouter un projet, la vue
  d'ensemble, afficher le bureau, cascade, le gestionnaire des tâches, les réglages et le **fond
  d'écran** (Colline, Ciel, Aurore, Bleu uni, dessinés, sans image) ; sur une barre de titre, les
  gestes de la fenêtre ; sur un bouton de la barre des tâches, sa **jump list** (Windows 7) : les
  missions en cours d'un projet et « Nouvelle mission », le projet d'une mission, réduire, fermer.
- **Le menu « jarvis »** (le bouton Démarrer) : les projets, le navigateur, le simulateur, le
  gestionnaire des tâches, le système, les réglages.
- **Les notifications**, comme Messenger : ce qui se met à t'attendre monte au-dessus de l'horloge,
  un clic ouvre la mission ; une livraison qui attend ton oui est aussi un **wizz** (sa fenêtre
  tremble, une fois). Seulement ce qui change, jamais ce qui attendait déjà à l'ouverture.

- **Le menu jarvis** est le menu Démarrer de XP : un bandeau bleu à l'image de Jarvis ; à gauche les
  projets puis les missions en cours ; à droite les outils ; en bas les raccourcis à apprendre.
- **L'Aero Peek** : survoler un bouton de la barre des tâches montre l'aperçu de sa fenêtre.
- **Le logo du projet** est posé dans le coin de l'icône de toute fenêtre qui lui appartient : le
  repère parmi beaucoup de fenêtres.
- **Les sons** : un carillon quand quelque chose se met à t'attendre, un bourdonnement pour un wizz,
  synthétisés (rien d'enregistré de personne) ; le haut-parleur de la zone de notification les coupe.
- **Les pense-bêtes** : clic droit sur le bureau ; jaunes, écrits à la main, chacun sur son bureau.
- **Le fond** (2026-10-24) : « Colline » par défaut, une colline verte sous un ciel bleu profond et ses nuages en
  traînées, dessinée pour Jarvis dans l'esprit de *Bliss* (la photo de XP appartient à Microsoft : elle n'est pas
  embarquée) ; « Choisir une image… » prend une image du Mac, ramenée à la taille de l'écran, gardée sur ce Mac.
- **Les missions en cours** (2026-10-24) : une boîte du volet de tâches de XP posée en haut à droite du bureau (tête
  blanche à bleu pâle, titre bleu gras avec le compte, chevron rond qui la replie, retenu ; corps bleu pâle), une
  ligne par mission comme un lien du volet : son icône, son titre, son projet, son état en mots et ses tickets livrés.
  Elle remplace le gadget de verre sombre, qui était de Vista.

Les applications du bureau, chacune une fenêtre :

- **La fenêtre d'un projet** : Messenger, ses missions comme des contacts, groupées (t'attend, au
  travail, en discussion, finies).
- **La fenêtre d'une mission** : une fenêtre de conversation Messenger 2009. En haut la scène (son
  image, son nom, son état en mots, son message perso : ce qu'elle fait). À gauche la conversation ;
  à droite **l'Explorateur de la mission** : une vue à la fois, jamais de panneaux emboîtés (Theo :
  « je n'aime pas les multi-fenêtres qui s'emboîtent »). Sa barre : précédent et suivant (⌘[ ⌘]),
  l'adresse (« mission › LAR-6 »), chaque partie un lien ; les vues à un clic (tickets, flux,
  fichiers, livraisons, note). L'accueil : le brief en pense-bête, puis les tickets ; un ticket
  s'ouvre à sa place. En bas, **le volet de détails** dit toujours ce qui tourne (l'agent, ce qu'il
  fait, depuis quand, le dernier fichier modifié) : le direct ne quitte jamais l'écran.
- **La page d'un ticket** : son titre, ses six étapes en barre d'assistant, des onglets en relief
  (Ticket, En direct — le travail de ce ticket seul —, Plan, Démo, Livraison). Son texte en groupes
  repliables avec leur icône : le besoin, l'ouvert et « Fini quand » ouverts, le décidé et le trouvé
  repliés ; « Fini quand » en cases à cocher, cochées une fois le ticket livré.
- **Une discussion** s'ouvre sur la scène de Jarvis (son image, « Jarvis (Disponible) », son message
  perso), « En faire une mission » en bouton gel quand c'est le moment.
- **La recherche** (⌘K) : celle du menu Démarrer de Windows 7 — projets, missions en cours,
  applications, commandes ; Entrée ouvre dans sa fenêtre.
- **Les réglages** : le Panneau de configuration de XP — le volet de tâches bleu, chaque groupe dans
  sa boîte, chaque section un lien avec son icône ; les sections en cadres de groupe. Les comptes : Claude
  (basculer, ajouter, oublier), GitHub, Figma. `openSettings(section)` ouvre la fenêtre sur une section.
- **La page d'un projet** (Fondation, mémoire, Figma, secrets, MCP) : un bandeau bord à bord (son
  icône à cliquer pour la changer, son nom, ses faits), des onglets en relief.
- **L'assistant d'ajout de projet** : le programme d'installation de l'époque (Theo, 2026-10-24 : « reprendre le
  visuel d'installation d'un programme de l'époque, j'adore », « il faut envisager plus d'étapes »). Une fenêtre à la
  taille d'un installeur, ouverte par l'icône « Ajouter un projet », son clic droit, le menu jarvis ; l'icône d'un
  projet dont la mise en place n'est pas finie la rouvre là où elle en était. **Bienvenue** et **Terminé** : l'image
  bleue de Jarvis à gauche, les mots sur le blanc (ce que l'assistant va faire, ce qu'il écrit, que rien ne part sans
  ton accord ; à la fin, ce qui est posé, ce qui reste à compléter, « Appliquer les changements », « ☑ Ouvrir le
  projet »). Entre les deux, **toutes les étapes listées à gauche** (✓ faite, ▶ en cours en gras, • à venir) : le
  code, l'analyse du dossier, ce que j'ai compris, chaque chapitre de la session (son compte de points sous lui),
  Terminé. La page sous **sa bande blanche** (le nom de l'étape, à quoi elle sert, la baguette) ; en bas, sur le
  gris, « Parler à Jarvis » à gauche, « < Précédent », « Suivant > », « Fermer » à droite. **L'analyse du dossier** :
  la barre verte qui défile, ce qu'il lit à l'instant, le journal de ce qu'il a lu (comme les fichiers copiés d'une
  installation). **Ce que j'ai compris** : le produit, les parties en cartes avec leurs logos, ce qu'il a lu dans le
  code et où, combien de points il lui reste à demander — à vérifier avant les questions. **Un chapitre, une question
  par page** : la question, son pourquoi, ses choix en boutons radio comme les options d'une installation (le
  recommandé coché d'office, « (recommandé) » en mots, son coût dessous), un champ pour tes mots, « Je ne sais pas »,
  et dessous le cadre des **points du chapitre** : ce qui est su (lu dans le code ou répondu, avec sa source), le
  point de cette question en gras, ce qui reste. Entre deux questions, « J'écris le chapitre … » avec sa barre et
  son journal. « Parler à Jarvis » ouvre à droite la conversation et les fichiers modifiés. Hors du bureau, l'écran
  plein cadre d'avant reste (« Entretien de mise en place »).
- **La corbeille** (Theo, 2026-10-24) : celle de XP, en bas à droite du bureau, un bac blanc bleuté translucide aux
  flèches vertes du recyclage, des papiers dedans quand un dossier de travail fini peut partir (mission terminée,
  ticket livré, mise en place finie : `purge.ts`). Sa fenêtre est l'Explorateur : « Vider la corbeille »,
  « Supprimer », « Ouvrir dans le Finder » ; les dossiers en colonnes (ce qu'il était, son projet, sa taille, ce qu'il
  garde d'unique) ; une barre d'état. Supprimer demande d'abord ; un dossier qui tient du travail non commité ne se
  coche pas. Quand elle se remplit, **une bulle de XP** monte au-dessus de la zone de notification (jaune pâle, fin
  contour noir, sa pointe, une icône, un titre gras, la case ✕, « Clique sur cette bulle pour ouvrir la Corbeille »).
  Les pièces de XP sont montrées dans la page Système ; leur source : `docs/design/references-xp.md`.
- **La barre des tâches, à côté de la zone de notification** (2026-10-24) : la musique de Spotify comme le mini-lecteur
  de Windows Media Player, derrière un filet gravé — le bouton rond lecture / pause, précédent, suivant, un petit écran
  creusé où défile le morceau (un clic ramène Spotify) ; rien quand rien ne joue (`TaskbarPlayer.tsx`).
- **Les bulles de la zone de notification** disent aussi une **nouvelle version de Jarvis** (celle de Windows Update,
  son bouclier, une fois par version ; un clic ouvre les Réglages sur Jarvis). **Une erreur** qui empêche de lire les
  projets est la **boîte d'erreur de XP** (`ErrorDialog` : le rond rouge et sa croix, les mots de la machine en mono,
  « Réessayer », « OK »).
- **Le gestionnaire des tâches** (⌘⇧Échap) : la mémoire et les tokens par mission, ses agents, un
  graphe de la mémoire ; « Basculer vers » et « Fin de tâche ».
- **Le navigateur** : une page par fenêtre, son titre dans la barre des tâches ; une page qu'une
  session montre ou un lien cliqué dans une conversation s'y ouvre ; la même adresse revient à sa
  fenêtre. **Le simulateur** : une fenêtre en forme de téléphone, à droite, sur serve-sim.

Références libres lues pour ce système : 7.css (MIT, l'habillage Windows 7, la référence de style
des barres de titre et des boutons), XP.css et 98.css (MIT), daedalOS et winXP (bureaux complets,
pour les idées, pas pour le code).

### La hiérarchie d'une fenêtre

Tirée de la recherche sur les logiciels de l'époque (`docs/design/recherche-hierarchie-mission.md`) :

- **Aucune zone sans nom** : chaque section a son titre ou son onglet écrit, jamais une icône seule ; la
  barre d'adresse nomme toujours où l'on est (« Mission › Tickets »).
- **Les tickets en kanban** (Theo, 2026-10-24) : une colonne par état dans l'ordre du parcours — À venir, En cours,
  T'attend, Livrés —, chacune titrée avec son compte ; la colonne dit l'état, la carte dit le ticket. La carte qui
  t'attend est ambre et porte ses boutons ; celle au travail est bordée de bleu avec son agent en direct.
- **Un seul point focal** : la carte qui t'attend quand il y en a une ; ce qu'il faut faire n'est dit qu'une
  fois, sur elle, avec les boutons pour le faire. Le bandeau dit l'état en quelques mots.
- **Le secondaire en bas, en petit, en gris** : la ligne « En direct ».
- **L'attention par le clignotement du bouton de la barre des tâches**, sans son par défaut.

### Les pièces de la conversation

- **Messenger, lisible d'abord** : « Tu dis : » / « Jarvis dit : » une fois par suite de messages,
  aligné à gauche, sans bulles.
- **Une question** de Jarvis est une **invitation** : tête ambre « Jarvis te demande », de vrais
  boutons radio, « recommandé » en badge vert, « Répondre » en bouton gel vert. Réglée, elle dit ce
  que tu as répondu, ou qu'elle est restée sans réponse — jamais l'erreur technique.
- **Un agent** est un invité : il « a rejoint la conversation » pendant qu'il travaille, il « l'a
  quittée » avec son issue ; un clic ouvre son travail au Flux.
- **Ce qui arrive sans que personne parle** (mémoire, interruption, erreur) : une petite ligne
  d'événement, son icône d'abord.
- **Le travail de Jarvis** se replie en arbre de l'Explorateur : la case +/−, l'icône, les mots, la
  branche en pointillé ; une commande dit son issue d'une coche ou d'une croix.
- **La zone de saisie** : sa barre (Wizz, Joindre, les touches), la boîte blanche, « Envoyer » à
  côté ; la **barre d'état** de la fenêtre dit « Dernier message reçu à… » ou « Jarvis est en train
  d'écrire… », et ce que la conversation a consommé.
- **Le flux** est une console d'époque : Cascadia Mono sur gris-noir (jamais du noir pur), l'invite
  qui clignote en attendant, les agents en bleu, le cerveau en or, les échecs en rouge.
- **La note** : le brief en pense-bête jaune, l'historique en journal (un drapeau par décision, une
  ampoule par apprentissage).
- **Une activité vide** montre une icône et ce qui viendra, comme un dossier vide de l'Explorateur.

### Les icônes

**Fugue Icons** (Yusuke Kamiyamane, CC BY 3.0), en 2x (fugue-2x-icons) pour le Retina, posées par
`components/bureau/og.tsx` ; licence et crédit dans `assets/icons/fugue/LICENSE.md` et sur la page
Système. Seules les icônes utilisées sont copiées ; une neuve vient du jeu complet, sous son nom. Les
états restent des pastilles dessinées (`StateIcon`) : brillantes, un signe blanc dedans (▶ ! ✓ × –)
pour se lire sans couleur.

### Formes

- **Arrondis** : 8 px en haut des fenêtres, 6 px en bas ; 3 px aux boutons gel, 4 px aux avatars ;
  10 px au gadget. Les **carrés de la piste** d'une mission restent nets : c'est le logo.
- **Ombres** : une fenêtre flotte (`0 14px 36px` bleu nuit à 45 %) ; une fenêtre inactive se
  désature un peu. Rien d'autre n'a d'ombre.
- **Mouvement** : le wizz (la fenêtre tremble 0,7 s, une fois) ; la notification qui monte ; le
  bouton de la barre des tâches qui clignote tant qu'une mission t'attend ; le crayon « est en train
  d'écrire » quand un agent travaille. Rien d'autre ne bouge, et rien sous `prefers-reduced-motion`.

## Couleur

**Neutres.** Un gris à peine chaud, sans bleu, pour les fonds, les bordures et le texte [1][2].
La barre latérale est un cran en retrait du contenu : plus foncée en sombre, plus grise en
clair [2] (voir « Surfaces »). Les deux thèmes ont les mêmes tokens, et `color-scheme` est posé [12][32].

**Le bouton primaire est neutre** : il est à l'encre (noir en clair, blanc en sombre), comme chez
Vercel et Linear. Le violet est retiré : il disait « IA », il ne disait pas un état [8].

**Cinq tons d'état, un sens chacun** (rôles fonctionnels de Primer [8][12]) :

| Ton | Token | Sens | Exemple |
|---|---|---|---|
| neutre | `--etat-neutre` | rien ne bouge : à faire, en attente, arrêté | cercle pointillé |
| actif | `--etat-actif` | ça travaille, ou c'est sélectionné (focus) | en cours, actif |
| attention | `--etat-attention` | **toi**, tu dois faire quelque chose | t'attend |
| succès | `--etat-succes` | c'est prêt ou c'est réussi | à vérifier, fini |
| danger | `--etat-danger` | ça a échoué | erreur |

Chaque ton a une variante `-texte` (contraste 4,5:1) pour le mot qui l'accompagne. L'ambre est le
seul ton qui crie, et il ne sert qu'à « t'attend » (Linear : ne pas réclamer une attention qu'on
n'a pas méritée [2]). Le bleu du focus (`--ring`) est le seul bleu hors des états.

**Une couleur d'état crie à deux endroits au plus par écran : là où l'on lit l'état, et là où
l'on agit.** Sur BAS-1, une seule chose t'attendait (la démo bloquée, ou une question) et l'écran
la disait sept fois en ambre : l'en-tête, la bannière, l'onglet Démo, « Bloquée » sur la
tentative, la ligne d'arrêt de la session, « Démo : T'attend » dans les propriétés, l'onglet de
session. Quand tout clignote, plus rien n'alerte. Donc :

1. **où l'on lit** : l'état de gestion dans l'en-tête du ticket (« T'attend ») dit *quoi* ; dans
   la liste et le tableau, c'est l'icône d'état de la ligne et l'en-tête de son groupe (on y
   cherche justement ce qui t'attend) ;
2. **où l'on agit** : *un seul* élément dit *quoi faire* — la bannière s'il y a une question ;
   sinon celle de la démo bloquée ; jamais les deux (une seule bannière à la fois).

Partout ailleurs — onglets de documents et de sessions, dock, panneau de propriétés, tentatives
et étapes de démo, étapes et sous-agents du fil de session, l'activité d'une ligne de la liste
(« Question », « Actif ») — l'état est un **rappel** : même icône, même mot, en gris
(`<Etat neutre />`, `<IconeEtat neutre />`). La forme suffit à le lire. Le rouge (erreur) et le
bleu (actif) suivent la même règle : en couleur là où l'on décide, en neutre là où l'on rappelle.
Un message d'échec qui demande une décision (une PR refusée, un lancement en panne) garde son rouge.
Le résumé du tableau, à côté de « Tickets » dans la barre latérale, est en couleur lui aussi : il
est là pour être remarqué — une icône d'état et son compte par état qui a des tickets (t'attend,
interrompus, en cours, à vérifier), rien quand le tableau est calme.
« Interrompue » aussi, sur la carte d'un ticket en cours dont plus rien ne tourne (Jarvis redémarré,
session arrêtée) : il garde sa colonne, et rien ne le relancera sans toi.

**Le diff, seule exception sémantique.** Le vert et le rouge d'un diff (`--diff-ajout-*`,
`--diff-retrait-*`) ne disent pas un état de Jarvis : ils disent « ligne ajoutée » et « ligne
retirée », comme sur GitHub et Zed [22]. Ils ne servent qu'au diff, toujours doublés du signe `+`
ou `−`, sur un fond discret (12 % en sombre, un voile pâle en clair).

**Les phases, seconde exception.** Une session de ticket passe par quatre phases ; chacune a sa
couleur (`--phase-plan`, `--phase-implement`, `--phase-review`, `--phase-demo`) : violet, sarcelle,
mauve, olive. La fondation n'en est pas une : c'est une vérification qui suit la relecture. Elles ne disent pas un état : elles disent
« ce morceau-là appartient à telle phase ». Elles ne servent qu'à deux endroits : la **ligne des
phases** (chaque passage dans une phase est une arche qui quitte la ligne de la session puis y
revient) et la **jauge des tokens** (ce que chaque phase a mis dans le contexte). Toujours avec le
nom de la phase à côté (« Code ⟳2 ») ou au survol. Elles sont
sourdes (chroma ≤ 0,09) et loin des cinq tons d'état : pas de bleu (actif), pas d'ambre (t'attend),
pas de vert franc (succès), pas de rouge (échec). La ligne de la session reste grise (`--trait`).

**Jamais la couleur seule** [12][15][24][32] : un état s'affiche avec son icône **et** son mot.
L'icône seule n'est permise que dans une ligne dense dont le mot est déjà lu juste au-dessus
(l'en-tête de son groupe) ; elle garde alors son mot en info-bulle et pour les lecteurs d'écran.
Le type d'un ticket n'a pas de couleur : un bug n'est pas une erreur de l'outil. Il s'écrit
partout de la même façon, icône Lucide et mot entier — `<TypeTicket>` (`components/design/type.tsx`) :
« Feature » (boîte), « Bug » (insecte) —, dans la liste, le tableau, l'en-tête, la création et ⌘K.

## Surfaces

> Remplacé par « Le bureau » depuis le 2026-10-23 : gardé pour l'histoire de la décision.

**La règle : quatre fonds, un rôle chacun.** Avant, la barre latérale, le contenu, les moitiés
scindées, les propriétés et les sessions partageaient le même fond ; seuls des filets les
séparaient, et on ne savait plus d'un coup d'œil où finissait une zone. Chaque zone prend
maintenant le fond de son rôle, et les rôles sont les mêmes en clair et en sombre.

| Niveau | Token | Rôle | Clair | Sombre |
|---|---|---|---|---|
| 0 le cadre | `--surface-cadre` | barre du haut, barre latérale, barre des sessions | `oklch(0.955 0 0)` gris très clair | `oklch(0.1 0 0)` le plus sombre |
| 1 le travail | `--surface-travail` | ce qu'on lit : ticket, plan, diff, démo, la liste | `oklch(1 0 0)` blanc | `oklch(0.145 0 0)` |
| 2 les panneaux | `--surface-panneau` | propriétés, sessions, barres d'onglets, colonnes du tableau | `oklch(0.977 0 0)` | `oklch(0.125 0 0)` |
| 3 les surélévations | `--surface-elevee` | menus, dialogues, ⌘K | `oklch(1 0 0)` + ombre et bordure | `oklch(0.2 0 0)` + bordure |

- **En sombre, tout près du noir** (2026-10-16), dans l'ambiance de la discussion — fond noir pur,
  la forme dans la pénombre ; blanc pur en clair. Les pas entre niveaux restent, plus serrés.
- **Du verre sur ce qui vit** : les boutons secondaires (`outline`) et les cartes de l'accueil sont
  presque transparents, floutés derrière, un fin contour (`white/12` en sombre, `black/10` en clair) —
  le tissu ou la forme se devinent au travers. Le bouton principal reste plein.
- **Des gris sans teinte**, en oklch, à pas réguliers (≈ 0,02 à 0,03 de luminosité) : assez pour
  distinguer les zones, trop peu pour faire patchwork. En sombre la profondeur se lit en
  luminosité (ce qui est devant est plus clair) ; en clair, le travail est blanc et le reste
  s'efface vers le gris.
- **Mappés sur shadcn** : `--background` et `--card` valent le travail, `--sidebar` le cadre,
  `--popover` la surélévation. Les utilitaires sont `bg-surface-cadre`, `bg-surface-travail`,
  `bg-surface-panneau`, `bg-surface-elevee`. On n'écrit pas de gris à la main dans un conteneur.
- **Une barre d'onglets est un cran en retrait du contenu qu'elle sert** : celle des documents est
  au niveau panneau, celle des sessions au niveau cadre. L'onglet actif prend le fond du contenu et
  recouvre le filet du bas : il « sort » de la barre, sans soulignement. Le filet du bas est une
  ombre intérieure (`inset 0 -1px 0 var(--border)`) justement pour que l'onglet puisse le couvrir.
- **Scindé**, la moitié qui a la main porte un filet neutre de 2 px en haut de sa barre
  (`foreground` à 35 %) ; l'autre n'en a pas. Pas de bleu : le bleu dit un état.
- **Les séparateurs** sont des filets de 1 px en `--border`, choisi pour se voir contre les deux
  fonds qu'il sépare (`oklch(0.9)` en clair, `oklch(0.285)` en sombre).
- **Texte** : `--foreground` dépasse 13:1 et `--muted-foreground` 4,9:1 sur chaque niveau, dans les
  deux thèmes (AA).
- Les infobulles restent inversées (encre sur fond) : elles ne sont pas une surface de travail.

**D'où vient l'idée.** C'est la hiérarchie de VS Code (barre d'activité et barre latérale,
éditeur, panneau du bas, widgets flottants ont chacun leur couleur de thème — une convention de
ses thèmes, que la recherche ne source pas) et la refonte 2025 de Linear, qui met la barre
latérale en retrait du contenu et retire le bleu de ses gris [2]. Primer sépare de même les tokens
neutres des tokens fonctionnels [8][12] : aucune surface ne touche aux couleurs d'état.

## États : un vocabulaire fermé

Composant : `<Etat etat="…" />` et `<IconeEtat />` (`components/design/state.tsx`). Un état qui
n'est pas dans cette liste n'existe pas ; en ajouter un est une décision, pas un détail d'écran
(Sentry, Linear : chaque état a une condition testable [38][7]).

**Gestion d'un ticket** — ce que *toi* tu as à faire, dans cet ordre fixe ([010](../decisions/010-deux-etats-par-ticket.md),
catégories ordonnées de Linear [5]) :

| État | Icône | Ton | Condition (`shared/board.ts`) |
|---|---|---|---|
| À faire | la graine (une case) | neutre | pas de session de workflow |
| En cours | la ligne (trois cases) | actif | la session vit et travaille, ou un sous-agent travaille |
| T'attend | le « + » | attention | une question attend, ou la session est au repos ou en pause |
| À vérifier | l'anneau | succès | la session est close, ou toutes les tâches du plan sont finies |

**Session, étape ou agent** — calqué sur les six états de session de Linear [7] :

| État | Icône | Ton | Linear |
|---|---|---|---|
| En attente | la graine | neutre | `pending` |
| Actif | le planeur, vivant | actif | `active` |
| T'attend | le « + » | attention | `awaitingInput` |
| Erreur | le X | danger | `error` |
| Fini | le bloc plein | succès | `complete` |
| Arrêté | la diagonale | neutre | (arrêt demandé) |

Depuis le 2026-10-16, les icônes sont des **cases sur une grille de 3 × 3** (14 px), dans le monde
du jeu de la vie : une colonie qui se remplit — la graine (à faire, en attente), la ligne (en cours),
l'anneau (à vérifier), le bloc plein (fini) ; le « + » (t'attend), le X (erreur), la diagonale
(arrêté). Les cases éteintes restent à peine visibles. C'est la forme qui distingue, pour qu'on les
lise sans la couleur. **Seul « Actif » s'anime** : un planeur qui vit sur place ; le reste est fixe
(Geist [15], VS Code [16]). Pas de halo ni de pulsation au repos.

## Typographie

Geist pour l'interface, Google Sans Code en mono, **Martian Mono** (`font-display`) pour les
quelques grands chiffres et titres qui donnent le ton — le titre et les chiffres de l'accueil —,
jamais pour du texte courant (Theo, 2026-10-16). Pas de police en pixels : les cases sont dans les
dessins, pas dans les lettres. Échelle serrée (Geist label-13 / copy-13 [31]) :

| Token | Taille / interligne | Usage |
|---|---|---|
| `text-micro` | 11 / 16 | touches de clavier, compteurs minuscules |
| `text-note` | 12 / 16 | métadonnées : identifiant, temps, branche, progression |
| `text-ui` | 13 / 20 | **le corps de l'interface** : listes, boutons, menus |
| `text-page` | 15 / 20 | le titre d'une page, un seul par écran |
| `text-lecture` | 14 / 22 | ce qu'on lit vraiment : le corps d'un ticket, un plan, un journal |

Pas de titre d'affiche, pas de phrase d'accroche sous un titre [2]. `text-titre` et
`text-affiche` n'ont plus d'usage (vague 3) ; les jetons restent le temps de les retirer.

**Mono pour tout ce qui vient de la machine** : identifiant, branche, chemin, hash, commande,
durée, compteur, progression (`code 2/5`) [31]. Chiffres tabulaires partout où l'on compare des
nombres (`.font-mono`, `kbd`, `time` les ont d'office) [32].

## Densité

- Ligne de liste : **32 px** (`h-8`). En-tête de groupe : 32 px, fond `muted`, collant.
- En-tête de page et barre du haut : 40 à 44 px, une seule ligne.
- Entrée de barre latérale : 36 px, texte 14 px, icône 16 px (2026-10-16 : 28 px était trop petit). Barre latérale : 200 px.
- Espacements sur une grille de 4 px : 4, 8, 12, 16 [29]. Gouttière de page : 16 px.
- Rayons : 6 px (boutons, cartes), 4 px (touches, puces). Pas de carte flottante ni d'ombre
  pour séparer : la structure se sent, elle ne se voit pas — un filet ou une nuance de fond [2].

## Cases vivantes

> Remplacé par « Le bureau » depuis le 2026-10-23 : gardé pour l'histoire de la décision.

La direction artistique de Jarvis : des **cases carrées**, comme le jeu de la vie (le tissu de la
mise en place, `LivingField.tsx` ; le petit être ; la grille horaire de l'accueil). L'équilibre
voulu : l'effet waouh *et* un outil qu'on garde ouvert toute la journée (Theo, 2026-10-16). Donc :

- **une case dit un état ou reste au fond** : grille horaire, barres découpées en cases, bouts de
  chemin carrés — ou une texture à peine visible, fondue sur ses bords, jamais derrière un texte à lire ;
- **en gris, à l'encre du texte** (`--foreground` plus ou moins opaque, comme les touches de monome) ;
  la couleur reste aux états ;
- **le vivant à un seul endroit par écran**, et seulement quand quelque chose tourne : l'heure en
  cours qui respire dans la grille, le tissu semé par chaque réponse de Jarvis ; au repos, rien ne bouge
  (et rien sous `prefers-reduced-motion`) ;
- carrées ne veut pas dire arrondies : pas de rayon sur une case.

Inspirations (planche `.scratch/da-cellules/`) : Warp (une case = une tâche d'agent), monome,
le calendrier de GitHub, Conductor et Ghostty (le vivant à un endroit, le reste sobre).

## Icônes

Un seul jeu : **Carbon** (IBM, depuis le 2026-10-16, à la place de Lucide) — des formes droites,
techniques, de la même famille que les cases. Un écran les prend dans `components/design/icons.tsx`,
jamais dans une bibliothèque : changer de jeu, c'est ce seul fichier. 14 px dans les lignes et les
boutons, 12 px dans les métadonnées, en `text-trait` ou `text-muted-foreground` : une icône est
neutre, sauf l'icône d'état. Une icône complète un mot, elle ne le remplace pas (Primer [13]) ;
moins d'icônes, plus petites (Linear 2025 [2]).

**Interdits** : les emojis dans l'interface (VS Code, Primer [14][28]), les étincelles et
`Sparkles`, les dégradés, tout ce qui signale « IA » plutôt qu'un état [8].

## Formats

`src/shared/format.ts`, testés. Composants : `<Ident>`, `<TempsRelatif>`.

| Donnée | Format | Source |
|---|---|---|
| Identifiant de ticket | `BAS-12` : préfixe de 3 lettres tiré du nom du projet + numéro séquentiel par projet, en mono | Linear ENG-123 [4] |
| Temps relatif | `à l'instant`, `4 min`, `2 h`, `3 j`, date absolue au-delà de 30 j ; date complète en info-bulle | Primer RelativeTime [25] |
| Durée | `53 s`, `2 min 13 s`, `1 h 04` | GitHub Actions [9] |
| Jetons | `812`, `42 k`, `1,2 M` | Zed, Copilot [22][17] |
| Diff | `+81 −3` (vrai signe moins) | GitHub, Zed [22] |
| Progression | quatre segments gris + l'étape en clair : `▪▪▪▫ Code 2/5` (`<Progression>`) | liste de cases Linear / Copilot [7][18] |

Le numéro d'un ticket est posé à sa création et ne change jamais ; le préfixe se dérive du nom du
projet à l'affichage. Pas de prose quand un chiffre suffit : « 3 t'attendent », pas « 3 tickets
ont besoin de ton attention » [12][28].

## Motifs

Composants réutilisables posés en vague 2 (vue d'un ticket), en vague 3 (document, diff,
réglages, tableau de données) et en vague 4 (dialogue, éditeur par défaut).

**Progression** — `<Progression p={…} />` (`components/design/progress.tsx`). Quatre
segments (entretien, plan, code, fini) puis le nom de l'étape en clair, en gris neutre : c'est le
travail de l'agent, pas ce que tu as à faire — ça, c'est l'`Etat` de gestion. Jamais un mot seul.

**En-tête de page d'objet** — façon PR GitHub / issue Linear : une ligne de 44 px (fermer,
identifiant mono, titre à 15 px tronqué, actions du moment à droite), puis une ligne de faits à
12 px (état, type, projet, branche copiable, progression, puis les **chiffres** : commits, `+N −M`,
durée, jetons, coût), séparés des faits par un filet vertical [9][22]. Le bouton primaire dit le
verbe (« Lancer ») et met le nom du workflow en secondaire. Dans les chiffres, `+N` en vert et
`−M` en rouge (`--diff-ajout-texte`, `--diff-retrait-texte`, les couleurs du diff), une icône au
trait devant les commits (`GitCommitHorizontal`) et la durée (`Clock`), des « · » entre eux.

**Bannière « t'attend »** — `<Banniere titre detail action />`. Une ligne ambre sobre de 40 px,
pleine largeur, sous l'en-tête, avec une seule action ; visible quel que soit l'onglet. C'est le
seul fond ambre de Jarvis. Une question qui bloque un agent passe avant la démo bloquée ;
il n'y en a jamais deux.

**Panneau de propriétés** — `<GroupeProprietes titre>` / `<Propriete nom mono>`, façon Linear :
libellé gris 12 px (92 px de large), valeur 13 px, lignes de 28 px, groupes séparés d'un filet,
mono pour chemins, branches et hashs. Le bouton du panneau droit de la barre du haut le replie.
**Une information, un endroit par écran** : l'en-tête d'un ticket ne porte que son numéro, son état
et son titre, puis les actions (Theo, 2026-10-14) ; tout le reste est dans le panneau — **Ticket**
(type, projet, avancement, durée, coût), **Sessions** (leur accès, les sous-agents), **Maquette**,
**Dépôt** (branche, commits, lignes, base, dossier de travail, identifiant de session).

**Copiable** — `<Copiable texte />` : un identifiant mono qu'un clic copie ; l'icône de copie
n'apparaît qu'au survol, « Copié » remplace le texte une seconde.

**Jauge de contexte** — `<JaugeContexte />` : `contexte 97 k / 200 k` (le pourcentage en info-bulle) au-dessus d'une barre de
2 px, dans la barre des onglets de session ; le détail (socle, échange, libre, coût API) au clic.
Le chiffre passe à l'ambre au-delà des trois quarts : le résumé automatique approche.

**Onglets** — 36 px, un mot, le filet d'encre de 2 px sous l'actif ; une marque mono à droite du
mot seulement si l'en-tête ne la dit pas déjà (`Modifs` n'en porte plus : `+81 −3` est dans
l'en-tête), l'état d'une session par son `IconeEtat` seule (le mot en info-bulle). Toutes les
barres d'onglets (documents et sessions) ont la même hauteur, le même filet bas, et partent du
bord sans retrait (le premier onglet n'a pas de filet gauche : le bord en tient lieu). Un onglet
ne passe jamais à la ligne : il se tronque (180 à 220 px au plus), l'info-bulle dit le nom
entier, et la rangée défile sans barre visible quand elle déborde. Le pouce d'une barre de
défilement reste dans le contenu, en retrait de 4 px du filet. À droite de la barre des
sessions, quand la place manque (requête de conteneur) : la jauge passe en « 49 % », puis
Arrêter devient une icône avec info-bulle ; jamais de chevauchement. Un onglet de session ne
montre que son terminal : c'est par lui qu'on parle à la session (Theo, 2026-10-13 : plus de vue
« Lisible »).

**Session du ticket** (décision 021) — un ticket du parcours a une seule session, et un seul
onglet de session, « Session », à la place de Plan, Code, Relecture, Fondation et Démo. Ouvrir le
ticket rouvre sa session (`--resume`) : on lui parle sans clic (Theo, 2026-10-12). Autour de son
terminal :
- **la bande du ticket**, sous son en-tête et sur toute la largeur de la vue, documents et session
  compris (Theo, 2026-10-14) : la ligne des phases. Elle raconte le ticket, pas la session : elle
  reste quand la session est masquée.
- **la ligne des phases**, dans la bande (`shared/passages.ts`, testé) : une ligne grise, la
  session ; chaque passage dans une phase est une arche à sa couleur qui la quitte et y revient,
  de gauche à droite dans l'ordre du temps. Un retour dans une phase se numérote (« Code ⟳2 ») :
  les allers-retours se lisent d'un coup d'œil. La largeur suit la racine carrée du temps passé,
  avec un minimum : une relecture de deux minutes reste lisible à côté de quarante minutes de code.
  Le passage au travail porte l'`IconeEtat` active ; les autres, leur durée en mono. Deux
  sous-agents envoyés ensemble (Fondation et Scénario) partagent une place : une arche au-dessus,
  une en dessous. Au survol : la phase, sa durée et ses heures, ses sous-agents (nom, modèle,
  première ligne de leur résultat, jetons). À l'étroit, les noms se tronquent, les durées
  partent, le ⟳N reste, et les plus anciennes arches sortent par la gauche.
- **la phrase de la session** dessous, en gris : ce qu'elle dit d'elle-même.
- **sous la session**, la jauge des tokens, coloriée par phase (la barre des sorts est partie : de trop, Theo, 2026-10-14).
- **dans le panneau de propriétés**, sous « Session », ses cinq phases en lignes, filet à gauche :
  le nom, puis l'`Etat` en rappel avec son mot (« prêt », « au travail », « 5/5 vérifiées »).
  C'est l'aperçu qui reste quand la session est masquée (Theo, 2026-10-13).

**Onglets et dock** — la vue d'un ticket, façon WebStorm / VS Code (#24). La logique vit
dans `shared/layout.ts` (testée), l'écran dans `Dock.tsx`.
- **La barre latérale ne change jamais** : Accueil, Discussion, Tickets, Livraisons, Usine, Projets, Système, Réglages (Budget retiré, 2026-10-18 : sans usage pour l'instant), puis
  l'historique des discussions (titre généré par Claude Code, icône du projet, filtre par projet,
  « + »), ticket ouvert ou non. Jamais une seconde barre dans la page : Theo, 2026-10-12, sur le
  modèle d'Orca. Un projet est un objet de travail, pas un réglage ; l'inventaire des serveurs MCP,
  lui, est un réglage (Réglages › Agents › MCP) (Theo, 2026-10-11). C'est la navigation de référence ; la voir changer avec le contexte désoriente
  (essayé : une barre contextuelle façon VS Code, retirée). La page courante garde son fond
  actif ; un clic sur Tickets, ticket ouvert, ferme le ticket.
- Le **dock** porte les vues du ticket, dans l'écran du ticket : une pastille centrée en bas de
  la zone de travail, au-dessus de la zone des sessions, sur la surface élevée (`surface-elevee`,
  bordure, ombre douce, rayon de 8 px). Les documents (Ticket, Plan, Journal, Modifs, Fichiers,
  Démo, ⌥1…⌥6), un filet vertical, puis les outils (Simulateur pour une app mobile ou un appareil
  à l'écran, Navigateur pour une app web ou une page à l'écran, Figma si une maquette est liée).
  Icônes Lucide de 16 px au trait fin dans des boutons de 32 px, sans grossissement ni rebond :
  le survol éclaircit le fond, la vue devant prend le fond `accent`, un point de 3 px sous
  chaque vue ouverte. L'info-bulle (au-dessus) dit le nom et le raccourci. Scindé, un seul dock
  centré sous l'ensemble, qui ouvre dans la moitié qui a le focus.
- Le dock **ne cache jamais le contenu** : il a sa bande à lui sous les moitiés (pas posé
  par-dessus), donc la dernière ligne d'un document défilé jusqu'au bout reste au-dessus. Quand
  la zone de travail fait moins de 280 px (session agrandie), il se resserre : boutons de 24 px,
  icônes de 14 px, marges réduites.
- Les **onglets** gardent le motif « Onglets » ; un outil ou un aperçu porte son icône devant le
  mot. La croix n'apparaît qu'au survol, et jamais sur le dernier onglet. Le clic du milieu ferme.
  On glisse un onglet pour le réordonner ou le passer dans l'autre moitié. « + » au bout de la
  barre liste toutes les vues (ouvertes cochées, fermées à rouvrir), puis « Scinder à droite » et
  « Réinitialiser la disposition ». Juste après, une icône `Columns2` scinde à droite d'un clic
  (`Square` une fois scindé : rassembler) — la fonction se voit sans connaître ⌘\.
- Le **clic droit** sur un onglet ouvre le menu de la vue, façon WebStorm (`ContextMenu` de
  shadcn, 13 px, icônes Lucide de 14 px, raccourci à droite), en trois groupes séparés d'un filet :
  Fermer ⌘W, Fermer les autres onglets, à droite, à gauche (dans sa moitié) ; Scinder à droite ⌘\,
  ou, scindé, Déplacer dans l'autre moitié et Fusionner les moitiés ⌘\ ; Rouvrir l'onglet fermé
  ⌘⇧T, Réinitialiser la disposition. Une entrée qui fermerait le dernier onglet du ticket ou
  n'aurait rien à faire est grisée, pas cachée. Le même menu, sans « fermer les autres / à droite
  / à gauche », s'ouvre sur les icônes du dock.
- **Deux moitiés** au plus, côte à côte, chacune avec sa barre d'onglets, un séparateur d'un filet
  qu'on tire. Glisser un onglet ou une icône du dock sur le tiers gauche ou droit du contenu scinde ; la
  cible se dessine en pointillé gris, sans couleur. La moitié qui a le focus reçoit les
  raccourcis ; l'onglet actif de l'autre garde un filet plus pâle.
- Une vue qui naît seule (un aperçu posé par une session, le journal, la démo) s'ouvre une fois
  sans passer devant ; fermée, elle ne revient que par le dock, « + » ou ⌘⇧T. Fermer ne
  supprime rien. La disposition se retient par ticket.
- **Figma** : le lecteur intégrable dans une `webview` (stockage partagé entre tickets), l'écran
  du ticket d'abord, sinon le premier fichier du projet ; un menu dans sa barre passe aux autres.

**Document** — classe `.doc` (`index.css`), posée par `Document.tsx` sur le ticket, le plan et le
journal. Typographie de documentation dense, comme le Markdown de GitHub et une issue Linear :
h1 / h2 / h3 à 18 / 16 / 14 px semi-gras (marges 28 / 28 / 20 px au-dessus), un h2 ouvre sa section
sur un filet en dessous — un titre à la taille du corps ne se distinguait pas —, corps `text-lecture`
14 / 22, paragraphes espacés de 8 px, listes serrées (2 px), code en mono 12 px sur `muted` avec un
filet, blocs de code à 12 / 18. Largeur de lecture `.mesure` : 72 ch, alignée à gauche (Primer :
80 caractères au plus [29]). Un document n'a jamais de titre d'affiche.

**Délégation sur le graphe des phases** — `QuestView.tsx`. Un sous-agent qu'un passage envoie
travailler pour une autre phase (la relecture qui fait corriger le code, le code qui fait relire une
tâche) se dessine sur la ligne de cette phase : un trait fin à sa couleur, de son lancement à sa fin,
à l'intérieur du passage, relié au passage à son lancement et, une fois fini, à sa fin, par un trait vertical en pointillé avec un rond à chaque bout, posé sur le trait du passage à ce moment (sur sa courbe s'il descendait ou remontait). Le
passage reste la phase au travail. Sa phase se lit dans le skill qu'il charge, sinon dans sa
description. Au survol : ce qu'il faisait, sa durée, ses jetons.

**Conteneur de page** — `PageContainer` (`components/design/page.tsx`), le même pour toutes les
pages hors surfaces de travail (Livraisons, Projets, Budget, Réglages) : les marges de la page, puis
le contenu centré à 960 px ; `wide` (1 280 px, centré aussi) pour un tableau de données qui a besoin
de place (l'inventaire MCP). Le tableau des tickets, la discussion et l'écran d'un ticket sont des
surfaces de travail : pleine largeur. Les colonnes du tableau ont une largeur fixe (300 px) ; une
fenêtre trop étroite fait défiler le tableau horizontalement, à l'intérieur.

**Zone d'outils** — `Tools.tsx` (Theo, 2026-10-17, d'après Claude Code desktop et Linear : un seul
cadre partout). **Un seul endroit à droite de chaque écran** pour ce qui se tient à côté du travail :
le navigateur de Jarvis et le simulateur, joignables de partout, puis les vues de côté de l'écran (les
Modifs d'une discussion ; l'avancement, le ticket, le plan, les Modifs, la démo, Figma d'un ticket ;
les pages et appareils qu'une session montre).
- **Trois boutons, toujours au bout de l'en-tête** de l'écran, au même endroit : Navigateur, Simulateur,
  la zone (⌘\). Les écrans sans en-tête (accueil, projets, budget) les ont en haut à droite.
- **Ses onglets** gardent le motif « Onglets », sur une barre de 44 px alignée sur l'en-tête : les vues
  de l'écran d'abord (sans croix), puis ses pages (croix, clic du milieu), « + » pour une nouvelle page.
  L'onglet devant reste toujours en vue.
- **Elle suit l'écran** : chaque ticket, discussion ou mise en place garde ses pages, avec leurs
  cookies. Sans rien à montrer sur un écran (l'accueil), elle s'efface ; fermée, elle ne prend aucune
  place. Ce n'est pas une seconde barre : rien n'y reste quand elle ne sert pas.
- **La personne et la session ouvrent la même chose** : une page qu'une session montre s'y ouvre, mais
  ne passe devant que si la zone était fermée.
- **Le simulateur** : sans appareil à l'écran, l'onglet propose « Lancer le simulateur iOS » (ou
  Android) — Jarvis démarre lui-même la diffusion (serve-sim, serve-emu) et l'arrête en quittant. Une
  session l'ouvre de même par `device`, depuis n'importe quelle session, ticket ou non.
- Un ticket l'ouvre la première fois sur son avancement. Sa largeur se tire par son bord gauche et se retient ;
  « Agrandir », à côté de sa croix, lui donne 60 % de l'écran (le trajet d'une livraison, une page, un diff), un second clic la remet.

**Discussion** — `Chat.tsx`. Sous l'en-tête, la conversation sur toute la largeur ; ses Modifs (ce qui
attend dans le dossier du projet, compté sur l'onglet) et les pages de ses liens sont dans la zone
d'outils.

**Chat** — `ChatThread.tsx`, façon Claude Desktop (décision 024). Le même Claude Code que le
terminal, piloté par l'Agent SDK (`main/chat.ts`) : même rôle, mêmes outils, même conversation sur
le disque. Une colonne de 760 px centrée :
- **Toi** : un cadre `bg-card` à droite. **Jarvis** : son texte en Markdown, sans cadre, qui s'écrit
  au fil de l'eau ; « Copier » au survol. Un lien web s'ouvre dans le navigateur de Jarvis, à côté
  (⌘ clic : le navigateur système) ; un lien `jarvis://ticket/…` ouvre le ticket.
- **Ce qu'il fait** : les appels d'outils à la suite tiennent sur **une ligne grise** — l'outil seul
  (« Lu `calc.js` », « Commande `Lancer les tests` ») ou leur somme (« 3 fichiers lus · 2
  commandes ») — qui s'ouvre sur chacun, puis sur sa sortie ; une modification se lit en diff
  (couleurs du diff). Celui qui tourne prend l'`IconeEtat` active ; un échec, la croix.
  Le chargement d'outils (ToolSearch) ne se montre pas.
- **Un sous-agent** : une carte (sa description, son type, la première ligne de son compte rendu),
  qui s'ouvre sur ce qu'il a fait et son compte rendu entier.
- **Une question** : la carte de question (`QuestionCard.tsx`, motif « Question ») dans le fil, au
  moment où elle est posée ; répondue, un cadre avec la question et `↳` ta réponse.
- **Ses tâches** (TaskCreate, TaskUpdate) : une carte « Tâches 2/5 » qui se met à jour.
- **La réflexion** : une ligne « Réflexion » repliée.
- **La boîte** en bas, `surface-elevee` arrondie : ↵ envoie, ⇧↵ va à la ligne, une image se colle
  ou se glisse ; le trombone (« Joindre un fichier ») ouvre le sélecteur — une image se joint en
  vignette, tout autre fichier en étiquette (nom en mono), et son chemin part avec le message pour que
  Jarvis le lise ; un fichier glissé fait de même ; le bouton d'envoi est celui de la page de **métal liquide** de
  `metal-fx` (Theo 2026-10-18), repris de sa page en carré : 40 px, anneau or de 2 px, à 90 % — le seul
  chrome vivant de Jarvis : le liquide coule, le bouton ne bouge pas sous le pointeur ; pendant qu'il travaille, ce qu'on écrit le rejoint en route, et le rond devient
  « Arrêter » (Esc). À gauche, « Ouvrir dans le terminal » : la même conversation y continue ;
  l'en-tête porte alors « Revenir au chat ».

**Question** — `AskView.tsx`, la même dans la fenêtre (`QuestionDialog`, depuis la bannière) et
dans le fil du chat (`QuestionCard`) (Theo, 2026-10-14 : « plus visuel »). **Ce qu'on décide
d'abord** : l'`Etat` « T'attend » et l'en-tête de la question, puis la question en 17 px semi-gras ;
dessous, **les choix en cartes, l'une sous l'autre** (Theo, 2026-10-14) — un rond qui se coche, le
nom (1–9 au clavier, sans chiffre affiché), la pastille verte « Recommandé » à droite du choix recommandé, sa
raison en gris, et **son coût à part**, sur sa ligne avec la balance : c'est ce qui tranche. La carte
choisie est cerclée d'encre. Puis **le contexte**, dans un cadre pâle : son premier paragraphe
seul, « Lire le détail » pour le reste (un bloc de code y défile en lui-même). « Répondre
autrement » ouvre un champ libre. À droite, « Plus tard » (`Esc`, la fenêtre) ou « Passer » (le
fil : prend la recommandation), puis « Retenir cette réponse ⌘↵ ».

**Bloc de code** — `components/design/code.tsx`, dans tout le Markdown que Jarvis affiche (chat,
questions, plan, création) : coloré comme dans un éditeur par Shiki (grammaires de VS Code, thèmes
GitHub clair et sombre selon le thème de Jarvis), dans notre cadre — fond `muted`, filet, 6 px
d'arrondi, mono 12 px ; une ligne trop longue défile dans le bloc, jamais la page. Sans langage
nommé, le bloc reste en mono sans couleur.

**Lien dans un terminal** — `Terminal.tsx`. Un clic sur une adresse web (lien de Claude Code ou
texte brut) ouvre une petite carte au pointeur, façon Orca : l'adresse en mono (copiable), puis
« Navigateur système » (⌘ clic) et « Navigateur de Jarvis » (⇧⌘ clic) là où l'écran en a un — sur un
ticket, son onglet Navigateur ; dans une discussion, un onglet Navigateur ouvert à côté de la
session. Échap ou un clic ailleurs la ferme.

**Diff** — `Changes.tsx`, sur le modèle de « Files changed » d'une PR GitHub [11][22] et de la
recommandation 13 de la recherche ; le même onglet Modifs sur un ticket et dans une discussion. Les
totaux sont dans l'en-tête du ticket. En haut, la section des commits (en-tête collant de 32 px sur
`muted`, « Commits 1 … depuis main »), repliée au départ, qui s'ouvre d'un clic sur son en-tête (chevron,
choix retenu) ; dessous, deux colonnes :
- un commit = une ligne de 32 px : icône, hash court copiable (hash complet copié), message,
  temps relatif ;
- **à droite, l'arbre des fichiers changés** (288 px, `surface-panneau`, filet à gauche), en
  sections « Fichiers modifiés 2 » et « Non commité 1 » (seulement s'il y en a) : les dossiers
  dépliés d'office, une chaîne de dossiers à un seul enfant sur une ligne (`core/di`), un fichier =
  une ligne de 32 px, nom en mono, `+N −M` en vert et rouge de diff, lettre de statut mono (A, M, D,
  U) ; le fichier affiché sur `accent` ;
- **au centre, tous les fichiers changés l'un sous l'autre**, comme « Files changed » de GitHub,
  dans les mêmes sections : un fichier = une ligne de 32 px (chevron, statut, chemin avec le
  dossier en gris, `+N −M`), son diff unifié déplié dessous, lu à la demande : numéros ancien /
  nouveau, signe, ligne en mono 12 px, en-tête de bloc `@@` sur `muted`. Un fichier supprimé, ou
  tous au-delà de 30 fichiers, part replié. Au-delà de 1 500 lignes, un diff se coupe et le dit.
  Un clic dans l'arbre amène son fichier en haut de la liste ;
- chaque fichier et chaque en-tête de bloc ont un bouton-icône « Ouvrir dans <éditeur> », visible
  au survol ou au clavier : le bloc s'ouvre à la ligne de son premier changement, le fichier à son
  premier bloc, dans l'éditeur par défaut. Pas de commentaires.
Le processus principal le lit par `git` (`repo:diffBranche`, `repo:diffFichier`), depuis l'ancêtre
commun avec la base distante — le même point qu'une PR.

**Réglage** — `components/design/settings.tsx`, façon réglages de Linear et de VS Code. Navigation
à gauche de 200 px : groupes en gris 12 px, entrées de 28 px. `<SectionReglage titre action>` :
en-tête de 15 px semi-gras, sans phrase d'introduction, une action à droite s'il le faut.
`<Cadre>` : un filet fin et arrondi qui groupe des lignes séparées d'un filet. `<LigneReglage
libelle description>` : libellé 13 px (mono si c'est un chemin ou un nom de machine), description
12 px grise d'une ligne, contrôle à droite. `<Segments>` : un choix parmi deux à quatre valeurs
en segments de 20 px, sans couleur, une icône possible devant le mot. Un état (compte connecté,
droit manquant, skill absent, identifiant en clair) passe par `Etat`. Un fichier de configuration
(le `.mcp.json` d'un projet) n'est pas un bloc brut : ses entrées sont des lignes de réglage, et
le fichier une dernière ligne dont l'action « Modifier le fichier » l'ouvre dans l'éditeur.
La largeur est celle du conteneur de page (voir « Conteneur de page ») : 960 px centrés, et le
conteneur large pour l'inventaire MCP.

**Tableau de données** — l'inventaire des serveurs MCP (la page « MCP » de la barre latérale). Une barre d'outils collante de 44 px en haut
(filtres en `Segments` avec leur nombre, recherche, âge du relevé à droite), puis un `Cadre` : un
en-tête de colonnes de 32 px sur `muted`, des lignes de 32 px en grille. Mono pour les noms de
machine et les chemins, `Etat` pour le risque, ce qui est à corriger trié en tête. Pas de titre de
page : la barre latérale dit déjà où l'on est. Un tableau n'héberge pas de réglage : le compte
GitHub vit dans les réglages, pas sous l'inventaire.

**État vide et message** — `<LigneVide action>` : une ligne grise de 13 px, avec l'action à droite
s'il y en a une. Jamais un paragraphe ni une illustration : « Rien de changé depuis main. »,
« Aucun serveur pour ce filtre. ».

**Démo** — `Demo.tsx`, l'onglet Démo d'un ticket ([015](../decisions/015-la-fin-dun-ticket.md)).
Une section par tentative, la plus récente d'abord, en-tête collant de 32 px sur `muted`
(« Tentative 2 », `Etat`, `3/5`, la durée si elle est finie, sinon depuis quand ; « Relancer la
démo » à droite, « Lancer la démo maintenant » avant la première). Les tentatives d'avant sont
repliées. **Ce qu'on lit d'abord** (Theo, 2026-10-12 : « rien n'est mis en valeur pour
m'expliquer ») : une démo bloquée ou ratée ouvre sur son résumé, écrit une fois par la session
(`demo_summary`) — « Pourquoi », une phrase en 14 px, puis « À faire de ton côté », un geste par
ligne, puis « Répondre à la démo » : ta réponse (le dialogue des étapes qui t'attendent) rouvre
sa conversation dans une nouvelle tentative, qui la montre en tête (« Ta réponse ») ; tu lui
parles ensuite dans sa session. Pas de couleur : la bannière ambre du ticket porte déjà
l'alerte, et reprend ce « Pourquoi ». Dessous, « Le scénario » : une étape = une ligne de 32 px façon GitHub Actions —
chevron, `IconeEtat` seule en gris (le mot est dans l'en-tête de la tentative, et en info-bulle),
numéro mono, le geste tronqué sur une ligne, une icône d'appareil photo s'il y a une capture, la
durée mono. Un clic l'ouvre sur « Geste », « Attendu » et « Vu » en 13 px (« Vu » en rouge sur un
échec), la capture à côté en 224 px, qui s'agrandit dans un dialogue. Une étape en échec est
ouverte d'office ; un choix à la main l'emporte. La progression dit « Démo · en file, 2e » ou
« Démo 3/5 », au dernier segment.

**Plan** — `PlanView.tsx`, l'onglet Plan d'un ticket, lu par `shared/planTasks.ts` (Theo,
2026-10-14 : « un affichage stylé », ce qu'un humain ferait). La colonne de lecture est centrée.
En tête « Tâches · 0/2 », une barre de 4 px verte qui avance, et `Segments` « Tâches / Texte »
(« Texte » : le plan tel qu'écrit). Puis **un chemin** : chaque tâche a son numéro dans un rond
de 28 px sur un fil vertical qui la relie à la suivante, et **sa carte** à côté :
- le titre, en 15 px medium, dit ce qui marche (une majuscule à l'affichage) ; `0/5` mono à droite ;
- « Tu verras », en gris avec l'œil : ce qu'une personne verra marcher ;
- « Après : Tâche 1 » quand elle attend une autre ;
- ses cases, en lecture seule : des comportements ; cochée, la case passe au vert avec un petit
  saut (`anim-coche`) et le texte se barre légèrement ;
- « Pour l'implémenteur », replié : fichiers, tests, commandes.
La tâche au travail a son rond et sa carte cerclés de bleu ; une tâche finie se replie, son rond
devient une coche verte, et s'allume une fois en vert quand elle vient de finir
(`anim-tache-faite`). « Le brief » (où ça se passe, les choix, fini quand, hors périmètre) est
replié sous les tâches. Un plan sans tâche reste un document.

**Mise en place** (Nouveau projet, Ajouter un projet) — `Creation.tsx`, `CreationReview.tsx`
(Theo, 2026-10-12 : « point par point ça passe mieux »). Une page d'objet faite des motifs
existants, **un point à la fois**, Jarvis toujours à côté :
- **Une seule ligne d'en-tête**, comme la page d'un projet : le fil « Projets › appwin-v2 » est le
  titre (« Projets » ramène à la liste, Jarvis garde le brouillon), l'`Etat` en rappel gris (Décris
  le projet, L'IA travaille, T'attend, Fini, Crée le projet, Créé), puis à droite Arrêter quand
  Jarvis travaille, le menu `⋯` (« Recommencer… »)
  et **la seule action** (« Ajouter le projet… », « Créer le projet… », « Fermer »). Rien n'y
  est répété : le compte des points validés est dans la progression, le dossier dans « Nom et
  workflow », la durée et les jetons de Jarvis dans l'en-tête de son panneau.
- **À droite, la structure du dossier, toujours** (340 px, fond `sidebar`) : c'est l'élément central
  de la phase. Un en-tête de 36 px (« Structure », le chemin en mono), puis l'arbre en lignes de
  32 px à 13 px, logos de 14 px : les dossiers qui tiennent un sous-projet, ouverts d'office (au
  premier niveau pour un gros projet), chaque sous-projet avec son logo et sa stack, gris s'il est écarté ; les cases pour garder ou écarter
  n'y paraissent qu'au point « Les sous-projets » — ailleurs, la structure est une vue ;
  `AGENTS.md`, `.mcp.json`. Rien de ce qui vit dans Jarvis. Une coche grise : validé. Un clic ouvre
  le point. Au point « Les sous-projets », « Il en manque un ? » y montre tous les dossiers.
- **En haut du centre, la progression** : le motif « Progression » d'un ticket en large — une
  colonne par grande étape (Le projet `1/4`, La fiche `0/6`, Les outils `1/2`, Ajouter), un
  segment gris par point (plein : validé ; pâle : à faire ; le point affiché cerclé), jamais une
  couleur d'état. Un clic sur une colonne ou un segment y va.
- **Au centre, le point** (760 px, centré dans l'espace du milieu). **Un bandeau collant** porte la
  progression, puis une ligne : « ‹ **Le produit** › » (le titre du point, à 15 px ; les flèches
  disent en info-bulle le point où elles mènent, ⌥← ⌥→), son rang mono (`3/6`), l'icône « En
  parler à Jarvis » et **Valider et continuer ⌘↵** — validé : l'`Etat` « Validé » en gris et
  « Suivant : <point> › ». Le nom d'un point n'est écrit qu'une fois. Dessous, le contenu défile :
  un point qui est un seul texte (une partie de la fiche, du manifeste) est ce texte, en Markdown,
  sans cadre ni libellé — un clic le corrige —, sa source en 12 px mono dessous ; un point fait de
  plusieurs valeurs (Nom et workflow, Les choix, Les outils) est un cadre de lignes (libellé gris,
  valeur, pourquoi). Un point
  que Jarvis réécrit redevient à valider. Ce qu'est le projet se lit en un point par texte : Le
  produit, La technique, La structure, puis Les choix structurants (leur résumé et chacun). Les
  sous-projets d'un import : un résumé par dossier (logos, nombre gardés / trouvés) ; la structure
  à droite est le contenu du point — on y coche, et elle porte un filet sur son bord tant qu'on est
  sur ce point ; d'une création : une ligne par partie, qui s'ouvre sur sa stack et
  son architecture.
- **Jarvis, une barre de message au pied du point** (760 px, centrée, `surface-elevee`) : « Jarvis »,
  sa dernière phrase ou sa question sur une ligne, « Voir la conversation ⌘J », puis la zone de
  message. Dépliée (⌘J, ou un clic sur la ligne), la conversation monte au-dessus (52 % de la
  hauteur) avec la durée, les jetons, « Terminal » et « Replier ». Le point garde toute la hauteur.
  Avant que Jarvis ait écrit, elle est dépliée : on décrit le projet.
- **Ajouter / Créer** : un groupe par ligne (`2/4`, « Relire » vers le premier point qui reste) ;
  pendant la création, le déroulé façon GitHub Actions, puis l'arbre qui se remplit (gris tant que
  le dossier n'existe pas, l'`IconeEtat` de son étape en rappel). Pas de `+` vert : le vert et le
  rouge restent au diff.

**Entretien de mise en place** — `SetupView.tsx` (Theo, 2026-10-15). La mise en place d'un projet
est un entretien, une question à la fois, sur **fond noir plein cadre** : la question en grand
(22 px), son pourquoi en une phrase, puis ses réponses telles qu'`AskView` les pose — ou **son
champ**, quand elle demande une information (le lien Figma : `input` de l'outil `ask`), ses options
devenant les autres sorties en boutons discrets. Un tour arrive entier et se montre question par
question. Entre deux questions, ce que Jarvis dit (son premier paragraphe) et ce qu'il fait, en une
ligne. En haut, à 12 px : la sortie, les chapitres que la session a déclarés (le courant en clair, les
faits cochés). À côté, dans la zone d'outils comme partout (Theo, 2026-10-18) : **Progression** (les
chapitres déclarés par `project_sketch`, l'ouvert avec ses cases — elle garde le noir de l'entretien),
**Conversation** (⌘J) et **Modifs** (ce que la mise en place a changé dans le dépôt). En bas, la dernière réponse en une ligne grise. Le blob essayé à
droite est retiré (Theo, 2026-10-15) : l'écran sera repris dans une refonte d'ensemble.

**Création d'un ticket** — façon « New issue » de Linear : en haut le projet et le type en puces,
puis un titre et une description sans cadre, les captures collées ou glissées n'importe où dans la
boîte ; en bas « Joindre » et « Créer le ticket ⌘↵ ». Pas de mode d'emploi. ⌘N l'ouvre
par-dessus n'importe quel écran, ticket compris ; une fois créé, on va au nouveau ticket.

**Dialogue** — les `Dialog` et `AlertDialog` de shadcn, repris dans `components/ui/` : 16 px de
marge, titre de 15 px semi-gras, au plus une ligne de 13 px dessous, pas de prose d'introduction ;
actions à droite en boutons de 28 px avec leur raccourci — `Esc` pour renoncer (bouton fantôme),
`⌘↵` pour valider (`surValider`, `components/design/dialog.tsx`, marche depuis un champ). Le
bouton de validation est à l'encre ; il n'est rouge — un rouge sobre, filet et fond pâle — que si
l'action détruit (supprimer un ticket), pas pour arrêter ce qui se relance. Le voile, `--voile`,
est léger et neutre : 10 % en clair, 45 % en sombre.

**PR** — la fin d'un ticket ([015](../decisions/015-la-fin-dun-ticket.md)). « Valider et ouvrir
la PR » est l'action principale (à l'encre, icône `GitPullRequest`) d'un ticket à vérifier dont la
démo est passée, et une entrée de ⌘K. Le dialogue suit le gabarit : la base `←` branche en mono
sous le titre (l'ordre de GitHub), puis le titre de la PR (mono), le corps en Markdown brut (mono 12 px, 300 px de
haut), une ligne grise si des fichiers ne sont pas commités, et la section « Leçon pour le projet »
séparée d'un filet — un champ et une case « Ajouter au CLAUDE.md du projet », décochée. « Ouvrir la
PR ⌘↵ » ; une erreur s'affiche dans la boîte, en rouge de danger avec son icône, et la boîte reste
ouverte. Après : l'en-tête remplace l'état de gestion par celui de la PR — Ouverte (`en_cours`),
Fusionnée (`fini`), Fermée (`arrete`), aucun état nouveau — suivi du numéro `#12` en mono, lien vers
GitHub. Le ticket passe alors dans **À livrer**, un groupe après les quatre états (une cinquième
colonne en tableau), même en-tête que les autres (icône `GitPullRequest`, mot, compte). Ses lignes
portent l'icône de la PR en rappel gris à la place de l'état, la CI en rappel (« CI » gris, rouge
seulement sur un échec, « Dans main » pour une PR fusionnée à la main) et le numéro de PR à la place
de la progression. Une PR fermée sans fusion rend le ticket à sa colonne.

**Proposition de fiche** — un agent ne modifie jamais la fiche d'un projet : il la propose, par
la même carte qu'une question (`project_sheet_propose`) — « La démo propose de modifier « Lancer » :
on l'accepte ? », l'avant et l'après en blocs mono, le pourquoi, ce qu'il a essayé ; Accepter,
Refuser, ou ton propre texte à la place d'un choix. L'agent attend. Dans Réglages › Projets › Fiche,
une section **Historique** sous le cadre : une ligne par modification acceptée — la partie, le
nouveau texte en mono, le pourquoi en gris, qui (« Toi », « Démo de BAS-44 »), quand — et
« Revenir avant » au survol, qui ajoute une ligne : l'historique ne se réécrit pas.

**Éditeur par défaut** — réglé dans Réglages › Éditeurs (sans choix : le premier trouvé), lu par
`lib/editors.ts`. Partout où l'on ouvre quelque chose — ⌘K, le bouton « Ouvrir » d'un ticket, un
chemin, le diff — l'éditeur par défaut est l'action directe, « Ouvrir dans un autre éditeur… » le
sous-niveau. L'ouverture à une ligne passe par le binaire de chaque éditeur (`code -g`,
`cursor -g`, `zed f:l`, `webstorm --line`, `xed --line` ; `shared/editors.ts`), sinon le fichier
s'ouvre seul.

**Jetons** — la jauge sous la session dit le **total consommé** par la session du ticket,
sous-agents compris : entrée neuve, mise en cache et sortie, chaque message compté une fois
(`transcript.consommation`). Les relectures du cache sont dans l'info-bulle, à part : chaque tour
relit tout le contexte, et les compter ferait d'une heure de travail des millions qui ne disent
rien. La fenêtre de contexte reste dans la jauge : `contexte 97 k / 200 k`.

**Livraison** — la vue d'une mise en prod se lit sans le terminal (Theo, 2026-10-14), comme un ticket
(Theo, 2026-10-18) : l'en-tête, la session au centre, et dans la zone d'outils sa **Progression** — la
fin en une ligne quand il y en a une, puis les étapes l'une sous l'autre (Lire, Rassembler, Vérifier,
Plan validé, Fusion, Mise en ligne, Livrée), au motif des phases d'un ticket (`Beat`), chacune avec son icône d'état et quelques mots ou son heure ; dans
l'onglet Trajet, **le trajet** — les tickets entrent dans la branche de release, qui envoie en ligne les
parties « avant la fusion », puis la PR de release monte sur `main`, qui envoie les autres. Un
lien fait est vert et se trace une fois, un lien qui travaille coule (`trajet-flux`), une partie
que la livraison ne touche pas reste en pointillés, à demi effacée. À la fusion, la carte de la
PR passe en attention (« À toi : fusionne-la », un bouton vers la PR) : c'est le seul geste
demandé. La carte d'un ticket dit ce qu'il change pour ceux qui utilisent le produit. Une fin
tient sur **une ligne** en tête — Livrée (depuis quand, combien de temps) ou Échouée (sa première
ligne) —, les notes de version et ce qui reste à la main dépliables : le récit complet est dans
le chat, pas en double. Le schéma est posé sur un **plan de travail** (`Canvas`, comme une frame Figma) : il garde sa
taille quelle que soit la fenêtre ; on s'y déplace en glissant ou à la molette, on zoome au pincer
ou ⌘ + molette ; « Ajuster » le recadre. Il s'ouvre ajusté, jamais sous 75 %.
La zone s'ouvre la première fois sur la Progression ; suivent **Trajet** (le schéma, s'il y a de quoi dessiner — pas pour une
livraison d'avant `release_progress` ; ses cartes de tickets ouvrent leur ticket), **Tickets** (une
ligne par ticket, ce qu'il change, sa PR ; elle ouvre le ticket), **Modifs** : le diff de la PR de release (main avant elle → sa fusion), dans la même vue
que les Modifs d'un ticket — tous les tickets d'un coup —, et **Récap**, quand la session l'a écrit : tout ce qui est parti, en Markdown libre ;
cliquer une partie du schéma ouvre sa section. La page Livraisons liste aussi les **tickets
livrés** (ils ont quitté le board) : une ligne par ticket, sa livraison, sa PR ; elle ouvre le
ticket.
Tout vient de `release_progress` : la
vue ne calcule rien.

**Usine** — `Factory.tsx` (Theo, 2026-10-18) : le chef de chantier construit l'app ticket après ticket
pendant que tu n'es pas là. La page est une vue d'ensemble : « Dans l'usine », une ligne par projet
(ses parcours en cases, « 5/18 parcours », ce qui tourne, ses questions, son coût sur son budget). Une
ligne ouvre l'usine du projet dans le cadre commun : l'en-tête (fermer, nom, `Etat`, Pause ou Reprendre,
Arrêter, les trois boutons) ; **au centre, la conversation avec le chef** telle qu'une discussion la
montre — sa dernière session (il repart à neuf à chaque réveil) ; endormi, sa dernière conversation se
relit, une ligne dit pourquoi il dort, et ton message le réveille ; ses questions gardées
(`ask` sans attente) sont des cartes dans la conversation. Dans la zone d'outils : **Parcours** (ouvert
d'abord : les cases, le compte, ce qui tourne, le budget en champ, puis une ligne compacte par parcours,
où il en est en gris dessous), **La carte** (`.jarvis/factory.md` en Markdown ; un tableau large défile
de côté plutôt que de s'écraser) et **Tickets** (ses lignes de ticket).
Puis « Peuvent entrer » : « Lancer l'usine », grisé avec « Termine la mise en place d'abord » sans fondation.

**Mémoire** — un onglet de la page projet, à côté de Décisions : ce que les sessions ont retenu en
travaillant (la mémoire de Claude Code, une par projet, partagée par toutes ses sessions). Le motif
des Décisions : la liste à gauche — la description de la remarque en titre, son type en rappel
(Toi, Consigne, Projet, Référence) —, la remarque à droite ; « Modifier » ouvre son fichier entier,
« Supprimer » demande une seconde fois sur le même bouton (« Supprimer pour de bon »).
Quand une session retient quelque chose : dans son chat, une ligne discrète « Mémorisé : … » (la
description de la remarque, icône signet) ; ailleurs, une notification dans Jarvis, « Mémorisé ·
projet », qui part seule. L'index (`MEMORY.md`) ne se montre jamais.

**Capture proposée** — une capture d'écran que tu viens de prendre (repérée par Spotlight, où que
macOS la range), ou une image qui arrive dans le presse-papier (copiée sur l'iPhone par le
presse-papier universel, ou ⌃⌘⇧4 — « Image copiée »), se pose au-dessus du champ de saisie du chat : sa miniature, « Nouvelle capture »,
« Ajouter » qui la joint au message comme un ⌘V, et une croix ; sans geste, elle part après une
minute. Un clic sur une miniature (proposée ou jointe) l'ouvre en grand par-dessus tout, sur un
voile sombre ; un clic ou Échap la referme.

**Dossiers libérables** — le dossier de travail d'un ticket (une copie du dépôt et de ses installs,
1 à 4 Go) part de lui-même quand sa livraison est faite. Ceux qui restent (PR fusionnée à la main,
livrés avant) sont signalés par une notification d'avertissement, une minute après le démarrage
puis toutes les six heures, au-delà de 200 Mo : une carte courte qui se détache (surface élevée,
bordure et icône d'attention, ombre) — « 8,2 Go libérables », « 3 tickets livrés · rien n'est
perdu », « Libérer » et « Plus tard ». Un dossier qui garde du travail non commité
reste, et la confirmation le dit. Rouvrir un ticket recrée son dossier depuis sa branche.

**Arrivée dans le chat** — ce qui arrive (un message, une ligne d'outil, une carte) entre en fondu
en glissant de 6 px (`anim-arrive`, 0,32 s) ; le fil, collé en bas, glisse jusqu'à la fin au lieu de
sauter — chaque image parcourt un cinquième du chemin restant. Ce qui était déjà là à l'ouverture
s'affiche d'un coup, et l'ouverture va droit à la fin. Remonter pour lire décolle le fil.
**Étapes** — le fil se lit en étapes (d'après Factory) : ce que Jarvis dit, puis le travail qu'il fait
pour ça (outils, sous-agents, réflexion, tâches, mémoire, questions) décalé dessous — pas de trait,
le décalage suffit (Theo). Un point dans la marge marque chaque étape, centré sur sa première ligne, dans le vocabulaire
des états : bleu « actif » avec un halo tant qu'un de ses outils tourne, orange « t'attend » tant que
sa question n'a pas de réponse, vert « fait » une fois finie. Sa réponse, sans travail derrière, reste un texte simple.
Sous un message (le tien, à droite ; celui de Jarvis, à gauche), une rangée d'icônes au survol,
comme ChatGPT : copier. Sa place est réservée, elle ne recouvre jamais ce qui suit.

**Lire un message** — dans le chat, une mesure d'environ 72 caractères, une ligne de 1,65 et de
l'air entre les paragraphes : une longue réponse se lit en paragraphes, pas en pavé. Et Jarvis
écrit pour être survolé (son rôle) : l'essentiel d'abord, des listes, des titres quand c'est long.

**Code dans une phrase** — `calc.js`, `divide` : une pastille mono, 0,86 em, graisse 450, un fond
doux (l'encre à 8 %), sans bordure — vingt dans un paragraphe ne font pas un damier —, coins de 5 px ; coupée en fin de ligne, chaque morceau garde
ses bords. Une règle pour le chat et les documents (`.prose code`) ; les blocs ont `.code-shiki`.

**Point d'onglet** — un onglet qui garde quelque chose à faire porte un petit point sous son nom,
dans la couleur de l'état (`TabNotice`) : orange quand il t'attend (une question dans la Session, une
démo à tester ou bloquée), rouge en erreur, avec un léger halo. Il disparaît sur l'onglet actif : on
y est. Le reste de l'onglet ne change pas (d'après une barre d'onglets v3 que Theo a aimée).

**Accueil** — la première page (Theo, 2026-10-14) : ce qui t'attend et ce qui avance sans toi, tous
projets confondus, avec les données qui disent comment le travail va. En tête, le moment du jour,
la date et une phrase (« Rien ne t'attend. 3 tickets livrés cette semaine. »), « Nouvelle
discussion » et « Nouveau ticket ». Cinq chiffres en tuiles (T'attend, en attention s'il y a quelque
chose ; En cours ; Livrés · 7 j ; Délai médian demande → prod ; Tokens et leur valeur API). Puis,
à gauche : À toi ; Quand Jarvis travaille (14 jours × 24 h, une teinte en cinq pas, survol = jour,
heure, nombre) ; Le poids de chaque ticket (une barre, sa session en encre, ses sous-agents en
encre claire) ; Le chemin de chaque ticket (de la demande à la prod sur 7 jours). À droite :
Discussions récentes (en tête), En cours, Livraisons (avec le logo du projet). La page prend toute la largeur (la forêt essayée à droite est retirée, 2026-10-15). Chaque ligne mène là où ça se traite :
rien ici n'est un second board. La palette des phases ne sert pas à distinguer des séries (elle
échoue au contrôle daltonien) : les graphiques s'en passent.

**Pied de page** — le long du bas de la fenêtre (d'après Orca), 32 px : à gauche le forfait Claude
(logo Claude) — Session, Semaine, et la semaine d'un modèle (Fable) —, chacun une mini-jauge, son
pourcentage et le temps avant sa remise à zéro, colorés comme le serveur les classe (normal, attention,
critique) ; à droite le lecteur Spotify (sa carte s'ouvre vers le haut), les sessions ouvertes et la
mémoire vive de Jarvis et de ses sessions. La version de Jarvis et son commit sont au pied de la
navigation des réglages (Theo, 2026-10-18). Lu toutes les 10 s ; le forfait, toutes les minutes, par le SDK.

## Rédaction

Casse de phrase, un verbe en tête des boutons, pas de point d'exclamation, pas de « je » pour
l'agent, des points de suspension pour ce qui ouvre une suite (« Supprimer… ») [28][32].

## Raccourcis

Composant : `<Raccourci touches="⌘K" />`. Un raccourci s'affiche à côté de l'action qu'il
déclenche — bouton, entrée de palette — pour qu'on l'apprenne en le voyant [14][34].

| Touches | Action |
|---|---|
| `⌘K` | palette : les actions du ticket ouvert (mettre au propre, lancer, arrêter, répondre, montrer la session, ouvrir une vue — « Ouvrir le plan »… —, fermer ou rouvrir un onglet, scinder, réinitialiser la disposition, copier la branche, ouvrir dans l'éditeur par défaut, puis un autre — retour arrière remonte), puis aller à un ticket, nouveau ticket, thème, réglages |
| `⌘N` | nouveau ticket, par-dessus l'écran ouvert |
| `⌘↵` | valider une boîte de dialogue ou la création |
| `⌘,` | réglages |
| `⌘J` | basculer la session (vue d'un ticket) |
| `⌥1`…`⌥6` | ouvrir ou montrer Ticket, Plan, Journal, Modifs, Fichiers, Démo (hors d'un champ) |
| `⌘W` | fermer l'onglet actif (jamais le dernier, jamais la fenêtre) |
| `⌘⇧T` | rouvrir le dernier onglet fermé |
| `⌘\` | ouvrir ou fermer la zone d'outils, sur tous les écrans |
| `Esc` | fermer la boîte ouverte, sinon le ticket |

## Ce qui reste à reprendre

Vague 4 faite : dialogues, voile, éditeur par défaut, diff vers l'éditeur, type d'un ticket,
GitHub à un seul endroit, serveurs MCP d'un projet, redondances de la vue d'un ticket, échelle
typographique jusque dans les primitives shadcn. Restent : la liste des projets (réglages) en
carte plutôt qu'en ligne de réglage ; les primitives shadcn non utilisées (`card`, `table`,
`breadcrumb`) gardent leur gabarit d'origine ; `text-titre` et `text-affiche` sont encore dans les
jetons, sans usage.
