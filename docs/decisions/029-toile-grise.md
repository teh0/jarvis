# 029 — Toile grise, un accent : un OS pour devs, sans costume

Date : 2026-10-25. État : **adoptée** ; construite en six tranches sur `feat/toile-grise`, jugée par Theo sur
l'instance de dev. Remplace [028](028-jarvis-os.md) (la file, la carte, les faits) : sa directive a été retirée
par Theo le jour même (« la directive n'était pas la bonne ») après une première tranche revertée. On n'est pas
reparti de 028 : d'abord une veille en vraies captures, trois directions nommées, et Theo a choisi la deuxième
(« on part sur la 2 »). Les règles de sens de 028 (un état dit une fois, les faits à côté des affirmations, l'ambre
à « t'attend » seul) tiennent toujours ; sa structure (la Boîte, les tuiles, un espace par projet) n'a pas été
construite. Le langage qui en sort est écrit dans [`docs/design/langage.md`](../design/langage.md).

## Ce qu'on a décidé

Jarvis reste un OS à l'écran — un bureau, des fenêtres libres, une barre en bas — mais **sans costume** : la toile
est un gris presque noir, le texte fait la hiérarchie (blanc pour ce qui compte, gris pour le reste, mono gris pour
les faits), une seule couleur d'accent, l'ambre réservé à ce qui t'attend. Les références sont celles que les
collègues ont sous les yeux : Linear, Raycast, Vercel, l'app de bureau de Claude Code, Codex. Theo, au cadrage du
soir : « créer un outil vraiment agréable à utiliser pour des devs » ; et devant la première tranche, la règle qui a
tout réglé : « mettre le curseur entre le style dev puant et les apps modernes ».

De la métaphore de l'OS et de la simplicité de XP, on garde ce qui servait : **un dossier par projet** (un carré sur
le bureau), **une fenêtre par mission et par ticket**, **la barre en bas avec l'onglet qui te signale** (une ligne
ambre qui respire sous le nom de la fenêtre, tant que tu n'as pas regardé), **l'installeur à étapes**, **la
corbeille** des dossiers de travail finis, **le lecteur** et son disque. Ce qui part : les contacts Messenger et
leurs statuts, les bulles de XP, le volet « Missions en cours », le wizz qui secoue une fenêtre. Le costume XP tout
entier devient un easter egg (`atelier:os` = `xp`, à la main) : les mêmes fenêtres, les mêmes composants, d'autres
jetons.

## Les choix, un par un

Chaque choix a été fait devant l'écran, sur l'instance de dev, et chacun est tenu par un jeton ou une règle dans le
code ; les mots de Theo sont ceux de la journée.

- **Une fenêtre plus claire que la scène.** « Je trouve que c'est très sombre le fond des fenêtres. » Toutes les
  surfaces remontent d'un cran : la scène à 0,185, la fenêtre à 0,21, les panneaux à 0,23, les creux (champs,
  terminal) restent à 0,17. Une fenêtre se détache en clair sur le bureau, comme dans Linear ou Codex ; ce qu'on
  tape reste plus sombre qu'elle.
- **Une bande d'en-tête.** « Il n'y a pas assez de contraste entre le header et le corps de la fenêtre. » Un jeton
  `--bureau-entete` (0,25) porte la barre de titre, la bande d'une fenêtre et la ligne de faits sous le titre, un
  filet dessous. On voit d'un coup où une fenêtre commence et ce qu'elle tient.
