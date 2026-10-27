# 05: Le kit de structure — ligne, titre de section, état vide, onglets, carte, popup, menu

**What to build:** une seule version de chaque élément de structure, sur shadcn et les rôles : la ligne (survol, appui, sélection en calques), le titre de section et l'en-tête de page, l'état vide, les onglets (un système au lieu de cinq), la carte (la hauteur par la clarté, l'ombre seulement pour ce qui flotte), la popup et la visionneuse (une seule, sur le cadre du ticket 02) et le menu. Tous les écrans passent dessus, et les doublons disparaissent (les ~16 lignes, ~12 titres, 7 états vides, 5 onglets, 3 calques de popup copiés, 2 visionneuses faites main). Échelle d'arrondis 4 / 8 / 12 / 16, espacements nommés, tailles de texte fixes (corps 12 / 14 / 16 / 20, titres 14 à 32). Chaque pièce a son test de rendu.

**Blocked by:** 04.

**Status:** partial — see remaining

- [x] Les captures comparées passent à 0 pixel changé, ou chaque différence est un alignement voulu, montré à Theo.
- [ ] Les compteurs « calques plein écran faits main » et « valeurs arbitraires de taille » baissent et sont abaissés ; les doublons sont supprimés. (compteurs baissés et verrouillés ; une partie des doublons reste, voir plus bas)
- [x] Chaque pièce du kit a un test de rendu qui passe.
- [x] Si le ticket ne tient pas dans une fenêtre, l'agent s'arrête sur un état vert et note ce qui reste.

## Fait (2026-10-27)

Pièces du kit (`components/ui/`), chacune testée dans `kit.test.tsx` :
- `pressable.tsx` — Pressable : un bouton du navigateur sans habillage, `type="button"` par défaut. Base de Row, Card et Tabs ; les 56 boutons faits main qui restaient du ticket 04 passent dessus.
- `tabs.tsx` — Tabs : un seul système (mots à plat, celui choisi sur le fond doux, icône et compte), rôle `tab` ou `radio`. Remplace PlainTabs, TextTabs, Segments, PaneTabs (garde son nom, posé dessus) et les onglets Radix soulignés ; classes `bureau-onglet*` supprimées. La barre qui les porte (filet, chemin de retour) reste à l'écran (`TabBar` d'un ticket).
- `dialog.tsx` — DialogSheet (la grande popup : voile + surface, taille donnée par l'écran, `above` pour passer au-dessus d'une autre) et Lightbox (visionneuse sur Radix : focus, Échap). Les réglages, la popup d'un ticket et la fenêtre d'une question passent sur DialogSheet ; les deux visionneuses faites main (conversation, dessins) sur Lightbox.
- `empty-state.tsx` — EmptyState (composition centrée, ou `inline` : une ligne grise de 40 px). Remplace l'EmptyState du panneau, les deux EmptyRow, PaneEmpty, Empty de l'accueil.
- `row.tsx` — Row (arrondi 8, survol / appui / sélection en calques 12 / 16 / 20 %, marque, seconde ligne, `trailing` ; 32 / 34 / 36 / 40 px). SalonRow est posé dessus, les entrées de la colonne des réglages aussi.
- `section-header.tsx` — SectionHeader (titre d'un groupe, compte, geste) et PageHeader (bande de 40 px). Remplacent Title (accueil / aperçu), PaneTitle, PageTitle (installation), PaneHead.
- `card.tsx` — Card (`sunken` / `raised` / `top`, la hauteur par la clarté, sans ombre ; cliquable ou lien, s'éclaircit au survol) et `cardClass()`. Une chose à faire de l'aperçu, une carte de la conversation et les documents de la fondation passent dessus ; `glassClass`, la pulsation et CardHeader / CardTitle… supprimés.
- Le menu avait déjà un seul style (`menu.ts`, ticket 02) : rien à fusionner, il suit l'échelle d'arrondis.
- Arrondis : une seule échelle 4 / 8 / 12 / 16 (`radius-sm` 6 → 8, `radius-lg` 10 → 12 ; `radius-chip`, `radius-button`, `radius-small` supprimés) ; `rounded-[var(--radius-*)]` et les px écrits à la main deviennent des classes nommées.

Gardien : boutons faits main 56 → 0, calques plein écran faits main 5 → 0, tailles arbitraires 171 → 161, couleurs arbitraires 11 → 11, noms français 283 → 271.

Captures (1 passage après un rechargement) : 12 écrans sur 13 bougent, tous d'alignements voulus (avant / après / diff dans le scratchpad de la session, `ticket05/`) — et les écarts déjà montrés au ticket 04, la référence datant d'avant sa fin (pastilles, ⌘K) :
- arrondis : couloirs du tableau, menus et toast à 12 au lieu de 10 ; onglets, lignes de menu et lignes en `rounded-sm` à 8 au lieu de 6 ;
- onglets : ceux d'un ticket dans sa mission et d'une page de projet passent du soulignement au fond doux ; les segments des réglages (langue, OS, durée d'un jeton, filtre MCP) perdent leur puits et prennent les onglets ;
- une ligne vide : corps 13 gris à 40 px partout (colonnes : 14 px pâle sur 28 px avant ; panneau d'un ticket : plus clair sur 52 px) ;
- colonne des réglages : icônes à 16 px dans la case de 20 px d'une ligne (18 px avant, le nom 2 px plus à droite) ;
- titres : les petites capitales « TITRE — N » de la consommation et de l'installation deviennent des titres en clair ;
- les documents de la fondation à l'arrondi 12 au lieu de 8 ; la visionneuse : un seul voile (fond du cadre à 80 %, 40 px d'air) ;
- au toucher : une ligne prend le calque d'appui pendant le clic.

## Reste

- Les tailles de texte fixes de Discord (corps 12 / 14 / 16 / 20, titres 14 à 32) ne sont pas posées : l'échelle d'aujourd'hui (11 / 12 / 13 / 14 / 15 / 16 / 20 / 26) ne s'y range pas sans changer presque tous les écrans. À faire avec la teinte Cendre et la densité (changement voulu, montré à Theo), en même temps que les ~28 `text-[Npx]`.
- Lignes (2026-10-27, suite) : Row a une variante `variant="rich"` — grande marque, titre à 500 sur une ligne grise (`detail`), 56 px au moins (hauteur nommée `row-rich` dans density.css : 56 en normale, 52 en compacte, 62 en aérée), calque de survol, `bg-selected` si choisie ; testée dans `kit.test.tsx`.
  - [x] passées dessus, mêmes classes : la ligne du récap de l'accueil (ce qui t'attend, les missions : `RecapRow`), ce qui t'attend dans l'aperçu d'un projet (ProjectOverview).
  - [ ] gardées, dessin à elles (passer dessus bougerait des pixels) : ProjectOverview MissionRow (py-2.5, pas de min-h, une barre de tickets sous la ligne, état en haut à droite) et le fil récent (une ligne de 40 px sans détail) ; homeRecap, la ligne d'un projet (grille de colonnes, 48 px) ; MissionReleases (survol seulement s'il s'ouvre, fond doux ouvert, px-2, détail en `text-subtle` composé) ; ProjectDocs (`.bureau-rang` : survol par la classe, choisie sur `surface-highest` et non `bg-selected`, min-h-11 px-3) ; ProjectFiles (arbre de 28 px indenté, survol à 50 %) ; ticketPanel (membres : avatar, nom à sa couleur, 52 px ou en haut) ; MissionDashboard (journal en grille, `.bureau-rang`) ; QuestionCard (choix : en haut, deux paddings, survol piloté au clavier) ; checkList (en haut, px-3) ; installer (étapes de 36 px, `.bureau-rang`) ; parts 135 (ligne de popover) ; ComposerTools (40 px avec filet) ; Demo (étape dépliable, `text-reading`) ; SetupWizard (dépôts de 28 px, `.bureau-rang`) ; ChatThread (brief d'un agent : ligne mono de 28 px). `PANE_ROW` / `RowIcon` / `.bureau-rang` (ProjectSecrets, ProjectDocs, Trash, McpInventory, settings) : leur choisie est sur `surface-highest`, pas sur le calque de sélection de Row — à aligner avec un changement voulu, montré à Theo.
- En-têtes (2026-10-27, suite) : PageHeader a une taille `size="shell"` (48 px, sa marque à 20 px, son nom en h1, un filet puis ses mots gris) ; testée dans le kit.
  - [x] MainHeader (Shell) supprimé, ses quatre appels passent sur `PageHeader size="shell"`, mêmes classes.
  - [ ] gardés : PanelHead (titre, barre de progression et méta sur trois étages), SettingsSection (une section avec son texte d'intro et ses lignes, deux tailles selon la page), ConversationHeader (posé sur IdentityBand, le carré du projet et le fil d'Ariane), MissionHead (48 px mais gap-3 / pr-2, pastille d'état et outils entre le titre et la droite), TicketHead (deux étages, titre en `text-display`), Head de QuestionCard (la question en prose, le détail dépliable), Category (l'exception admise).
- Cartes (2026-10-27, suite) :
  - [x] Tile et Panel de l'accueil sur `Card tone="sunken"` (la bordure ambre d'un chiffre qui attend passe par `className`), mêmes classes.
  - [x] la Card de QuestionCard devient `QuestionFrame` (plus de conflit de nom), posée sur `cardClass('top')` + son filet `border-normal`, mêmes classes.
  - [ ] gardées : TicketTile (fond teinté de la couleur du couloir, arrondi 8), les cartes de type de SetupWizard (sans fond au repos, bordure qui change au survol), le nœud de SkillTree (arrondi 8, la bordure s'éclaire au survol), le toast (rail de 2 px, ticket 08).
- Le carré d'un projet (ProjectSquare…), StateLabel / StateIcon, la ContextRing : ticket 08.
