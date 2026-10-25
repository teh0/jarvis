# 029 — Jarvis OS : Windows 10, sombre

Date : 2026-10-25. État : adoptée ; les tranches 1 à 4 sont construites sur `feat/os-base`, regardées sur l'instance
d'essai. Remplace [028](028-jarvis-os.md) (renversée le jour même) et la forme XP du 2026-10-23 (langage.md).

## Ce qu'on a décidé

Jarvis imite un OS, et cet OS est **Windows 10 en sombre** : la barre des tâches en bas, plate et noire (Démarrer,
recherche, vue des tâches, bureaux, fenêtres ouvertes, zone de notification) ; le bureau avec ses icônes ; des
fenêtres plates à angles droits et liseré fin, l'accent sur celle qui a le focus ; l'ancrage aux moitiés et aux
quarts, les bureaux virtuels ; un menu Démarrer à liste et tuiles ; un centre de notifications à droite qui dit ce
qui t'attend. Tout cela par jetons sur la structure existante (règle « Thème = même structure ») : la plomberie (main,
MCP, skills) ne bouge pas. XP reste au choix dans les réglages, n'est plus la cible.

Le design system : shadcn pour le comportement (`components/ui`), la couche OS en pièces (`components/bureau`), la
peau en jetons (`jarvis.css`), la page Système qui montre chaque pièce, `langage.md` tenu à jour. Le fenêtrage est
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

1. La peau : les jetons de `jarvis.css` passent en Windows 10 sombre, rayon 0, Selawik et Cascadia ; peau par défaut.
2. La barre des tâches à 40 px et le menu Démarrer (liste et tuiles), sur shadcn.
3. Le centre de notifications (« ce qui t'attend ») à la place de la boîte « Missions en cours ».
4. Les fenêtres : les quarts, ⌘ + flèches comme Win + flèches (`keyMode`), barre de titre 32 px, boutons de légende
   46 px ; le modèle testé.
5. À venir : les pièces XP restantes (corbeille, pense-bêtes, wizz, bulles, installeur, boîte d'erreur), puis la page
   Système et la lecture de l'UX écran par écran (la recherche de 028 reste la liste des manques : la carte qui se
   suffit, les faits à côté des affirmations, la file).

Rien n'est installé dans Jarvis.app tant qu'une session tourne ; la fusion dans `main` se fait tranche par tranche
après le regard de Theo.
