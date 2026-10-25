# 028 — Jarvis OS : la file, la carte, les faits

Date : 2026-10-25. État : **renversée le jour même** par [029](029-windows-10-sombre.md) — Theo, après la
tranche 1 construite : « la directive que je t'ai donnée n'était pas la bonne ». Le code de la tranche 1 a été
retiré ; la recherche (entretiens, veille) reste valable et nourrit la suite.
Remplace la forme du bureau XP (langage.md, « Le bureau », 2026-10-23) ; garde ses règles de sens (états,
couleur d'état, mono, rédaction) et son fenêtrage, réduit.

## Ce qu'on a décidé

Jarvis reste un OS à l'écran, mais **un OS pour devs** : des tuiles, une barre d'état qui dit des faits, un
lanceur, le clavier, les références git comme objets. Le costume grand public (XP 2001, Messenger, fond
d'écran, corbeille, lecteur, menu Démarrer, wizz, carillon, pense-bêtes, cascade, Aero peek, vue d'ensemble,
quatre bureaux génériques) part. La peau moderne « Jarvis » devient la seule, **angulaire** : rayon 0, filets
de 1 px, un liseré de couleur sur la tuile qui a le focus, Geist et Geist Mono, un seul accent, l'ambre réservé à
« t'attend ». Jamais de pixel perfect (Theo).

Trois objets portent toute la clarté :

1. **La file** (l'espace 0, « Boîte ») est l'accueil : une ligne par chose, tous projets, dans cet ordre —
   ce qui t'attend (avec son **verbe** : tester, répondre, prod), ce qui tourne (l'agent, le ticket, depuis
   quand), ce qui est bloqué, ce qui est au repos. Entrée ouvre la carte. Elle remplace le bureau, ses icônes,
   la boîte « Missions en cours » et la vue d'ensemble.
2. **La carte qui attend se suffit** : le verbe, la phrase du cerveau (`wait_text`), la branche et le
   worktree (déjà sur le ticket), **la commande à lancer, déclarée par le cerveau** (`wait_command`, un
   champ de plus sur `mission_ticket` — jamais devinée dans la fondation), « Copier », « Terminal ici » (le
   terminal de la personne, pas un terminal embarqué), « Éditeur », et le **verdict** : « C'est bon » /
   « Pas bon » avec une ligne et une capture. Les critères « Fini quand » du ticket sont ses cases, un
   verdict par critère. Le verdict est enregistré comme un fait (ticket, verdict, qui, quand, hash de tête) et
   **part au cerveau comme un message**, par le chemin des réponses aux questions : rien n'écrit un statut à
   sa place (024, 027 : tout passe par le cerveau).
3. **Les faits à côté des affirmations** : sur chaque ticket une bande lue par Jarvis dans git et les
   livraisons, jamais dans une étiquette — `branche · head · dans main : oui/non (+n) · PR · prod`. Chaque
   passage d'agent et chaque geste du cerveau se termine par **ce qu'il a trouvé**, pas par « Terminé », et
   s'ouvre sur la commande, son code de sortie, sa sortie. Le diff est titré `base…head`.

Et quatre règles de structure :

- **Un espace par projet** dans la barre d'état (`0 Boîte 2 · 1 basta · 2 carnet · 3 larder 1`), ⌘0…⌘9 ;
  les quatre bureaux génériques disparaissent, le sélecteur de projet aussi.
- **Des tuiles, pas de fenêtres posées à la main** : les modes « moitié gauche », « moitié droite » et
  « agrandie » d'aujourd'hui deviennent les seuls modes des fenêtres de travail (liste du projet, mission,
  réglages) ; une mission s'ouvre en tuile large avec ses deux volets, conversation | ce qui t'attend, jamais
  coupée ; ⌘↵ zoome la tuile, la gouttière se glisse ; ni placement libre, ni chevauchement, ni cascade. Le
  flottant (react-rnd) reste pour les transitoires : le simulateur, le navigateur, une question. Ce n'est pas un
  second gestionnaire de fenêtres dans la fenêtre (relecture dev : « ⌘[ ⌘] sont l'indentation dans Cursor,
  ⌘W fermerait une tuile ; je me tromperais dix fois par jour ») : c'est le fenêtrage existant, réduit.
- **Un état, dit une fois, là où il est possédé** : la carte dit « t'attend » ; ailleurs des comptes.
  « Disponible » / « Au repos » disparaissent : le fait est « rien ne tourne », la barre d'état le dit. Le
  kanban à quatre colonnes devient une colonne de cartes dans l'ordre de la mission.
- **La barre d'état dit des faits** : à gauche les espaces et leurs comptes ; au centre ce qui tourne
  (`builder · LAR-7 tâche 2 · 2 min`) ; à droite ⌘K, le quota de la semaine (en pour cent, plus de dollars
  ni de batterie), l'heure. Les notifications sont celles du Mac : une par *nouvelle* attente, le ticket et le
  verbe, un clic ouvre la carte exacte, jamais de vol de focus, pas de son par défaut.

Maquette regardée avant d'être montrée : `Jarvis OS` (https://claude.ai/artifact/SCDe4pC2zcrkr8ydBUq2wh),
deux espaces (la Boîte, larder avec la carte de LAR-5).

## Pourquoi

Theo, le 25 octobre : « je veux que l'outil soit le plus clair et le plus fonctionnel possible… une interface
d'OS novateur très adaptée et spécialisée pour les dev… sans fioriture mais sympas… des composants angulaires
plutôt que des trucs très modernes en arrondi (on reprend le délire de carré du logo)… on ne va jamais dans le
pixel perfect… pense aussi aux interactions OS ».

La recherche ([`ux-os-pour-devs.md`](../recherche/ux-os-pour-devs.md)) : quatre entretiens indépendants sur les
vrais écrans ont rendu la même liste sans se concerter — la file, la carte, les faits, le costume qui part.
Mesuré sur les captures du 25 octobre : la carte qui attend est hors champ à la taille par défaut ; 5 à 6 clics
et 2 à 3 fenêtres pour l'atteindre, puis un terminal hors de Jarvis sans chemin ; « t'attend » écrit 8 à 11 fois
sur un écran ; « Terminé » sans résultat ; un diff sans hash. Le cerveau a lui-même avoué deux erreurs
d'affichage dans la conversation : l'écran doit pouvoir être vérifié, pas cru.

Le carré du logo (une grille 3 × 3) devient le motif : des tuiles, une grille de cases pour l'état d'une usine
(Warp), des angles droits et un liseré de focus (Omarchy, Hyprland).

## Ce que ça change dans le code, par tranche (ordre : valeur ÷ coût, relecture « gardien »)

1. **Les faits et la carte, sur le ticket qui attend** — la bande de faits lue dans le processus principal
   (`repo.state` donne branche, ahead/behind ; `merge-base --is-ancestor` dit « dans main » ; `pr.ts` la PR ;
   les lignes `release_record` la prod) ; la carte montre `wait_text`, branche, worktree, « Copier »,
   « Terminal ici » (`opener.ts` ouvre le terminal de la personne à un chemin). Aucun outil MCP ne change.
   Regardée sur les vrais tickets d'appwin avant la suite.
2. **`wait_command` et le verdict** — un champ sur `mission_ticket` (le skill mission dit quand le déclarer) ;
   le verdict comme fait en base et message au cerveau par le chemin de `ask`.
3. **La Boîte** — une requête tous projets ; trois groupes ; devient l'accueil.
4. **Les suppressions** — fond, icônes, corbeille, lecteur, menu Démarrer, wizz, sons, pense-bêtes, cascade,
   Aero peek, F3, bureaux génériques, statuts « Disponible / Au repos », les quatre colonnes.
5. **La barre d'état** et les notifications natives sans vol de focus.
6. **Un espace par projet**, le fenêtrage réduit aux tuiles.
7. **La peau angulaire** : des jetons seulement (rayons, filets, polices, ombres) ; aucune structure.

Chaque tranche : un commit, une capture regardée, montrée à Theo avant la suivante.
