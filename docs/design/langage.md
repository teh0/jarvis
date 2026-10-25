# Le langage visuel de Jarvis

Octobre 2026. Ce document fixe la forme de Jarvis. Chaque règle renvoie à
[la recherche](../recherche/ux-outils-dev.md) : les numéros entre crochets sont ses sources.
Le code vit dans `apps/atelier/src/renderer/src/index.css` et `bureau.css` (les tokens et le
style du bureau), `components/bureau/` (les pièces du bureau), `components/design/` (les composants
communs) et `src/shared/format.ts` (les formats). La page Système de Jarvis montre chaque pièce.

**En une phrase** : un bureau façon Windows 10 en sombre, plat, à angles droits, la barre en bas (voir « Jarvis
OS », la direction depuis le 2026-10-25) ; la couleur d'état ne sert qu'à dire un état, et toujours avec un mot ;
tout ce qui vient de la machine s'écrit en mono.

## Jarvis OS : la structure de Windows 10, la finesse de Jarvis (direction du 2026-10-25)

**En une phrase** : Jarvis a la **structure** de Windows 10 — la barre des tâches en bas, le bureau avec ses
icônes, des fenêtres à angles droits qui s'ancrent en moitiés et en quarts, un centre de notifications à droite qui
dit ce qui t'attend — et la **finesse** que Jarvis avait avant le bureau : gris-noir à peine teinté, verre fumé sous
ce qui flotte, filets de lumière plutôt que des bordures, ombres douces, Geist. Theo, le 2026-10-25, devant la
première peau en gris de Windows 10 : « j'aimerais beaucoup la finesse des composants Jarvis d'avant… quelques
éléments de transparence… là ça fait très Windows ou Microsoft Teams, il n'y a aucune finesse ». Choisi par Theo après le benchmark de treize OS en vraies captures (décision
[029](../decisions/029-windows-10-sombre.md), recherche [`benchmark des OS`](https://claude.ai/artifact/6Uj92UgYQ777NsqPrT3jxT)
et [`ux-os-pour-devs.md`](../recherche/ux-os-pour-devs.md)). Acquis avant le choix : « la tab bar qui longe le bas de la
page + le bureau, ça c'est sûr ». Consigne : « être rigoureux sur la gestion des fenêtres, c'est la base », et
« entretenir un design system propre : une base shadcn + une UI custom ».

### Le design system

- **shadcn pour le comportement** (`components/ui/`) : menus, dialogues, onglets, cases, palette, redimensionnement.
  On ne réécrit pas un composant : on lui pose la peau.
- **La couche OS** (`components/bureau/`) : la fenêtre et sa barre de titre, la barre des tâches, le menu Démarrer, le
  centre de notifications, les icônes du bureau, les images de mission. Chaque pièce n'emploie que des jetons.
- **Les jetons de l'OS** (`bureau.css`) : les quelque 330 jetons `--bureau-*` dont les pièces de l'OS se servent.
  Depuis le soir du 25 octobre, une seule peau, et ces jetons pointent sur ceux de l'app (`index.css`, valeurs sombres)
  pour les polices, les surfaces, les encres, les tons d'état, le filet et le focus ; les écrans emploient directement
  les utilitaires de l'app (`text-muted-foreground`, `bg-surface-panneau`, `border-border`, l'échelle `text-ui`…),
  jamais une couleur ni une taille à la main. L'habit XP est parti avec ses polices et ses icônes.
- **La page Système** montre chaque pièce avec les vrais styles : une pièce neuve y entre d'abord.