- **Des rayons de 4 et 6 px.** « Ça reste encore très cubique tout ça, non ? » Angulaire voulait dire « pas de
  bulle », pas « tout à 90° » : 4 px sur une commande (bouton, champ, onglet de la barre, creux de la jauge,
  pastille), 6 px sur un panneau (fenêtre, menu, carte, toast, carré d'un projet), jamais plus rond. Seuls le logo
  et ses petits carrés restent à angle droit : c'est la marque.
- **Trois glyphes fins à droite du titre.** D'abord des carrés : « les boutons de fermeture en carré, ça fait trop
  geek, trop pixel art » ; puis trois feux ronds façon Mac, juste sous ceux du Mac : « ça fait ton sur ton… pas
  forcément reprendre la convention OS pour ce cas précis ». Donc −, +, × en encre douce à l'autre bout de la barre,
  le × sur un fond rouge léger au survol, pâles sur une fenêtre sans focus. Les codes Mac restent pour le clavier
  et l'ancrage, pas pour le chrome.
- **Des onglets dans la barre.** « Les onglets ne font pas trop onglet, ça manque de finesse. » Chaque fenêtre
  ouverte est un onglet : son icône à 16 px (le carré du projet, sinon l'icône Carbon de l'écran) et son nom ; celui
  qui est devant sur une surface un cran plus claire avec son filet, un filet fin entre les autres ; au pied, une
  ligne de 2 px dit une fois ce qu'il tient — bleue : ça tourne ; ambre qui respire : ça t'attend.
- **Le disque dans le lecteur.** « Sur l'ancienne version de Jarvis il y avait un disque qui tournait, une finesse
  dans l'UI. » Un disque de 20 px, la pochette dessus quand Spotify la donne, un tour en quatre secondes pendant la
  lecture, arrêté sur place en pause ; le titre en mono gris, coupé net plutôt que défilant.
- **La jauge de l'IA.** « Il manque la batterie pour montrer l'état de consommation d'IA. » Un creux de 28 × 10 px
  au filet de 1 px, rempli depuis la gauche de ce qui reste de la semaine ; gris, ambre sous 20 %, rouge sous 5 % ;
  au survol, chaque fenêtre du forfait. Theo a lu la jauge vide de l'instance de dev comme un bug : sans forfait
  connu, le creux seul, en pointillés, et la carte dit pourquoi. Un état vide doit se lire comme un état.
- **L'aurore.** « Essaye de créer un fond animé stylé. » Calme, parce que Jarvis reste ouvert des heures : trois
  lueurs très sombres dans les teintes de la scène qui dérivent sur 90 s, la grille de 32 px du logo, et dessus
  trois à six carrés qui s'allument à 6 % de blanc et s'éteignent. Douze images par seconde, rien quand la fenêtre
  est cachée, une image fixe si le Mac réduit les animations ; mesuré : ≈ 2 % du processus de rendu.
- **La conversation à deux voix.** Ce qui manquait de clarté : qui parle, ce qui se passe maintenant, trop d'icônes
  et d'états. Tes mots sont le seul bloc, à droite, un cran plus clair ; la prose de Jarvis est nue, pleine largeur
  sur 70 ch, sans « Jarvis dit : » ni avatar. Un appel d'outil est une ligne mono de 22 px avec son point d'état,
  trois de suite se replient en une phrase, une commande ouvre son terminal dans sa ligne, la réflexion est une
  ligne grise repliée, un agent est une ligne là où il a démarré. Une seule ligne vivante au-dessus de la zone de
  saisie dit ce que je fais, à la première personne, avec le temps. Le filet du champ qui a le focus s'éclaircit au
  lieu de passer au bleu (« c'est normal l'outline bleu ? » : un liseré vif ressemblait à un bug).
- **La question en carte.** « Le bloc "Jarvis te demande" n'est pas du tout UX, ça permet d'afficher peu de
  choses. » La question est une carte dans le flux, là où je l'ai posée : un rail ambre de 3 px, la question en
  encre forte, pourquoi je demande en prose aussi longue qu'il faut, les choix en lignes avec leur raison et le
  recommandé, ↑↓ ↩ 1–9 Esc ; tes propres mots vont dans la zone de saisie. Répondue, elle se replie en une ligne
  grise.
- **La fenêtre d'un projet.** Une seule, façon Réglages du Mac : une bande d'en-tête (l'icône, le nom, « T'attend »
  une fois en ambre, les faits en mono), une colonne de mots nus à gauche — Missions avec son compte, puis Fondation,
  Mémoire, Figma, Secrets, MCP —, le volet à droite. Les missions sont une liste plate, une ligne par mission groupée
  par ce qu'elle te demande, celle qui t'attend sur le fond ambre, une fois. La messagerie d'un projet et ses fenêtres
  d'outil à part sont parties.
- **La fenêtre d'une mission.** Sa tête dit son titre, son état en un mot — ambre seulement s'il t'attend — et ses
  faits lus dans git (branche · worktree · tickets livrés · +n −m) ; plus d'image, plus de message perso, plus de
  second état nulle part. Le kanban devient quatre listes planes (un jour : le 26 octobre Theo demande le tableau
  kanban de retour, en cartes sobres) ; le journal, un log en mono ; les fichiers et les livraisons, des lignes ; le
  plan, une liste numérotée. La disposition ne change pas : la conversation d'un côté,
  l'explorateur de l'autre, « En direct » dessous.
- **L'installeur.** Theo garde la structure du programme d'installation d'époque (« il faut envisager plus
  d'étapes » : toutes les étapes listées à gauche, Bienvenue, Précédent / Suivant, Terminé, et sur chaque page ce
  que j'ai lu et compris avant de demander quoi que ce soit) et lâche son costume : la bande blanche, l'image bleue,
  les boutons gel, la barre verte, les icônes Fugue. Il prend le cadre de la fenêtre d'un projet ; une question y
  vient dans la carte de la conversation, jamais seule.
- **Les cinq règles des fenêtres.** « La gestion des fenêtres dans un OS, c'est la base. » Le fenêtrage libre est
  gardé et devient une fondation écrite et testée (`windows.ts`, 21 tests) : la zone de travail, l'ancrage à 24 px
  d'un bord (moitié, tout, quart ; le bas jamais), le décrochage au glisser comme au redimensionnement, la mémoire
  des places, le tour des fenêtres au clavier (⌘` ⇧⌘` ⌘M ⌘W). Pas de Mission Control, pas de gestionnaire neuf.

## Ce qu'on a laissé de côté

- **Les deux autres directions de la veille.** La 1, « Tuiles et filets » (des tuiles sans chevauchement, des
  filets partout, l'esprit Omarchy), et la 3, « Verre et trois colonnes » (des panneaux translucides, une
  disposition fixe). Theo a choisi la 2 et on ne mélange pas : « mélange foireux » était le refus de la veille. Le
  verre pourra venir plus tard par les jetons seuls, sans toucher à la structure.
- **La structure de 028** : la file « Boîte » comme accueil, la carte qui se suffit (`wait_command`, le verdict
  « C'est bon / Pas bon »), les tuiles à la place des fenêtres libres, un espace par projet dans la barre. Rien de
  cela n'est construit ; le bureau reste des carrés, les fenêtres restent libres. Si un vrai cas le redemande, ce
  sera une décision neuve.
- **Les faits que l'écran ne savait pas encore lire**, faits le 25 au soir, un par un : la durée d'une réflexion
  (« A réfléchi 3 s › », lue dans les horodatages du transcript, ou dans le flux en direct), les fichiers changés d'un
  tour lus dans git à la fin du tour (« d'après git », une photo du dossier au départ, une à l'arrivée, gardées dans
  la base), le nom du forfait (« forfait Max » sous la zone de saisie et en titre de la carte de la jauge), la date de
  la dernière livraison d'un projet dans sa tête (« dernière livraison 21 oct. », lue dans ce que l'agent de livraison a
  déclaré), et la jauge relue dès qu'un compte change — qui dit aussi, en ambre, quand le jeton d'un compte a expiré,
  et la commande qui le rafraîchit. Ce que Jarvis ne fait toujours pas : rafraîchir ce jeton lui-même ; seul Claude
  Code tient son login.

## Comment on l'a fait

Une veille d'abord, en vraies captures et jamais de mémoire : une page de 29 captures, trois directions nommées,
chacune avec un bureau, des fenêtres et une référence de chat ; Theo en a choisi une le soir même. Puis **une
tranche par écran, un agent neuf par tranche**, dans l'ordre du cadrage : le bureau (le noyau, « ça en dira long »),
la conversation, la fenêtre de mission, la fenêtre de projet, l'installeur, les réglages et les petites fenêtres avec
la page Système, enfin les fenêtres. Un commit par lot, la branche poussée après chaque tranche, des captures de
l'instance de dev (`~/.jarvis-dev`, port 9339), et les retours de Theo en direct sur la tranche 1 (deux passes :
pixel art, onglets, disque, jauge ; puis « très cubique », l'aurore, la jauge vide). À partir de la tranche 2b, le
rituel change à sa demande : « vas-y continue, ne m'attends pas, propose-moi quelque chose de complet sur le plan UX
UI et je te ferai des retours ». Il juge l'ensemble sur l'instance de dev. La page Système joue chaque pièce avec les
vrais composants sur un échantillon passé par le vrai réducteur, jamais un dessin d'elle : une pièce neuve y vient
d'abord.

## Ce qui reste

- **Le regard de Theo sur l'ensemble**, puis la fusion dans `main` ; rien n'y va sans lui.
- **L'easter egg XP** a son interrupteur, fait le 25 au soir : dans ⌘K, taper « xp » (ou « 2001 », « messenger »)
  révèle « Peau Windows XP (easter egg) », qui devient « Revenir au bureau de Jarvis » une fois dessus (un toast :
  « Bienvenue en 2001. » / « Retour en 2026. ») ; les Réglages ne proposent XP que tant qu'il est allumé, avec le
  même « Revenir ». La peau XP est jouable, plus rustique depuis que ce que plus rien ne dessine est parti.
- **Les faits manquants** ci-dessus sont lus. Ce qui reste autour : le compte d'un tour d'après git est approché pour
  un fichier que j'avais déjà touché avant le tour (exact pour un fichier propre), et un tour qui repart tout seul
  (un sous-agent de fond qui revient) n'a pas sa photo du dossier ; le jeton expiré d'un compte se constate, il ne se
  rafraîchit pas d'ici.
- **Ce qu'on a vu en construisant** : la page Système indexait deux liens par la même adresse et React le disait 76
  fois au rechargement (corrigé) ; un changement du renderer recharge la fenêtre de Theo pendant qu'il travaille, à
  prévenir avant de toucher aux composants partagés.
