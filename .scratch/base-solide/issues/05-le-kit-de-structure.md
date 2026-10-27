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
- Lignes encore sur Pressable avec leurs classes à elles (même dessin répété, à poser sur Row avec une variante « riche » titre + détail sur 56 px) : homeRecap 192 / 267, ProjectOverview 107 / 353 / 402, MissionReleases 127, et les lignes de ProjectDocs, ProjectFiles, ticketPanel, MissionDashboard, QuestionCard (choix), checkList, installer, parts 135, ComposerTools, Demo, SetupWizard, ChatThread (brief d'un agent). `PANE_ROW` / `RowIcon` / `.bureau-rang` (ProjectSecrets, ProjectDocs) aussi.
- En-têtes encore à part : PanelHead (design/panel, avec sa barre), SettingsSection, Category (catégorie de la colonne, l'exception admise), MainHeader, ConversationHeader, MissionHead, TicketHead, Head de QuestionCard.
- Cartes encore à part : la Card de QuestionCard (même nom que celle du kit), TicketTile du tableau, Tile / Panel de l'accueil, les cartes de type de SetupWizard, le nœud de SkillTree, le toast (avec son rail de 2 px à gauche, à retirer avec le bureau, ticket 08).
- Le carré d'un projet (ProjectSquare…), StateLabel / StateIcon, la ContextRing : ticket 08.