| Jeton | Jarvis |
|---|---|
| Rayons | 0 partout : les carrés du logo |
| Fonds | gris-noir à peine teinté (oklch, teinte 260, chroma 0,004) : fenêtre L 0,155, panneau L 0,18, cadre L 0,13 ; ce qui se lit reste opaque |
| Encre | L 0,95 ; douce L 0,7 ; pâle L 0,56 ; lecture L 0,87 (la conversation, pas le blanc de l'interface) ; liens `#6cb0ff` |
| Accent | `#2f81f7` / `#4493f8` : bouton principal, focus, ce qui est au travail, ligne choisie ; jamais sur un cadre |
| États | bleu au travail, ambre « t'attend » (seul ton qui crie), vert disponible et réussi, rouge danger, gris fini |
| Filets | 1 px de lumière : 8 % entre deux zones, 14 % autour de ce qui flotte ; la fenêtre active à 24 %, une inactive à 9 % |
| Verre | sous ce qui flotte au-dessus du bureau — la barre des tâches (74 %), le menu Démarrer (84 %), le centre (80 %), le volet — un flou de 24 px ; une fenêtre à 94 %, sa barre de titre floutée |
| Ombres | douces et profondes sous ce qui flotte (fenêtre, menu, panneau) ; rien sous ce qui est plat |
| Polices | Geist pour l'interface ; Geist Mono pour ce qui vient de la machine |
| Fond | la scène gris-noir, deux lueurs à peine (bleu en haut à gauche, sarcelle en bas à droite), les cases vivantes carrées à 30 % ; une image à soi |

### Les fenêtres (la fondation)

Code : `components/bureau/windows.ts` (le modèle, testé dans `windows.test.ts`) et `window.tsx` (la fenêtre, sur
react-rnd). Une fenêtre qu'on ne sait plus remettre en place, c'est le bureau qui devient un piège.

- **La zone de travail** : entre la barre du haut (36 px, les trois boutons du Mac, « Jarvis » au centre) et la
  barre des tâches (40 px). Une fenêtre n'en sort jamais ; sa barre de titre reste toujours atteignable ; jamais
  sous 280 × 220 px.
- **Huit modes** : à sa place, agrandie, la moitié gauche ou droite, un des quatre quarts. Elle garde toujours sa
  place à elle pour y revenir. Les moitiés et les quarts pavent exactement la zone.
- **L'ancrage à la souris**, comme Windows 10 : glissée contre le haut, elle s'agrandit ; contre un côté, sa
  moitié ; dans un coin, son quart ; le bas seul ne fait rien, la barre est là. Un aperçu translucide montre où elle
  se posera. Glisser une fenêtre agrandie ou ancrée la décroche à sa taille, sous le pointeur.
- **Le clavier**, comme Win + flèches : de sa place, ⌘↑ agrandit, ⌘← ⌘→ une moitié, ⌘↓ réduit ; d'une moitié,
  ⌘↑ ⌘↓ le quart de ce côté, l'autre côté rend sa place ; d'un quart, les flèches parcourent les coins et
  reviennent à la moitié ; de l'écran entier, ⌘↓ rend sa place. Ctrl+Tab la fenêtre suivante (maintenu : le
  panneau des fenêtres). Jamais quand on écrit dans un champ.
- **La barre de titre** : 32 px, l'icône de l'application puis le titre en graisse normale ; à droite les trois
  boutons de légende de 46 px sur toute la hauteur, aux glyphes fins (le trait, le carré, les deux carrés quand
  elle est ancrée, la croix), allumés au survol, le fermer en rouge. Double-clic agrandit ou restaure ; clic droit,
  le menu de la fenêtre.
- **Le focus** : la fenêtre active porte un filet plus clair et son titre plein, les autres un filet plus faible et
  un titre adouci ; une seule est active. Jamais une bordure de couleur (Theo : « ça fait Windows »).
- **Une fenêtre par chose** : rouvrir un projet ramène sa fenêtre devant, sans en créer une autre.
- **La mémoire** : les fenêtres ouvertes, leur place, leur mode et leur bureau reviennent au redémarrage.
- **Les bureaux** : quatre au plus, le pager dans la barre des tâches, ⌃1 à ⌃4, ⌃← ⌃→ ; une fenêtre vit sur un
  bureau. **La vue des tâches** (F3, ou son bouton dans la barre) : toutes les fenêtres de tous les bureaux en
  cartes. **Afficher le bureau** (⌘D, ou le liseré tout à droite de la barre).
- Le flottant reste la règle pour les fenêtres de travail ; le simulateur, le navigateur et une question sont des
  fenêtres comme les autres.

### La barre des tâches (40 px)

