# Recherche : nommer et hiérarchiser la page d'une mission

2026-10-24. Theo : « le ticket est mis dans une section qu'on ne nomme pas "Tickets", c'est à nous de le
comprendre ». La question : comment une page d'objet (une mission) doit nommer ses parties et ordonner ce
qu'elle montre, pour qu'on sache où regarder sans deviner.

## Ce que disent les sources

### Les gens lisent les titres, pas les pages

- Les utilisateurs balaient : ils lisent au plus 20 à 28 % du texte d'une page ; les titres et les
  étiquettes deviennent l'interface réelle. Lecture « en gâteau » : on lit les titres de section pour
  juger de la pertinence, on ne descend dans le texte que si un titre le promet (Nielsen Norman Group,
  résumé par [Raw Studio](https://raw.studio/blog/how-typography-hierarchy-boosts-ui-usability/),
  [Yale Usability](https://usability.yale.edu/ux/plan/establish-structure-findability/page-layout-and-content-organization)).
- Quand l'« odeur d'information » est forte (des titres clairs et littéraux), les tâches réussissent à plus
  de 80 % ; quand elle faiblit, à moins de 30 %. Des titres clairs battent des titres malins ou vagues
  ([IxDF](https://ixdf.org/literature/article/the-scent-of-information-give-users-the-confidence-to-click),
  [User Intuition](https://www.userintuition.ai/reference-guides/information-scent-diagnosing-why-users-dont-click)).

**Pour nous** : une zone sans titre oblige à deviner ce qu'elle contient. Les cartes de tickets sans le mot
« Tickets » au-dessus, les vues de la barre d'outils en icônes seules : deux zones sans odeur.

### La hiérarchie visuelle se fait avec trois leviers, et peu de niveaux

- Trois outils : la taille, le contraste (couleur, saturation), le regroupement (proximité, espace)
  ([NN/g, Visual Hierarchy](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/)).
- Pas plus de trois tailles de texte ; pas plus de deux éléments grands par écran ; deux couleurs
  principales et deux secondaires ; jamais la couleur seule. Le test du plissement d'yeux : flouter
  l'écran montre la hiérarchie réelle (même source, et [Squint Test](https://www.nngroup.com/videos/squint-test/)).
- Rapprocher un titre de son contenu, écarter les groupes entre eux
  ([NN/g, Proximity](https://www.nngroup.com/articles/gestalt-proximity/)) ; ce qui partage un cadre est
  lu comme un groupe ([NN/g, Common Region](https://www.nngroup.com/articles/common-region/)).
- Un écran « d'état d'un coup d'œil » doit encoder l'essentiel par la position et la longueur (lues
  avant toute attention), la couleur seulement en renfort ; « si tout est mis en avant, rien ne l'est »
  ([NN/g, Dashboards: Preattentive](https://www.nngroup.com/articles/dashboards-preattentive/)).

**Pour nous** : le bandeau, la conversation, l'explorateur, les cartes, la ligne du bas ont tous le même
poids ; l'orange apparaît à trois endroits pour la même attente.

### Windows l'avait écrit pour ses pages : le Panneau de configuration de Windows 7

Les règles des pages « hub » et « spoke » de Microsoft
([Control Panels, Windows 7 UX Guidelines](https://learn.microsoft.com/en-us/windows/win32/uxguide/winenv-ctrl-panels)) :

- **Une page d'objets (« object-based hub »)** présente ses objets dans une liste, quand il peut y en avoir
  plusieurs ; un clic sélectionne, un double-clic ouvre.
- **Chaque page a une instruction principale** : sur un hub, l'objectif de l'utilisateur ; sur une page
  de tâche, ce qu'il faut faire, au verbe précis. Le texte de la page ne la répète pas.
- **Le titre de la page est dans la barre d'adresse** : le nom de l'élément pour le hub, un résumé du but
  pour une page de tâche.
- **Les tâches essentielles dans la zone de contenu, les secondaires dans le volet de gauche** : le volet
  est la zone la moins découvrable.
- **Plus de sept liens : les grouper sous des titres** ; moins de sept : un seul groupe, sans titre.
- **Les liens de tâche commencent par un verbe**, disent précisément ce qu'ils font, et le même langage se
  retrouve du lien à la page à son bouton.
- **Garder l'important visible sans défiler.**

### Les outils de projet nomment chaque zone

- Linear : la page d'un projet a des zones nommées — ses propriétés (état, responsable, date), sa
  description, ses jalons avec leur pourcentage, puis ses tickets, et ses mises à jour
  ([Linear, project overview](https://linear.app/docs/project-overview),
  [project updates](https://linear.app/changelog/2023-08-16-project-progress-reports)).
- Windows XP, l'Explorateur : son volet de gauche est fait de boîtes titrées — « Gestion des fichiers et
  dossiers », « Autres emplacements », « Détails » ([Wikipedia, Features new to Windows XP](https://en.wikipedia.org/wiki/Features_new_to_Windows_XP)).
- Basecamp : la « Hill Chart » répond à la question « où en est vraiment le projet ? » qu'une liste de
  tâches ne dit pas ([Basecamp](https://basecamp.com/hill-charts)).

## Ce que ça veut dire pour la page d'une mission

| Constat sur l'écran | Règle qui s'applique | Correction |
|---|---|---|
| Les cartes de tickets sous aucun titre | Titres littéraux, odeur d'information | Un titre « Tickets » au-dessus, avec ce qu'ils disent : « 1 t'attend · 2 à venir » |
| Les vues de la barre (tickets, agents, fichiers, livraisons, note) en icônes seules | Liens clairs, au verbe ou au nom précis | Des onglets écrits : « Tickets », « Journal des agents », « Fichiers modifiés », « Livraisons », « Note » |
| L'adresse dit seulement le nom de la mission sur l'accueil | Le titre de la page dans l'adresse | « Mission › Tickets », comme pour les autres vues |
| L'attente dite trois fois (bandeau orange, carte, conversation) | Si tout est mis en avant, rien ne l'est | L'attente vit sur la carte du ticket ; le bandeau dit l'état de la mission en mots, sans répéter la consigne |
| Bandeau, conversation, cartes, ligne du bas au même poids | Trois tailles au plus, deux éléments grands | Grands : le titre de la mission et la carte qui t'attend. Le reste petit |
| Pas de phrase qui dit à quoi sert la zone de droite | Une instruction principale par page | Sous le titre, une ligne : « Ce que la mission construit, ticket par ticket » |

## Ce qui n'est pas tranché

- Les groupes par état (« T'attend », « En cours », « À venir », « Livrés ») sous leurs propres titres :
  Windows ne les recommande qu'au-delà de sept éléments. Sous ce seuil, un seul groupe « Tickets », chaque
  carte disant son état.
- Faut-il garder la conversation à gauche comme zone sans titre ? Elle se nomme par sa forme (Messenger) ;
  à voir à l'usage.

## Les logiciels de l'époque : comment ils rangeaient leur contenu

Ceux que le bureau reprend (Messenger 2009, Windows XP à 7, Office 2007, et leurs voisins Apple).

### Windows Live Messenger 2009 : la liste de contacts

- Les contacts sont **rangés en groupes titrés**, chaque titre avec son compte (« En ligne (3) »), repliable.
  Les **favoris en haut**, avec de grandes images ; les autres plus petits ; les hors ligne à part, qu'on
  peut cacher. Chaque taille d'affichage se choisit (grande, moyenne, petite, état seul)
  ([Windows Blog, août 2009](https://blogs.windows.com/windowsexperience/2009/08/12/customizing-your-windows-live-messenger-contact-list/)).
- **L'état d'un contact se lit sur lui** (le cadre de son image, son état entre parenthèses), mais **son
  groupe dit déjà où il en est** : on sait où regarder avant de lire un nom.

### Outlook 2003 et 2007 : la boîte de réception

- Trois volets : les dossiers à gauche (titrés « Courrier », « Dossiers favoris », avec le nombre de non-lus),
  la liste au milieu, le message à droite.
- **La liste est découpée par des titres de groupe repliables** : « Aujourd'hui », « Hier », les jours de
  la semaine, « La semaine dernière »… « Plus ancien »
  ([Microsoft Support](https://support.microsoft.com/en-us/office/group-or-ungroup-messages-in-your-inbox-c6d17df3-8488-42b2-a773-278686205478),
  [msoutlook.info](https://msoutlook.info/?p=529)). La barre d'état compte : « Éléments : 34, Non lus : 2 ».

### L'Explorateur, de XP à 7

- XP : à gauche, **des boîtes titrées** — « Gestion des fichiers et dossiers », « Autres emplacements »,
  « Détails » —, leurs tâches changent avec le dossier (« Gestion des images » dans un dossier de photos)
  ([Wikipedia](https://en.wikipedia.org/wiki/Features_new_to_Windows_XP)).
- Vista et 7 : une barre de commandes qui change selon la sélection, un volet de navigation titré
  (« Favoris », « Bibliothèques »), **les éléments groupés sous des titres avec leur compte** (« Disques
  durs (2) »), et **un volet de détails en bas** pour ce qui est sélectionné
  ([PCWorld](https://www.pcworld.com/article/499018/windows_explorer_explained_changing_the_layout.html)).

### Le Panneau de configuration de XP

- La page commence par **une consigne en titre** : « Choisissez une catégorie », neuf grandes icônes ; dans
  une catégorie, « Choisissez une tâche… » puis « …ou choisissez une icône du Panneau de configuration »
  ([GCFGlobal](https://edu.gcfglobal.org/en/windowsxp/customizing-windows-xp-using-the-control-panel/1),
  [O'Reilly](https://www.oreilly.com/library/view/windows-xp-pro/0596008988/ch08.html)).

### Le ruban d'Office 2007

- **Des onglets nommés par activité** (Accueil, Insertion, Mise en page), **chaque groupe de commandes
  titré en dessous** (Presse-papiers, Police, Paragraphe), **les commandes importantes en grand**, les
  autres en petit. Des **onglets contextuels** n'apparaissent que quand l'objet est sélectionné. Il est
  né parce que les gens ne trouvaient pas les fonctions qui existaient
  ([Wikipedia, Ribbon](https://en.wikipedia.org/wiki/Ribbon_(user_interface))).

### Le Finder de Leopard et iTunes

- La barre latérale a **quatre sections, chacune précédée d'un titre repliable** (Appareils, Partagés,
  Emplacements, Rechercher), sur le modèle de la liste de sources d'iTunes (Bibliothèque, Store, Listes
  de lecture) ([O'Reilly](https://oreilly.com/library/view/mac-os-x/9780596529529/ch01s02.html),
  [Engadget](https://www.engadget.com/2007-10-26-24-hours-of-leopard-finder.html)). La barre d'état
  d'iTunes résume la vue : « 120 morceaux, 7,4 heures, 650 Mo ».

### Ce qu'ils ont tous en commun

1. **Aucune zone sans nom.** Onglets nommés, boîtes titrées, sections à titre, groupes à titre.
2. **Un titre de groupe porte son compte** : « En ligne (3) », « Disques durs (2) », non-lus à côté du dossier.
3. **On groupe par ce qui compte pour la décision** : Messenger par état (en ligne d'abord), Outlook par
   date (le récent d'abord), l'Explorateur par type. Le groupe dit l'état avant l'élément.
4. **Le plus important en haut et en plus grand** : les favoris de Messenger en grande image, les commandes
   principales du ruban en grand bouton, les neuf grandes catégories de XP.
5. **Une consigne en tête de page** : « Choisissez une catégorie ».
6. **Une barre d'état qui résume** : « 34 éléments, 2 non lus ».
7. **Le détail à part** : le volet de lecture d'Outlook, le volet de détails de l'Explorateur.
8. **Ce qui ne sert pas maintenant n'apparaît pas** : onglets contextuels, tâches qui changent avec le dossier.

### Ce que la page d'une mission en prend

- **La liste des tickets comme la liste de contacts de Messenger** : des groupes titrés par état, avec leur
  compte, repliables — « T'attend (1) », « En cours (0) », « À venir (2) », « Livrés (3) » —, ce qui
  t'attend en haut et en grand, les livrés en petit, repliés. Le groupe dit l'état ; la carte n'a plus
  besoin d'une étiquette.
- **Une consigne en tête** : « Les tickets de la mission », et dessous une phrase sur ce qu'on y fait.
- **Des onglets écrits**, comme le ruban et le Gestionnaire des tâches : Tickets, Journal des agents,
  Fichiers modifiés, Livraisons, Note.
- **Une barre d'état qui compte** : « 6 tickets · 1 t'attend · 3 livrés ».
- **Le détail à part**, comme aujourd'hui : la page du ticket à sa place, la ligne « En direct » en bas.
