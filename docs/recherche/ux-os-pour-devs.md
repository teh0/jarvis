# Recherche : un OS pour devs — ce que Jarvis doit garder, jeter, ajouter

Date : 2026-10-25. Commande de Theo : « un travail très profond sur l'UX et l'UI de notre outil… un process de
test complet… une interface d'OS novateur, très adaptée et spécialisée pour les dev, avec une UI et une UX sans
fioriture mais sympas. Des composants angulaires plutôt que des arrondis (on reprend le délire de carré du logo).
Jamais de pixel perfect. Penser aussi aux interactions d'OS. » La couche XP 2001 n'est plus la cible ; la peau
moderne (« Jarvis », `jarvis.css`) devient la base.

Méthode, dans l'ordre : (1) captures des vrais écrans de l'instance d'essai (peau Jarvis, 1728 × 1084) ;
(2) veille en images sur les outils de référence ; (3) quatre entretiens menés par des agents en posture de dev
sur ces captures, avec six scénarios imposés ; (4) des choix, soumis à deux relectures (un dev, un gardien des
principes de Jarvis). Ce document garde (1) à (3) et la synthèse ; les choix et le plan sont dans
[`langage.md`](../design/langage.md) (« Jarvis OS ») et dans la décision 028.

## 1. Les écrans tels qu'ils sont (25 octobre)

Captures : le bureau au lancement, la fenêtre d'un projet, la fenêtre d'une mission à sa taille par défaut puis
agrandie, la page d'un ticket qui attend un test, le journal des agents, les fichiers modifiés, la note.
Ce que les captures montrent sans qu'on ait besoin d'un avis :

- Au lancement, ~85 % de l'écran est le fond d'écran ; les trois missions tiennent dans une boîte de 290 px en
  haut à droite ; « t'attend » est écrit sans dire quoi (test ? question ? oui pour la prod ?).
- La fenêtre de mission à sa taille par défaut (954 × 1014) coupe l'explorateur pile sur la colonne
  « T'attend » : la seule carte qui compte est hors champ tant qu'on n'agrandit pas.
- La carte qui attend dit *quoi* tester, jamais *comment* : ni branche, ni chemin du worktree, ni commande, ni
  bouton pour répondre ; le seul bouton est « Voir la démo ». Dire « c'est bon » se fait en prose dans le chat.
- Sur un même écran, « t'attend » est dit entre huit et onze fois (boîte, badge, en-tête, groupe, ligne, bandeau,
  colonne, carte, barre des tâches).
- Un kanban à quatre colonnes dont trois « Aucun ticket ici », pour une mission à un ticket.
- Le journal dit « Terminé » d'une vérification sans donner ce qu'elle a trouvé ; le diff est titré « avant ·
  commité » sans hash ni base ; nulle part « est-ce dans main ? en prod ? ».

## 2. Veille en images

Regardé dans le navigateur le 25 octobre, captures à l'écran (pas de mémoire) :

| Référence | Ce qu'on a vu | Ce qu'on en retient pour Jarvis |
|---|---|---|
| **Omarchy** (DHH, Arch + Hyprland + Quickshell) — omarchy.org, page des thèmes | des bureaux en **tuiles** sans chevauchement, un fin liseré de couleur sur la tuile active, une barre d'état en haut (numéros d'espaces de travail, heure, réseau), tout en mono, angles droits ; un lanceur en liste verticale de dix verbes (Apps, Learn, Trigger, Style, Setup, Install…) ; « the malleable OS for the age of agents » | l'OS pour devs de 2026 est **en tuiles et au clavier** ; l'angle droit et le liseré de focus sont son langage ; un lanceur suffit, pas de menu Démarrer |
| **Linear**, « A calmer interface for a product in motion » (12 mars 2026) | avant/après de la barre latérale : icônes plus petites et moins nombreuses, texte des entrées inactives en gris, plus d'air ; barre d'onglets compacte ; « borders and separators had quietly proliferated » | ne pas réclamer l'attention qu'on n'a pas méritée ; moins d'icônes, moins de filets ; la navigation s'efface devant le contenu |
| **Conductor** (conductor.build) | à gauche la liste des espaces de travail (un par tâche) avec l'âge et une barre d'état colorée ; au centre la conversation de l'agent, ses « 17 tool calls, 3 messages » repliés, puis des **faits en liste** : « Commit: e8d628d5 », « PR #8376 », « Vercel build is running », des puces de fichiers avec `+30 −11` ; à droite les fichiers changés et un volet **Run / Terminal** avec « Start Dev ⌘R — Test your changes here » | la preuve à côté du récit ; le test à portée de main *dans* l'outil, dans le worktree de la tâche |
| **Zed**, « Terminal Threads » (28 mai 2026) | une barre latérale des fils groupés par projet avec leur âge ; un terminal devient un fil comme un autre ; « the same notifications when a process needs your attention » | un fil = une chose qui tourne, nommé par ce qu'il fait ; la notification quand ça attend |
| **Warp** (warp.dev, 2026) | une grille de petits carrés gris dont quelques-uns s'allument en bleu : « 224 tasks · 15 active · 1 422 PRs shipped », légende queued / working / waiting / shipped ; tout en mono, angles droits, raccourcis entre crochets `[C] Configuration` | **la grille de carrés comme état d'une usine** : exactement le logo de Jarvis ; les raccourcis écrits à côté du mot |
| **Raycast** | un lanceur, « your shortcut to everything » | ⌘K comme porte d'entrée unique |