De gauche à droite : **Démarrer** (la marque de Jarvis sur un carré plat), **la recherche** (un champ : un clic ouvre
la palette, ⌘K), **la vue des tâches**, **les bureaux** en pager, **les fenêtres ouvertes** (icône et titre, soulignées
quand elles tournent, allumées quand elles sont devant ; un clic réduit ou ramène ; le survol montre l'aperçu ; le
clic droit, la jump list ; le bouton clignote tant que ce qu'il tient t'attend), puis **la zone de notification** : le
son, le quota de la semaine, l'horloge sur deux lignes (heure, date), **Notifications**, et le liseré « Afficher le
bureau ».

### Le menu Démarrer

Un panneau de verre fumé à angles droits, sans bandeau : à gauche la liste — les projets (ce qui t'attend en premier, en
ambre), puis les missions en cours —, à droite les outils en tuiles de verre à filet (navigateur, simulateur, gestionnaire des
tâches, système, réglages, ajouter un projet) ; en pied, les raccourcis à apprendre. shadcn `DropdownMenu` dessous.

### Le centre de notifications

Le bouton Notifications de la barre ouvre un panneau sur la droite de la zone de travail (Échap ou un clic à côté le
ferme) : **T'attend** en tête, une ligne par chose avec son verbe en capitales mono (Tester, Répondre, Prod), la
mission, le projet et la phrase du cerveau ; puis **Au travail** (l'étape en cours, les tickets livrés) ; puis **Au
repos** ; en pied quatre actions rapides en tuiles. Un clic sur une ligne ouvre la mission. Il remplace la boîte
« Missions en cours » du bureau.

### La conversation (les codes des harness IA)

Theo, le 25 octobre au soir : « le visuel de la conversation doit être complètement adapté aux codes des harness IA
d'aujourd'hui… un style moderne de composant comme Vercel AI, comme au début pour Jarvis ». Donc, comme Vercel AI
Elements, Claude Code et Cursor : ton message en bloc discret à droite (fond `muted`, filet), collant en haut pendant
que la réponse défile ; la prose de Jarvis nue, sans carte ni « Jarvis dit », « Copier » et l'heure au survol ; son
travail en lignes d'outils (icône Carbon, verbe, cible en mono, état, chevron) repliables, les lectures groupées en
une ligne, la réflexion repliée, un diff en carte avec ses comptes, une commande qui dit en mots comment ça s'est
passé ; les agents en lignes ; les questions et la liste de tâches en cartes sobres ; « Jarvis travaille… » qui
scintille avec le temps ; la boîte de saisie en un bloc cadré avec sa barre d'outils (joindre, la consommation, ⏎,
le bouton flèche, un carré pour arrêter). Rien de Messenger ne reste.

### Ce qui reste à passer

Les pièces encore à la XP, à redessiner par jetons ou à retirer quand leur fonction est logée ailleurs : la corbeille
(la purge des dossiers), les pense-bêtes, le wizz et le carillon, les bulles de notification (celles du Mac les
remplacent), le lecteur Spotify (sorti de la barre, sa fenêtre reste), l'assistant d'ajout de projet, la boîte
d'erreur.

## Le bureau XP (forme du 2026-10-23, remplacée par Jarvis OS le 2026-10-25)

Gardé ici pour l'histoire et pour les règles de sens qui survivent (états, couleurs d'état, mono, formats,
rédaction, première personne) ; la forme XP n'est plus la cible.


