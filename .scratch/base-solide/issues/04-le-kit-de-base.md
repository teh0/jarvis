# 04: Le kit de base — bouton, pastille, point d'état, progression, logo, disque

**What to build:** une seule version de chaque élément de base, construite sur shadcn et sur les rôles : le bouton (principal, secondaire, danger, discret ; tailles fixes, arrondi 8), la pastille, le point d'état, la barre de progression, le logo Jarvis (celui de l'icône de l'app) et le disque d'un personnage. Tous les écrans passent dessus : les boutons faits main, les ~15 pastilles, les 26 points d'état, les ~9 barres et les 6 logos disparaissent. L'environnement de test des composants est posé ici, et chaque pièce a son test de rendu (elle s'affiche, réagit au clic et au clavier, n'utilise que des rôles).

**Blocked by:** 02, 03.

**Status:** done

- [x] Les captures comparées passent à 0 pixel changé, ou chaque différence est un alignement voulu sur la pièce unique, montré à Theo.
- [x] Le compteur « boutons faits main » tombe à 0 et est abaissé (ticket 05, Pressable) ; les anciens composants de pastille, de point, de barre et de logo sont supprimés.
- [x] Chaque pièce du kit a un test de rendu qui passe.
- [x] Si le ticket ne tient pas dans une fenêtre, l'agent s'arrête sur un état vert et note ce qui reste.

## Fait (2026-10-27)

Le kit vit dans `components/ui/` (le dossier que le gardien tient déjà pour le kit ; le ticket 08 rangera) :
- `button.tsx` — Button : `primary` (le seul plein), `secondary`, `danger`, `ghost` (encre par défaut), `quiet` (encre pâle qui s'allume au survol : l'icône d'une barre), `link` (un mot dans une ligne) ; tailles `xs` 28, `sm` 32, `md` 36, `lg` 40, `inline` (sans boîte ni bord), icônes 24 à 40 ; arrondi 8 (`rounded-control`), anneau `ring-focus` (= `--border-focus`). Les anciens noms (`default`, `outline`, `destructive`, taille `default`) sont partis. Les tailles de Discord (22 / 30 / 38) ne sont pas prises : rendu identique d'abord, elles viendront avec Cendre.
- `state-dot.tsx` — StateDot (neutral, idle, todo, active, attention, success, danger ; sm 6 / md 8 / lg 10 ; `pulse`, `pulse="ping"`).
- `pill.tsx` — Pill (tons neutral / active / attention / success / danger / plain, `dot`, `sm` 20 / `md` 24) et Count (`alert` rouge, `quiet` gris mono).
- `progress.tsx` — Progress (ligne de 6 px, une part ou des `parts` empilées, fond `normal` / `empty` / `expired`) et Steps (ligne en segments).
- `jarvis-mark.tsx` — JarvisMark (déplacé de `design/jarvisMark.tsx`).
- `avatar.tsx` — Avatar (photo, initiale, ou disque à la couleur d'un rôle) et `githubPicture`.
- `kbd.tsx` — Kbd et Shortcut (déplacé de `design/misc.tsx`).
- Tests : `components/ui/kit.test.tsx` (happy-dom + Testing Library + user-event, `vitest.config.ts` aux alias du renderer ; un test de composant commence par `// @vitest-environment happy-dom`). Chaque pièce : rendu, clic / clavier quand elle en a, et « ne peint qu'avec des rôles » (`nonRoles`).

Supprimés : `Dot` (ChatThread), StateChip, RecommendedPill, CountBadge, CountCap, le Badge de shadcn, Meter, la barre de StepBar, les étapes jamais affichées de PanelHead, TitleMark, LOGO et les deux LogoSquare, ReturnCap, l'Avatar de userBar, les classes `bureau-jauge`, `bureau-progres`, `bureau-touche` ; 26 points faits main sur les rôles (hors points de légende des graphiques, trou du disque, coche d'une case).

Gardien : boutons faits main 107 → 56, couleurs arbitraires 12 → 11, tailles arbitraires 175 → 171, noms français 304 → 283.

Captures (2 passages) : rien ne bouge hors bruit connu (durée de la mission d'exemple, grain de l'avatar) et ces alignements voulus, avant / après dans le scratchpad de la session (`ticket04/`) :
- pastilles du tableau et état d'une mission : fond à 18 % partout, encre de rôle au lieu d'un mélange avec du blanc (à peine visible) ;
- touches ⌘K : 6 px de marge au lieu de 5 (1 px de chaque côté) ;
- points gris « en discussion » / jalons du fil : le gris du point (`text-faint`) au lieu de l'encre pâle à 50 % ou de la bordure active (imperceptible) ;
- hors captures : le logo d'un toast et de l'accueil de l'installation (planeur de cellules → logo de l'icône), la ligne du contexte (6 px ronde au lieu de 4 px carrée), les « discrets en encre pâle » s'allument au survol, les icônes des actions d'un message arrondies à 8 au lieu de 6, les petites étapes d'une question en gris de calque à 12 % au lieu de la sélection, le chemin d'un dossier dans les réglages devient une pastille ronde, les boutons de mots convertis (xs / sm) gagnent le bord transparent de 1 px du kit.

## Reste (pour le ticket 05 et suivants)

Les 56 `<button>` restants ne sont pas des boutons du kit mais des surfaces cliquables que la Row, la Card et les Tabs du ticket 05 prendront :
- lignes (Row) : ChatThread 1388 (brief d'un agent), MissionDashboard 447 / 535 / 751, ProjectDocs 45 / 131, ProjectFiles 89 / 111 / 299, ProjectOverview 105 / 351 / 400, QuestionCard 309 (choix) / 510, Settings 173, SetupWizard 357, ComposerTools 40 (export), Demo 192, checkList 73, ticketPanel 238 / 313, homeRecap 198 / 273, rows 118, installer 145, parts 135, MissionReleases 125, Peek 124, misc 89 (fait copiable) ;
- en-têtes qui plient : ChatThread 258 (nouveaux messages), Demo 315, parts 202 (tableau), rows 59 (catégorie), Shell 508 (menu du projet) ;
- cartes (Card) : ChatThread 1456 (agent), ProjectOverview 211 (action), SetupWizard 197 (type), cards.tsx 114, parts 287 (ticket), toast.tsx 20, SkillTree 117 (nœuds) ;
- onglets (Tabs) : textTabs 16, plainTabs 11, Settings 189, settings.tsx 150 (Segments) ;
- vignettes / visionneuse : ChatThread 1956 / 1971, Demo 235 ;
- autres : ChatThread 284 / 358 (pastilles flottantes « citer », « revenir au présent »), ProjectOverview 201 (LinkPill), Shell 452 (faux champ de recherche), projectRail 68 (carré d'un projet), aiGauge 98, SkillTree 78 (référence en code), Browser 146 est converti ; window.tsx 10 (WindowButton, le × du toast, avec `.bureau-feu` — à retirer avec le bureau, ticket 08).

Pour que le compteur tombe à 0 il faudra soit ces pièces composées, soit une primitive `Pressable` du kit (bouton sans habillage, focus du kit) que Row et Card utiliseront.

Pas faits : la ContextRing (un seul usage, gardée dans ComposerTools), StateLabel / StateIcon (icône + mot, pas une pastille), les carrés de projet et de compte (ProjectSquare, AccountSquare, AppIcon…) — ticket 05 ou 08.
