# 029 — Jarvis OS : Windows 10, sombre

Date : 2026-10-25. État : adoptée ; les tranches 1 à 4 sont construites sur `feat/os-base`, regardées sur l'instance
d'essai. Remplace [028](028-jarvis-os.md) (renversée le jour même) et la forme XP du 2026-10-23 (langage.md).

## Ce qu'on a décidé

Jarvis imite un OS, et cet OS est **Windows 10 en sombre** : la barre des tâches en bas, plate et noire (Démarrer,
recherche, vue des tâches, bureaux, fenêtres ouvertes, zone de notification) ; le bureau avec ses icônes ; des
fenêtres plates à angles droits et liseré fin, l'accent sur celle qui a le focus ; l'ancrage aux moitiés et aux
quarts, les bureaux virtuels ; un menu Démarrer à liste et tuiles ; un centre de notifications à droite qui dit ce
qui t'attend. Tout cela par jetons sur la structure existante (règle « Thème = même structure ») : la plomberie (main,
MCP, skills) ne bouge pas. XP a été retiré le soir même (une seule peau : ses polices, ses icônes et son fond sont partis).

Le design system : shadcn pour le comportement (`components/ui`), la couche OS en pièces (`components/bureau`), la
jetons de l'OS (`bureau.css`, branchés sur ceux d'`index.css`), la page Système qui montre chaque pièce, `langage.md` tenu à jour. Le fenêtrage est
traité comme une fondation : règles écrites, modes nommés, clavier, mémoire, testés (`windows.test.ts`).

## Pourquoi

Theo, le 25 octobre, après avoir vu et refusé une maquette d'artifact (« très loin de convenir… c'est l'UX qui
prime ») puis retiré la tranche 1 de 028 (« la directive n'était pas la bonne ») : « fais-moi un benchmark sur les UI
d'OS et on voit ensemble sur quoi on part. Déjà, j'aime bien la tab bar qui longe le bas de la page + le bureau. »
Benchmark de treize OS en vraies captures (Windows 2000, XP, 7, 10, 11 ; macOS Tahoe, ChromeOS, GNOME ; KDE Plasma 6,
COSMIC, Omarchy ; SerenityOS, Haiku ; artifact « Benchmark des OS »). Trois bases proposées : A, XP qui mûrit vers
Windows 2000 ; B, Windows 10 sombre ; C, Plasma ou COSMIC. Theo : « on peut partir sur la B ». Puis : « Attention à
bien penser la structure des fenêtres. Il faut être rigoureux sur ça car la gestion des fenêtres dans un OS, c'est la
base. Je te laisse bosser sur la structure de base de l'OS (vue bureau, tab bar, etc.) et entretenir au fur et à
mesure un design system propre avec une base de shadcn + une UI custom. »

Pourquoi B : angulaire, moderne, crédible, et la peau sombre « Jarvis » en était déjà proche ; Windows 10 a une
structure que tout le monde connaît (barre, Démarrer, centre de notifications, ancrage, bureaux), ce qui évite
d'inventer et donne des règles de fenêtrage éprouvées.

## Ce que ça a changé (tranches)

1. La peau : les jetons de `jarvis.css`, rayon 0, peau par défaut. D'abord en Windows 10 sombre (gris `#202020`, Selawik,
   accent `#0078d4` jusque sur le cadre de la fenêtre active) ; Theo le jour même : « j'aimerais beaucoup la finesse
   des composants Jarvis d'avant le passage vers le Jarvis OS rétro… quelques éléments de transparence… là ça fait
   très Windows ou Microsoft Teams, il n'y a aucune finesse ». Donc la **structure** de Windows 10 et la **finesse**
   de Jarvis : gris-noir à peine teinté, verre fumé sous ce qui flotte, filets de lumière, ombres douces, Geist et
   Geist Mono, le cadre actif un filet plus clair, le bleu réservé à ce qui est actif, l'ambre à ce qui attend.
2. La barre des tâches à 40 px et le menu Démarrer (liste et tuiles), sur shadcn.
3. Le centre de notifications (« ce qui t'attend ») à la place de la boîte « Missions en cours ».
4. Les fenêtres : les quarts, ⌘ + flèches comme Win + flèches (`keyMode`), barre de titre 32 px, boutons de légende
   46 px ; le modèle testé.
5. À venir : les pièces XP restantes (corbeille, pense-bêtes, wizz, bulles, installeur, boîte d'erreur), puis la page
   Système et la lecture de l'UX écran par écran (la recherche de 028 reste la liste des manques : la carte qui se
   suffit, les faits à côté des affirmations, la file).

Rien n'est installé dans Jarvis.app tant qu'une session tourne ; la fusion dans `main` se fait tranche par tranche
après le regard de Theo.

## Suite du jour (soir) : un seul système de composants

Theo, devant la peau « finesse » posée sur la structure Messenger : « c'est un mélange foireux entre les deux… le
visuel de la conversation doit être complètement adapté aux codes des harness IA… même dans le choix des polices, la
taille des éléments, la finesse et surtout l'unicité des composants… Limite je préfère que tu te rebases sur un style
moderne de composant comme Vercel AI, comme on avait fait au début pour Jarvis ». Fait : les primitives shadcn d'avant
le bureau reviennent (354582a2^), Carbon devient le seul jeu d'icônes, les jetons de l'OS pointent sur ceux de
l'app, chaque écran passe sur les utilitaires de l'app (plus une couleur ni une taille à la main), la conversation
prend les codes des harness (voir langage.md, « La conversation »), et l'habit XP est retiré avec ses polices, ses
icônes et son fond (commits ee9c09a6, 649a11d1 et le suivant). La structure de Windows 10 reste.