**En une phrase** : Jarvis est un vieux bureau de travail, façon Windows Live Messenger. Chaque projet
est une icône sur le bureau ; ses missions sont des contacts, chacune avec son statut et son message
perso ; une conversation par mission, dans sa fenêtre ; une barre des tâches, les missions en cours et des
notifications qui disent ce qui t'attend (Theo, 2026-10-23 : « une DA comme MSN, en repartant sur
des composants OG », « un projet = un onglet sur le bureau », « il va falloir être bon sur l'UX et
l'UI, il ne faut pas se perdre »). Maquette de référence : `Bureau Jarvis`
(https://claude.ai/artifact/BRnb1kNjT1ouEWGvgJ7sRG).

Le bureau est la seule interface de Jarvis : il a remplacé l'écran d'avant (barre latérale, accueil,
cases vivantes, zone d'outils, dock), dont l'histoire est dans `git` et dans les décisions. Les
sections après celle-ci gardent le **sens** qui a survécu au changement de forme : le vocabulaire
fermé des états et leurs conditions, l'ambre réservé à « t'attend », jamais la couleur seule, deux
endroits au plus par écran pour une couleur d'état, la mono pour ce qui vient de la machine, les
formats, la rédaction, et Jarvis qui parle à la première personne.

### Les six règles, avant toute forme

1. **La métaphore sert, elle ne décore pas.** Chaque élément d'époque garde sa fonction : le statut
   dit l'état de la mission, le message perso ce qu'elle fait, la barre des tâches ce qui est ouvert,
   la notification ce qui t'attend, le wizz ce qui bloque. Rien de factice : pas de bouton qui ne fait
   rien (le « □ » d'une fenêtre l'agrandit vraiment), pas d'icône du bureau pour faire joli.
2. **Ce qui t'attend se voit d'où que tu sois** : les missions en cours, le bouton de la barre des tâches qui
   clignote, la notification. Jamais besoin de chercher une fenêtre pour le savoir.
3. **Pas de fouillis de fenêtres.** Jarvis range : la messagerie d'un projet à gauche, la
   conversation à côté ; une conversation ouverte remplace la précédente, sauf si tu la détaches.
   Tout se rejoint au clavier : ⌘K partout, un raccourci pour passer d'une conversation à l'autre.
4. **Une information, un seul endroit, la même partout.** L'état d'une mission vient des mêmes faits
   dans la liste, les missions en cours, la barre des tâches et la conversation : déduit de ce que Jarvis
   constate, jamais d'une étiquette à entretenir.
5. **Le brillant habille le cadre, le contenu reste net.** Dégradés, reflets et arrondis vont aux
   barres de titre, aux boutons, aux avatars, au volet des missions en cours, à la barre des tâches. Le texte d'une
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
| Notification | `sonner` (`toast.custom`) portant une `Balloon` | la bulle jaune de XP au-dessus de la zone de notification |
| Missions en cours | sur-mesure | la boîte du volet de tâches de XP |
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

Les cinq tons d'état restent ceux de « Couleur d'état », plus bas, en version claire. Clair d'abord, comme
l'original ; un thème sombre (« le bureau la nuit ») viendra s'il est voulu, jamais par défaut.

### Typographie

*(Remplacé le 2026-10-25 au soir : Geist et Google Sans Code, l'échelle d'`index.css` — micro 11, note 12, ui 13,
lecture 14, page 15 —, partout, le bureau compris. Selawik et Cascadia sont partis avec XP.)*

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
- **La conversation** (2026-10-24, d'après MSN Messenger 7.5 et Outlook Express) : tes mots dans un encadré bleu pâle,
  « Tu dis : », collé en haut tant qu'on lit sa réponse ; chaque réponse de Jarvis en carte de message : un bandeau
  (son état, son logo, « Jarvis dit (12:14) : », copier au survol), ses mots sur blanc avec des titres bleu XP et de
  l'air entre les paragraphes, ce qu'il a fait pour elle replié en pied de carte (« 2 commandes ») ; quand il réfléchit,
  la barre de démarrage de XP sous le dernier message.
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
  son journal. « Parler à Jarvis » ouvre à droite la conversation et les fichiers modifiés.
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

*(Remplacé le 2026-10-25 au soir : un seul jeu d'icônes, Carbon (`components/design/icons.tsx`), monochrome, à la
couleur du texte ; `og.tsx` garde les noms appris par les écrans du bureau et rend Carbon. Les bitmaps Fugue sont
partis avec XP.)* Les états restent des pastilles dessinées (`StateIcon`), un signe dedans (▶ ! ✓ × –) pour se lire
sans couleur.

### Formes

- **Arrondis** : 8 px en haut des fenêtres, 6 px en bas ; 3 px aux boutons gel, 4 px aux avatars ;
  Les **carrés de la piste** d'une mission restent nets : c'est le logo.
- **Ombres** : une fenêtre flotte (`0 14px 36px` bleu nuit à 45 %) ; une fenêtre inactive se
  désature un peu. Rien d'autre n'a d'ombre.
- **Mouvement** : le wizz (la fenêtre tremble 0,7 s, une fois) ; la notification qui monte ; le
  bouton de la barre des tâches qui clignote tant qu'une mission t'attend ; le crayon « est en train
  d'écrire » quand un agent travaille. Rien d'autre ne bouge, et rien sous `prefers-reduced-motion`.

## Couleur d'état

La forme est celle du bureau (« Couleurs », plus haut) ; le sens des couleurs d'état ne change pas.

**Cinq tons d'état, un sens chacun** (rôles fonctionnels de Primer [8][12]) :

| Ton | Token | Sens | Exemple |
|---|---|---|---|
| neutre | `--etat-neutre` | rien ne bouge : à faire, en attente, arrêté | à faire |
| actif | `--etat-actif` | ça travaille, ou c'est sélectionné (focus) | au travail |
| attention | `--etat-attention` | **toi**, tu dois faire quelque chose | t'attend |
| succès | `--etat-succes` | c'est prêt ou c'est réussi | à vérifier, fini |
| danger | `--etat-danger` | ça a échoué | erreur, bloquée |

Chaque ton a une variante `-texte` (contraste 4,5:1) pour le mot qui l'accompagne. L'ambre est le
seul ton qui crie, et il ne sert qu'à « t'attend » (Linear : ne pas réclamer une attention qu'on
n'a pas méritée [2]).

**Une couleur d'état crie à deux endroits au plus par écran : là où l'on lit l'état, et là où
l'on agit.** Sur BAS-1, une seule chose t'attendait et l'écran la disait sept fois en ambre ; quand
tout clignote, plus rien n'alerte. Dans une fenêtre de mission : l'état dans son bandeau (où l'on
lit), la carte qui t'attend avec ses boutons (où l'on agit). Partout ailleurs — onglets, étapes,
lignes du journal — l'état est un **rappel** : même icône, même mot, en gris. Le rouge et le bleu
suivent la même règle. Un message d'échec qui demande une décision garde son rouge.

**Le diff, seule exception sémantique.** Le vert et le rouge d'un diff (`--diff-ajout-*`,
`--diff-retrait-*`) disent « ligne ajoutée » et « ligne retirée », comme sur GitHub et Zed [22] ;
toujours doublés du signe `+` ou `−`, sur un fond discret.

**Les phases d'un ticket** (`--phase-plan`, `--phase-implement`, `--phase-review`, `--phase-demo`) :
violet, sarcelle, mauve, olive, sourdes et loin des cinq tons d'état. Elles disent « ce morceau-là
appartient à telle phase », jamais un état, et toujours avec le nom de la phase à côté.

**Jamais la couleur seule** [12][15][24][32] : un état s'affiche avec son icône **et** son mot.
L'icône seule n'est permise que dans une ligne dense dont le mot est déjà lu juste au-dessus ; elle
garde alors son mot en info-bulle et pour les lecteurs d'écran. Le type d'un ticket n'a pas de
couleur : un bug n'est pas une erreur de l'outil (`TicketTypeLabel`, `components/design/type.tsx`).

## États : un vocabulaire fermé

Composants : `StateLabel` et `StateIcon` (`components/design/state.tsx`). Un état qui n'est pas dans
cette liste n'existe pas ; en ajouter un est une décision, pas un détail d'écran (Sentry, Linear :
chaque état a une condition testable [38][7]). Les statuts d'une mission (« Les statuts, à la
manière de Messenger ») en sont la lecture au niveau de la mission.

**Gestion d'un ticket** — ce que *toi* tu as à faire, dans cet ordre fixe
([010](../decisions/010-deux-etats-par-ticket.md), catégories ordonnées de Linear [5]) :

| État | Ton | Condition |
|---|---|---|
| À faire | neutre | pas de session de travail |
| En cours | actif | un agent travaille sur lui |
| T'attend | attention | une question attend, ou ton test, ou ton oui |
| À vérifier | succès | son travail est fini, sa démo passée |

**Session, étape ou agent** — calqué sur les six états de session de Linear [7] : En attente
(neutre), Actif (actif), T'attend (attention), Erreur (danger), Fini (succès), Arrêté (neutre).
**Seul « Actif » s'anime**, et à un seul endroit par écran : là où le travail se fait ; ailleurs il
reste immobile (`StillMotion`). Rien ne bouge sous `prefers-reduced-motion`.

## Typographie de la machine

**Mono pour tout ce qui vient de la machine** (Cascadia Mono) : identifiant, branche, chemin, hash,
commande, durée, compteur, progression [31]. Chiffres tabulaires partout où l'on compare des
nombres [32]. Les jetons de taille de `index.css` restent (`text-micro` 11, `text-note` 12,
`text-ui` 13, `text-lecture` 14, `text-page` 15) : `cn` les connaît (`lib/cn.ts`).

## Formats

`src/shared/format.ts`, testés. Composants : `Ident`, `RelativeTime` (`components/design/misc.tsx`).

| Donnée | Format | Source |
|---|---|---|
| Identifiant de ticket | `BAS-12` : préfixe de 3 lettres tiré du nom du projet + numéro séquentiel par projet, en mono | Linear ENG-123 [4] |
| Temps relatif | `à l'instant`, `4 min`, `2 h`, `3 j`, date absolue au-delà de 30 j ; date complète en info-bulle | Primer RelativeTime [25] |
| Durée | `53 s`, `2 min 13 s`, `1 h 04` | GitHub Actions [9] |
| Jetons | `812`, `42 k`, `1,2 M` | Zed, Copilot [22][17] |
| Diff | `+81 −3` (vrai signe moins) | GitHub, Zed [22] |

Le numéro d'un ticket est posé à sa création et ne change jamais ; le préfixe se dérive du nom du
projet à l'affichage. Pas de prose quand un chiffre suffit : « 3 t'attendent », pas « 3 tickets
ont besoin de ton attention » [12][28].

**Jetons** : ce qu'une conversation a consommé, sous-agents compris — entrée neuve, mise en cache et
sortie, chaque message compté une fois (`main/transcript.ts`). Les relectures du cache restent à
part : chaque tour relit tout le contexte, et les compter ferait d'une heure de travail des millions
qui ne disent rien.

## Ce qu'on lit dans une fenêtre

Ces règles valent dans toute fenêtre du bureau, sur le blanc du contenu (règle 5 du bureau).

**Lire un message** — une mesure d'environ 72 caractères, une ligne de 1,65 et de l'air entre les
paragraphes : une longue réponse se lit en paragraphes, pas en pavé. Et Jarvis écrit pour être
survolé (son rôle) : l'essentiel d'abord, des listes, des titres quand c'est long.

**Code dans une phrase** — `calc.js`, `divide` : une pastille mono, un fond doux (l'encre à 8 %),
sans bordure — vingt dans un paragraphe ne font pas un damier. Une règle pour la conversation et les
documents (`.prose code`).

**Bloc de code** — `CodeBlock` (`components/design/code.tsx`), dans tout le Markdown que Jarvis
affiche : coloré par Shiki (grammaires de VS Code), dans notre cadre, mono 12 px ; une ligne trop
longue défile dans le bloc, jamais la fenêtre. Sans langage nommé, le bloc reste en mono sans
couleur.

**Diff** — les fichiers modifiés d'une mission ou de la mise en place, sur le modèle de « Files
changed » d'une PR GitHub [11][22] : l'arbre des fichiers changés, chaque fichier avec son
`+N −M` et sa lettre de statut (A, M, D, U), son diff unifié lu à la demande (numéros ancien et
nouveau, signe, ligne en mono). Au-delà de 1 500 lignes, un diff se coupe et le dit. Le processus
principal le lit par `git`, depuis l'ancêtre commun avec la base distante — le même point qu'une PR.

**Question** — `AskView.tsx`, la même partout où Jarvis demande (l'invitation de la conversation,
`QuestionCard.tsx`). **Ce qu'on décide d'abord** : la question, puis les choix l'un sous l'autre —
le recommandé en tête avec « recommandé » en mots, sa raison, et **son coût à part** : c'est ce qui
tranche. Puis le contexte, replié au-delà de son premier paragraphe. « Répondre autrement » ouvre
un champ libre.

**Plan** — `PlanView.tsx`, lu par `shared/planTasks.ts` : un chemin de tâches, chacune son numéro
sur un fil, et sa carte — ce qui marche, « Tu verras » (ce qu'une personne verra marcher), ses cases
de comportement (cochées une fois faites), « Pour l'implémenteur » replié. La tâche au travail est
cerclée de bleu ; une tâche finie se replie. « Texte » montre le plan tel qu'écrit.

**Démo** — `Demo.tsx` ([015](../decisions/015-la-fin-dun-ticket.md)) : une section par tentative,
la plus récente d'abord. Une démo bloquée ou ratée ouvre sur son résumé, écrit une fois par la
session : « Pourquoi », puis « À faire de ton côté », un geste par ligne. Dessous, le scénario
façon GitHub Actions : une étape par ligne (état en rappel, numéro, geste, durée), qui s'ouvre sur
« Geste », « Attendu », « Vu » et sa capture.

**Mémoire** — un onglet de la page d'un projet : ce que ses sessions ont retenu en travaillant (une
mémoire par projet, dans son dépôt). La remarque en titre, son type en rappel ; « Modifier » ouvre
son fichier, « Supprimer » demande une seconde fois. Quand une session retient quelque chose, une
bulle « Mémorisé · projet » monte au-dessus de la zone de notification ; l'index (`MEMORY.md`) ne se
montre jamais.

**Capture proposée** — une capture d'écran que tu viens de prendre, ou une image copiée, se pose
au-dessus de la zone de saisie : sa miniature, « Ajouter » qui la joint au message, une croix ; sans
geste, elle part après une minute.

**Éditeur par défaut** — réglé dans Réglages › Éditeurs (sans choix : le premier trouvé), lu par
`lib/editors.ts`. Partout où l'on ouvre un fichier, l'éditeur par défaut est l'action directe,
« Ouvrir dans un autre éditeur… » le sous-niveau ; l'ouverture à une ligne passe par le binaire de
chaque éditeur (`shared/editors.ts`), sinon le fichier s'ouvre seul.

**Une liste vide** dit ce qui viendra, en une ligne grise (`EmptyRow`), jamais un paragraphe :
« Aucune mission ici pour l'instant : dis à Jarvis ce que tu veux faire. »

## Rédaction

Casse de phrase, un verbe en tête des boutons, pas de point d'exclamation, des points de suspension
pour ce qui ouvre une suite (« Choisir une image… ») [28][32]. **Jarvis parle à la première
personne** : « Je réfléchis… », « Je n'ai pas pu lire tes projets », jamais « Jarvis est en train
de… » ; il tutoie.

## Raccourcis

Un raccourci s'affiche à côté de l'action qu'il déclenche — entrée de menu, recherche — pour qu'on
l'apprenne en le voyant [14][34] (`Shortcut`, `components/design/misc.tsx`). Jamais quand on écrit
dans un champ.

| Touches | Action |
|---|---|
| `⌘K` | la recherche : projets, missions, applications, commandes |
| `⌘↑` / `⌘↓` | agrandir ou restaurer la fenêtre devant / la réduire |
| `⌘←` `⌘→` | l'ancrer à la moitié gauche ou droite |
| `Ctrl+Tab` | la fenêtre suivante (maintenu : le panneau des fenêtres) |
| `⌃1`…`⌃4`, `⌃←` `⌃→` | passer d'un bureau à l'autre |
| `F3` | la vue d'ensemble de toutes les fenêtres |
| `⌘D` | afficher le bureau, puis ramener les fenêtres |
| `⌘⇧Échap` | le gestionnaire des tâches |
| `⌘[` `⌘]` | précédent et suivant dans l'Explorateur d'une mission |
| `Échap` | fermer ce qui est ouvert par-dessus (menu, vue d'ensemble, boîte) |