Lecture précédente, toujours valable : [`ux-outils-dev.md`](ux-outils-dev.md) (Primer, Geist, VS Code, Linear 2024 :
vocabulaire fermé des états, jamais la couleur seule, mono pour la machine, étapes repliables avec durée).

## 3. Les entretiens (quatre agents, six scénarios)

Profils : un dev indé seul sur trois projets clients, souvent au téléphone ; un dev back-end terminal-first
(tmux, neovim, gestionnaire de fenêtres en tuiles) ; un lead de studio sur six projets et quinze missions par
semaine ; une évaluation heuristique (Nielsen + Linear + « la preuve avant le récit »). Scénarios : lundi 9 h ;
tester LAR-5 ; vérifier ce que le cerveau affirme ; une mission qui se met à attendre pendant qu'on code
ailleurs ; six projets et quinze missions ; le clavier et les interactions d'OS.

Les quatre rapports complets sont dans le scratchpad de la session du 25 octobre ; voici ce qui est revenu dans
**les quatre** :

1. **L'accueil doit être une file** : une ligne par chose qui m'attend, tous projets, avec le verbe (tester /
   répondre / oui prod), le ticket, le projet, l'âge, le quota brûlé, classée. Le bureau, le fond, la boîte
   « Missions en cours » et les icônes n'y répondent pas.
2. **La carte qui attend doit se suffire** : branche, chemin du worktree, commande copiable, « Terminal ici »,
   « Éditeur », « Simulateur », et **deux boutons C'est bon / Pas bon** enregistrés comme un fait (qui, quand,
   quel commit), les mêmes sur Telegram. Compte mesuré : 5 à 6 clics et 2 à 3 fenêtres pour arriver à la carte,
   puis un terminal hors de Jarvis sans chemin à coller.
3. **Les faits à côté des affirmations** : hash, branche, ahead/behind main, « dans main ? », PR, prod ;
   une ligne de journal qui s'ouvre sur la commande, son code de sortie et sa sortie ; « Terminé » remplacé par
   ce qui a été trouvé. « Le cerveau avoue que l'écran a menti deux fois ; la conversation est la vérité, les
   écrans un cache, et rien ne dit lequel a raison. »
4. **Le costume part** : fond d'écran, corbeille, lecteur Spotify, menu Démarrer, Aero peek, cascade,
   pense-bêtes, wizz, carillon, les quatre bureaux génériques, la vue d'ensemble F3. « Chacun coûte un modèle
   mental pour rien. » Le terminal-first : « un gestionnaire de fenêtres dans une fenêtre est une poupée russe ;
   à quinze missions ça devient du Tetris. »
5. **Ce qu'un OS pour devs ajoute** et qu'aucune métaphore grand public n'a : des tuiles (liste | mission |
   détail, sans chevauchement), une barre d'état qui dit des faits (ce qui attend, ce qui tourne, le quota, le
   dernier commit), un lanceur, les références (branche, commit, chemin) comme objets de première classe (un
   lien, une cible de copie, « ouvrir à cette ligne dans l'éditeur »), un terminal ouvert dans le worktree de
   la carte, le quota par mission, une interface scriptable (`jarvis waiting`, `jarvis ok LAR-5`).
6. **Notifications natives macOS** : Jarvis est derrière l'éditeur ; une bulle dans l'app est invisible. Une par
   *nouvelle* attente, avec le ticket et le verbe, un clic ouvre la carte exacte, jamais de vol de focus, pas de
   son par défaut.
7. **« Disponible » ne dit rien** : c'est le statut Messenger du cerveau ; on ne sait pas si un builder tourne
   depuis deux minutes ou si rien ne bouge.
8. **À garder, dans les quatre** : la carte ambre comme point focal unique avec la demande écrite dessus ; la
   barre d'étapes avec la durée par étape ; le journal des agents (rôle, ticket, durée, issue, le builder
   imbriqué) ; la chronologie datée des décisions et des appris ; l'honnêteté du cerveau — « donnez-lui l'écran
   pour montrer ses preuves ».

L'évaluation heuristique ajoute : sur la fenêtre de mission agrandie, l'œil rencontre la carte en cinquième
position et l'action (« Voir la démo », le mauvais verbe) en sixième ; « Tout arrêter » est le contrôle le plus
lourd de l'écran alors que rien ne tourne ; « Fini quand » existe en deux versions (4 cases sur le ticket, 2 dans
la note) ; le point « Ouvert » du ticket reste affiché à l'étape test alors que le plan l'a tranché. Modèle de
fenêtre recommandé : **une fenêtre principale à volets**, le flottant réservé aux transitoires (question,
simulateur, navigateur) — « la tâche est une file à vider, pas un arrangement spatial ».

## 4. Ce que la recherche tranche

- Le besoin premier de Jarvis (« un ticket entre, un résultat prouvé sort, sans Theo ») se lit à l'écran comme
  **une file à vider** et **une carte qui se suffit**. Tout le reste est secondaire.
- L'OS pour devs n'est pas un bureau grand public miniaturisé : c'est **des tuiles, une barre d'état de faits,
  un lanceur, le clavier**, et les références git comme objets. Les trois profils et l'évaluation l'ont dit
  sans se concerter ; Omarchy, Conductor et Zed le montrent.
- Le carré du logo trouve son sens : une grille de tuiles (l'écran), une grille de cases (l'état d'une usine,
  comme chez Warp), des angles droits et un liseré de focus (Hyprland).
- Ce qui manque n'est pas d'abord du dessin : c'est **de la structure déclarée par la session** (comment tester,
  le verdict comme fait) et **des faits lus par Jarvis** (git, PR, prod). L'écran les dessine ensuite.
