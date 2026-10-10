# Recherche : ce qui rend une interface d'outil de dev « pro » plutôt que « IA »

Date : 2026-10-10. Sources primaires (docs officielles, design systems, blogs des équipes). Les numéros entre crochets renvoient à la section « Sources ». Ce qui n'a pas pu être vérifié à la source est marqué **non vérifié**.

## Résumé

- Les outils de référence (Linear, GitHub, Vercel, VS Code) font la même chose : un fond **neutre**, et la couleur **réservée à l'état** (succès, attente, échec, terminé), toujours doublée d'une icône et d'un mot [2][8][12][15].
- Un état se nomme avec un **petit vocabulaire fermé** : GitHub Checks en a 6 + 7 issues, Linear 5 catégories dans un ordre fixe, Vercel 6 états de déploiement, l'API d'agents de Linear 6 états de session [11][5][15][6].
- Les logs se présentent en **étapes repliables, avec la durée de chaque étape, et l'étape en échec ouverte d'office** (GitHub Actions) ; chaque ligne a un lien [9][10].
- Linear, qui a écrit des règles publiques pour les agents, demande qu'un agent dise toujours s'il **réfléchit, attend une réponse, exécute ou a fini**, qu'il accuse réception en moins de 10 s et qu'il s'arrête quand on le lui demande [6][7].
- Les outils d'agents sérieux (Copilot, Codex, Cursor, Devin, Zed) montrent des **preuves** (logs, tests, diffs, commits liés à la session) plutôt qu'un récit [17][18][20][21][22].
- À proscrire, d'après ces mêmes sources : les emojis dans les commandes et les libellés [14][13], la couleur seule comme signal [12], la prose quand un chiffre suffit [12], la notification qui interrompt sans raison [16].
- Pour l'atelier : statuts en vocabulaire fermé avec icône et mot, identifiants courts en police mono, durées et temps relatifs, journal en étapes repliables qui ouvre d'office l'étape en échec ou en attente, ⌘K, une jauge de contexte en chiffres.

---

## 1. Principes et design systems des outils de dev

### Linear
- **Méthode** : Linear défend l'idée qu'« une interface de chat est une forme très faible et générique ». Il propose plutôt de construire « une application fonctionnelle avec une interface plus traditionnelle, et de la compléter par des fonctions d'IA ». C'est la métaphore de l'établi (« workbench ») [3].
- **Refonte 2024** : polices Inter Display pour les titres et Inter pour le texte, couleurs calculées en LCH (« une rouge et une jaune de même luminance paraissent aussi claires »), thème généré à partir de trois variables : base, accent et contraste. L'équipe a aussi limité la part de bleu (« chrome ») dans les gris [1].
- **Refonte 2025-2026 (« A calmer interface »)** : deux principes. D'abord « Don't compete for attention you haven't earned » (ne réclame pas une attention que tu n'as pas méritée) : la barre latérale passe « quelques crans plus sombre » pour laisser la place au contenu. Ensuite « Structure should be felt not seen » (la structure se sent, elle ne se voit pas) : moins de bordures et de séparateurs, et des contrastes adoucis. Concrètement : **moins d'icônes et des icônes plus petites**, suppression des fonds colorés derrière les icônes d'équipe, des gris plus chauds et moins saturés. La densité d'information est conservée [2].
- **Statuts** : 5 catégories dans un ordre fixe, Backlog → Unstarted → Started → Completed → Canceled ; les équipes renomment les statuts à l'intérieur d'une catégorie mais ne changent pas l'ordre des catégories [5] (page lue via le résultat de recherche ; l'URL directe a renvoyé 404). Les icônes d'état (cercle vide, cercle partiel, coche…) sont connues, mais je ne les ai pas trouvées documentées dans une page officielle : **non vérifié**.
- **Identifiants et clavier** : chaque ticket a un ID court et séquentiel par équipe (du type ENG-123) ; `C` crée un ticket, `⌘/Ctrl K` ouvre la barre de commandes [4].

### GitHub Primer
- **Couleurs fonctionnelles** : des rôles plutôt que des teintes. `accent` sert aux liens, à la sélection, au focus et à l'information neutre. `success` sert aux états réussis. `attention` sert aux avertissements **et aux « processus actifs comme les PR en file d'attente et les tests en cours »**. `danger` sert aux erreurs. `open`, `closed` et `done` servent aux objets ouverts, fermés et terminés. Chaque rôle a une variante `muted` et une variante `emphasis`, et chaque token s'adapte seul au clair et au sombre [8][12].
- **Neutres** : une échelle de gris inversée entre clair et sombre. Les pas 0 à 5 servent aux fonds, 7 et 8 aux bordures, 9 et 10 au texte et aux icônes [12].
- **Octicons** : trois tailles, 12, 16 et 24 px, à ne pas redimensionner. Certaines icônes ont une couleur imposée : info en accent, check en success, x en danger, alert en attention. « Utiliser les icônes pour compléter le texte plutôt que le remplacer. » Contraste minimum de 3:1. Les emojis sont réservés aux personnalisations choisies par l'utilisateur [13].
- **StateLabel** : un composant qui associe toujours icône, couleur et mot (Draft, Open, Merged, Closed…), en deux tailles [24].
- **Temps relatif** (`RelativeTime`) : en mode `auto`, la date absolue s'affiche au-delà de 30 jours ; il existe un format `micro` pour les espaces serrés et un format `elapsed` pour les durées ; on l'accompagne d'une info-bulle qui donne la date complète [25].
- **Chargement** : sous 1 s, ne rien afficher, car un indicateur qui clignote donne une impression de lenteur. De 1 à 3 s, un spinner. Au-delà de 3 s, une progression déterminée si possible. Au-delà de 10 s, une tâche de fond. Le contenu s'affiche au fur et à mesure qu'il arrive [26].
- **Divulgation progressive** : un chevron pour les sections repliables, accompagné d'un texte ; « à utiliser avec parcimonie » [27].
- **Rédaction** : phrases à la casse normale (sentence case), boutons qui commencent par un verbe, **pas de points d'exclamation** (« la plupart des actions ne sont pas si excitantes »), **pas d'emojis**, ni « facile » ni « juste » [28].
- **Typographie** : tailles en `rem`, hauteurs de ligne alignées sur une grille de 4 px, lignes de 80 caractères au plus. La couleur n'est pas le moyen principal de mettre en valeur [29]. La pile de polices exacte n'apparaissait pas dans la page lue : **non vérifié**.

### Vercel Geist
- **Couleurs** : 10 échelles. Les pas sont attribués par usage : 100 à 300 pour les fonds (normal, survol, actif), 400 à 600 pour les bordures, 700 et 800 pour les fonds très contrastés, 900 pour le texte secondaire et 1000 pour le texte principal. Le gris alpha est réservé aux superpositions [30].
- **Typographie** : quatre familles de styles. `heading` (72 à 14 px) introduit une page ou une section. `label` (20 à 12 px) sert aux textes d'une ligne alignés avec une icône. `copy` (24 à 13 px) sert au texte sur plusieurs lignes. `button` va de 16 à 12 px. Il existe des variantes mono (`label-13-mono`, `copy-13-mono`) et des chiffres tabulaires pour les nombres [31].
- **StatusDot** : les états QUEUED, BUILDING, READY, ERROR, CANCELED et DELETED. Le point **s'anime seulement pendant QUEUED et BUILDING**, puis reste fixe une fois l'état final atteint. On l'accompagne d'un libellé et d'un temps relatif ; il ne repose jamais sur la couleur seule [15].
- **Web Interface Guidelines** : chiffres tabulaires (`tabular-nums`), « ne pas compter sur la couleur seule », numéraux (« 8 deployments »), points de suspension dans les libellés (« Saving… », « Rename… »), un spinner qui n'apparaît qu'après 150 à 300 ms et reste visible 300 à 500 ms au minimum, l'état de l'écran dans l'URL, `color-scheme: dark`, tout faisable au clavier [32].

### VS Code
- **Palette de commandes** : des noms clairs, regroupés par catégorie, avec des raccourcis quand c'est pertinent ; **« ne pas utiliser d'emojis dans les noms de commande »** [14].
- **Barre d'état** : des libellés courts, une icône seulement pour une métaphore claire, **pas de couleur personnalisée**. Le fond rouge ou jaune est un « dernier recours ». Une tâche de fond discrète s'affiche comme une icône qui tourne dans la barre d'état ; on ne passe à la notification que si l'attention de l'utilisateur est nécessaire [16].
- **Notifications** : seulement « si absolument nécessaire », une à la fois. Une notification de progression montre un lien vers les logs, les étapes en cours (« initializing, building ») et un bouton d'annulation ; on ne la laisse jamais tourner indéfiniment [33].

### Raycast
- Les deux premières actions d'une liste reçoivent automatiquement `↵` (action principale) et `⌘↵` (action secondaire) [34]. La casse de titre est imposée pour les actions, les sous-menus portent des « … », et les icônes sont mises soit sur toutes les actions, soit sur aucune. Un indicateur de chargement remplace l'état vide qui clignote au démarrage [35]. L'ouverture du panneau d'actions avec `⌘K` n'est pas écrite dans les pages lues : **non vérifié**.

### Zed
- Le panneau agent montre l'outil en cours d'utilisation, le **nombre de fichiers et de lignes modifiés**, un onglet de relecture multi-fichiers où l'on accepte ou rejette chaque changement, un bouton « Restore Checkpoint » après chaque modification, le **nombre de tokens du fil courant** et une notification système quand l'agent a fini [22]. Les permissions des outils se règlent par profil (Write, Ask, Minimal) [23].

### Warp
- Le « Block » réunit une commande et sa sortie en une seule unité, qu'on peut copier, partager ou marquer. Une commande en échec est **surlignée en rouge** [36].

---

## 2. Montrer un état, une progression, des logs

| Outil | Pattern précis | Source |
|---|---|---|
| GitHub Actions | Les étapes d'un job sont repliables, avec la **durée de chaque étape**. **Les étapes en échec sont ouvertes automatiquement.** On peut chercher dans les logs. Chaque numéro de ligne donne un lien partageable. Des étapes système « Set up job » et « Complete job » encadrent le tout. | [9] |
| GitHub Checks | `status` vaut queued, in_progress, completed, waiting, requested ou pending. `conclusion` vaut success, failure, neutral, cancelled, skipped, timed_out, action_required ou stale. Dans une PR, une liste de checks avec leur état, un onglet Checks (logs, résultats, annotations) et des annotations rattachées aux lignes du diff. | [11][37] |
| Vercel | Logs de build avec les **avertissements en jaune et les erreurs en rouge**. Un clic sur l'horodatage donne un lien vers la ligne (`#L6`, ou `#L6-L9` avec Maj). | [10] |
| Vercel (Geist) | Le point d'état s'anime seulement pendant le travail, s'accompagne d'un temps relatif et ne repose jamais sur la couleur seule. | [15] |
| Linear | 5 catégories de statut dans un ordre fixe, dont un statut réservé « Duplicate ». | [5] |
| Sentry | 6 états d'un problème, **un seul à la fois** : New, Ongoing, Escalating, Regressed, Archived, Resolved. Chacun a une définition testable (« New » = créé il y a moins de 7 jours), et on les filtre par `is:new`. | [38] |
| Primer | Pas d'indicateur sous 1 s ; une progression déterminée au-delà de 3 s. | [26] |

Ce qu'ils ont en commun :
1. Un vocabulaire d'états **fermé et défini**, où chaque état a une condition vérifiable.
2. Une animation **seulement quand quelque chose travaille**.
3. Une **durée** sur chaque étape.
4. **Ce qui va mal est ouvert d'office**, le reste est replié.
5. **Chaque ligne a une adresse** qu'on peut partager.

---

## 3. Les outils d'agents IA de code

| Outil | Comment l'agent est montré | Source |
|---|---|---|
| **Linear (API d'agents)** | Cinq types d'activité : `thought`, `action` (un appel d'outil et son résultat), `elicitation` (une question à l'humain), `response`, `error`. Six états de session : `pending`, `active`, `awaitingInput`, `error`, `complete`, `stale`, que Linear calcule lui-même à partir des activités. Un **plan sous forme de liste de cases** dont chaque étape vaut `pending`, `inProgress`, `completed` ou `canceled`. Accusé de réception exigé **en moins de 10 s**. | [6][7][39] |
| **Linear (règles AIG)** | L'agent dit toujours qu'il est un agent, utilise les éléments d'interface existants, réagit immédiatement, est transparent sur son état (réfléchit, attend, exécute, a fini), s'arrête quand on le lui demande. « Un agent ne peut pas être tenu responsable » : la responsabilité reste humaine. | [6] |
| **GitHub Copilot coding agent** | Une réaction 👀 quand l'agent prend la tâche. Une PR brouillon dont la description contient une **liste de cases cochée au fil du travail**, et des commits poussés régulièrement. Des logs de session : raisonnement, outils, **tokens consommés, durée**. On peut réorienter l'agent (pris en compte après l'appel d'outil en cours) ou l'arrêter (« Stop session »). **Chaque message de commit contient un lien vers les logs de session.** Durée maximale de 59 min. | [17][18][19] |
| **OpenAI Codex** | Des « citations des logs du terminal et des fichiers » pour qu'on puisse vérifier ce qu'il a fait. Dans l'app, des fils par projet, un fil par sous-agent qu'on peut ouvrir, un **volet de relecture où l'on commente le diff**, des worktrees. | [20][40] (pages openai.com en 403 : citations tirées des extraits de recherche, **non vérifié** mot pour mot) |
| **Cursor** | Trois états d'agent cloud : ACTIVE, IDLE (prêt à recevoir une suite), ARCHIVED. Des PR accompagnées de **captures, vidéos et logs** qui montrent comment l'agent a vérifié son travail. On peut prendre la main sur le bureau de l'agent. Une barre latérale d'agents et de plans, et une vue de toutes les modifications sur plusieurs fichiers. | [21][41][42] |
| **Devin** | Un onglet Progress qui réunit dans une même vue les commandes shell, les modifications de code et l'activité du navigateur ; on clique sur une étape pour en voir le détail. | [43] |
| **Google Jules** | Un plan présenté **avant** d'écrire du code, à valider ou à amender par le chat ; le plan est validé automatiquement après un délai si l'humain est absent. | [44] |
| **Conductor** | Un espace de travail par tâche : branche, fichiers, terminal, diff, relecture et checks. | [45] |
| **Factory** | Chaque session apparaît dans la barre latérale avec son contexte, sa progression et son historique. | [46] |

### Ce qui fait « pro »
- **L'état est une donnée, pas une phrase** : des énumérations fermées comme les six états de session de Linear ou les trois de Cursor [7][41].
- **Des preuves** : logs et tests cités (Codex), commits qui renvoient à la session (Copilot), artefacts de vérification (Cursor) [17][20][21].
- **Le plan est une liste de cases avec un statut par ligne**, chez Linear et chez Copilot [7][18].
- **Les coûts sont affichés** en tokens et en durée (Copilot, Zed) [17][22].
- **L'humain garde la main** : arrêter, réorienter, revenir à un point de sauvegarde, prendre le contrôle [6][17][21][22].
- **Le diff est l'objet de la relecture** : on peut le commenter et l'éditer (Codex, Zed) [40][22].

### Ce qui fait « gadget »
- Le chat comme interface principale. Linear l'appelle « une forme très faible et générique » [3].
- Un agent qui se fait passer pour une personne (la règle de transparence de Linear dit l'inverse) [6].
- Des notifications et des animations permanentes, alors que VS Code et Geist n'animent que ce qui travaille vraiment [15][16].
- **Observation, non sourcée** : aucune des docs officielles lues n'utilise d'étincelles, de dégradés violets ou d'emojis comme indicateurs d'état. L'exception est la réaction 👀 de Copilot, qui passe par le système de réactions de GitHub et pas par l'interface du produit [18].

---

## 4. Règles concrètes pour l'atelier

### À faire
1. **Fond neutre, couleur réservée à l'état.** Des gris de pas 1 à 12 et une couleur d'accent unique pour le focus et la sélection. Linear l'a fait en réduisant le bleu dans ses gris, Primer distingue les tokens neutres des tokens fonctionnels [1][2][12].
2. **Cinq couleurs d'état avec un sens fixe.** Bleu ou accent pour « en cours / sélection ». Jaune pour « en attente d'action / attention », car Primer range explicitement les processus actifs et en file sous `attention`. Vert pour « réussi ». Rouge pour « échec ». Gris pour « annulé / ignoré ». Ajouter éventuellement le violet `done` de Primer pour « terminé et fusionné », **le seul usage du violet** [8].
3. **Jamais la couleur seule** : toujours icône + mot (StateLabel, StatusDot, Vercel) [24][15][32].
4. **Un vocabulaire d'états fermé et défini.** Chaque état a une condition testable, comme chez Sentry ou dans l'API d'agents de Linear [38][7].
5. **Une animation seulement si quelque chose tourne**, comme le StatusDot qui ne s'anime que pendant BUILDING [15].
6. **Densité** : texte de 13 px pour l'interface (le `label-13` / `copy-13` de Geist), 12 px pour les métadonnées, des titres de vue à 14 ou 16 px au plus et non 24 ou plus. Sections séparées par l'espacement et la nuance de fond plutôt que par des bordures (« structure felt not seen ») [31][2].
7. **Police mono pour tout ce qui vient de la machine** : ID, branches, chemins, SHA, commandes, durées et compteurs (variantes mono de Geist), et **chiffres tabulaires** partout où l'on compare des nombres [31][32].
8. **Des identifiants courts et stables**, du type `TCK-142` (comme ENG-123 chez Linear), visibles sur la carte, copiables, et présents dans les noms de branches et les commits [4].
9. **Des temps relatifs** (« il y a 4 min ») avec la date complète en info-bulle, et la date absolue au-delà d'un seuil. **Des durées** sur les étapes (« 2 min 13 s »), comme dans GitHub Actions [25][9].
10. **Des chiffres plutôt que de la prose** : « 3/7 étapes », « 12 fichiers +240 −31 », « 142 k / 200 k tokens ». Numéraux, voix active, pas de points d'exclamation [32][28][22].
11. **⌘K pour une palette de commandes** dont toutes les actions portent un nom clair, sans emoji, avec leur raccourci affiché. `↵` pour l'action principale, `⌘↵` pour la secondaire. `C` pour créer [14][34][4].
12. **Des logs repliables** : une ligne par étape avec icône d'état, nom et durée ; **l'étape en échec ou en attente s'ouvre d'office** ; recherche dans les logs ; lien vers une ligne [9][10].
13. **Des diffs qu'on relit** : liste des fichiers avec leur nombre de lignes ±, une vue unifiée, et des commentaires possibles sur une ligne [22][40].
14. **Icônes** : un seul jeu au trait (Lucide, déjà livré avec shadcn), en 16 px dans l'interface et 12 px dans les métadonnées. Une icône complète le texte, elle ne le remplace pas. Moins d'icônes, et plus petites (Linear 2025) [13][2].
15. **Thème clair ET sombre générés à partir des mêmes tokens**, avec `color-scheme` posé sur `<html>`. Pour du gris chaud plutôt que bleuté, voir Linear 2025 [12][32][2].
16. **Chargement** : rien sous 300 ms, un squelette ou un spinner ensuite, et une progression déterminée dès qu'on connaît le nombre d'étapes [26][32].

### À éviter
1. **Les emojis comme icônes d'état ou dans les libellés.** VS Code les interdit dans les noms de commande, Primer dans le texte d'interface ; Primer réserve les emojis aux choix de personnalisation de l'utilisateur [14][28][13].
2. **Les dégradés violets et les étincelles (✨) pour signaler l'IA.** Dans un système fonctionnel, la couleur porte un sens (chez Primer, le violet veut dire `done`). Une couleur décorative brouille la lecture des états [8]. (Jugement déduit des sources, pas une règle écrite telle quelle.)
3. **L'anthropomorphisme** (« Je réfléchis… 🤔 », un avatar qui sourit). Linear demande au contraire que l'agent soit identifié comme agent, avec un état explicite (`thinking`, `awaitingInput`…), et rappelle qu'il n'est pas responsable [6].
4. **La prose à la place des données** (« L'agent travaille dur sur ta demande ! »). Préférer un état, un compteur et une durée [28][32].
5. **Les gros titres aérés et les cartes qui flottent**, qui font baisser la densité. Linear garde une interface riche en information et retire les décorations [2].
6. **Une couleur personnalisée par composant ou un fond rouge permanent** : la barre d'état de VS Code le déconseille [16].
7. **Les animations permanentes** (points qui pulsent, shimmer sur du texte au repos) [15][26].
8. **Les notifications qui interrompent** pour un événement qui ne demande aucune action [33].
9. **Le chat comme seule vue de l'agent** [3].

---

## 5. Recommandations pour les écrans de l'atelier

1. **Tableau, la carte** : sur la première ligne, `TCK-142` en mono et gris, le titre en 13 px, puis le temps relatif aligné à droite. Sur la deuxième ligne, une **barre segmentée d'étapes** (entretien · plan · code · relecture) avec un segment par étape coloré selon son état, suivie de « 2/4 » et de la durée écoulée. Aucune phrase. *Pattern : la liste de cases du plan Linear et de Copilot [7][18], la durée des étapes de GitHub Actions [9].*
2. **Tableau, les colonnes** : un compteur dans chaque en-tête (« T'attend 3 ») ; la colonne « T'attend » est la seule à porter la couleur `attention`, sur l'en-tête et le compteur, sans fond de carte coloré. *Pattern : rôle `attention` de Primer [8], « don't compete for attention you haven't earned » de Linear [2].*
3. **Les états de session** : les aligner sur les six états de l'API de Linear (`pending`, `active`, `awaitingInput`, `error`, `complete`, `stale`). Chaque état a une icône, un mot, une couleur et une condition calculée, et un seul état est vrai à la fois. Le « stale » détecte une session muette. *Pattern : Linear [7], Sentry [38].*
4. **Vue de ticket, l'en-tête** : sur une seule ligne, l'ID, le StateLabel, la branche en mono, « +240 −31 · 12 fichiers », la durée totale, les tokens, puis les actions (Arrêter, Ouvrir dans l'éditeur). Les onglets Ticket / Plan / Journal / **Diff** sont accessibles avec `⌘1` à `⌘4`. *Pattern : en-tête de PR GitHub [24], Zed [22], Conductor [45].*
5. **Vue lisible d'une session** : la mettre en forme comme un job GitHub Actions. Étapes → sous-agents → détail. Chaque ligne a une icône d'état, un nom, une durée et un nombre d'appels d'outils. Tout est replié, **sauf ce qui a échoué ou attend une réponse**. Les appels d'outils sont en mono, avec un lien vers la ligne de terminal correspondante. *Pattern : GitHub Actions [9], Vercel [10], Devin [43].*
6. **Les preuves dans la vue de relecture** : avant le récit de l'agent, afficher la liste des commandes de test lancées avec leur code de sortie et le diff. Le récit vient après et peut être replié. *Pattern : citations de logs de Codex [20], artefacts de Cursor [21], lien commit → session de Copilot [17].*
7. **Les questions de l'agent** : une carte unique avec la bordure `attention`, qui montre la question, les options sous forme de boutons avec raccourcis (`1`, `2`, `3`, `↵`), l'étape qui l'a posée et le temps écoulé depuis (« attend depuis 12 min »). Pas d'avatar, pas de « Je ». *Pattern : `elicitation` et `awaitingInput` de Linear [7], `↵ / ⌘↵` de Raycast [34], règle de transparence AIG [6].*
8. **La jauge de contexte** : en mono, « 142 k / 200 k · 71 % », avec une barre fine et neutre qui passe en `attention` au-delà d'un seuil (par exemple 80 %) et en `danger` près de la limite. Le détail par poste (système, fichiers, conversation) est dans une info-bulle. *Pattern : compteur de tokens de Zed [22] et de Copilot [17] ; couleur réservée à l'état [8].*
9. **⌘K partout** : aller à un ticket par son ID, changer d'onglet, Arrêter, Relancer une étape, Ouvrir le terminal. Toutes les actions des menus y sont, avec leur raccourci affiché. *Pattern : Linear [4], VS Code [14], Raycast [34].*
10. **Notifications** : une notification système seulement quand l'agent **attend** l'humain ou a fini. Rien pour les étapes intermédiaires, une seule à la fois. *Pattern : VS Code [33], notifications de fin de Zed [22].*

---

## Ce qui n'a pas pu être vérifié
- Les icônes de statut exactes de Linear (formes, couleurs par catégorie) : je n'ai pas trouvé de page officielle qui les décrive.
- `⌘K` comme raccourci du panneau d'actions de Raycast : pas trouvé dans les pages lues.
- La pile de polices et l'échelle de tailles exactes de Primer : les pages lues renvoient aux pages de tokens.
- Les pages openai.com (Codex) ont répondu 403 : les citations viennent des extraits de recherche.
- Il manque une page officielle sur les états de session et la vue des étapes de Devin, au-delà de l'onglet Progress.
- Factory et Conductor : seules les pages produit et d'introduction ont été lues, sans capture détaillée de l'interface.

---

## Sources
1. Linear, How we redesigned the Linear UI (part II) : https://linear.app/now/how-we-redesigned-the-linear-ui
2. Linear, A calmer interface for a product in motion : https://linear.app/now/behind-the-latest-design-refresh (et changelog https://linear.app/changelog/2026-03-12-ui-refresh)
3. Linear, Design for the AI age : https://linear.app/now/design-for-the-ai-age
4. Linear Docs, Issues : https://linear.app/docs/creating-issues
5. Linear Docs, Issue status : https://linear.app/docs/configuring-workflows (via résultat de recherche ; URL directe en 404)
6. Linear, Agent Interaction Guidelines : https://linear.app/developers/aig
7. Linear, Developing the Agent Interaction : https://linear.app/developers/agent-interaction
8. Primer, Color overview : https://primer.style/foundations/color/overview
9. GitHub Docs, Using workflow run logs : https://docs.github.com/en/actions/monitoring-and-troubleshooting-workflows/monitoring-workflows/using-workflow-run-logs
10. Vercel Docs, Accessing Build Logs : https://vercel.com/docs/deployments/logs
11. GitHub REST, Check runs : https://docs.github.com/en/rest/checks/runs
12. Primer, Color usage : https://primer.style/product/getting-started/foundations/color-usage/
13. Primer, Octicons usage guidelines : https://primer.style/octicons/usage-guidelines/
14. VS Code, Command Palette UX guidelines : https://code.visualstudio.com/api/ux-guidelines/command-palette
15. Vercel Geist, Status Dot : https://vercel.com/geist/status-dot
16. VS Code, Status Bar UX guidelines : https://code.visualstudio.com/api/ux-guidelines/status-bar
17. GitHub Docs, Tracking Copilot sessions : https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/track-copilot-sessions
18. GitHub Blog, Assigning and completing issues with coding agent : https://github.blog/ai-and-ml/github-copilot/assigning-and-completing-issues-with-coding-agent-in-github-copilot/
19. GitHub Docs, About Copilot coding agent : https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent
20. OpenAI, Introducing Codex : https://openai.com/index/introducing-codex/ (403, contenu via extrait de recherche) ; Codex cloud : https://learn.chatgpt.com/docs/cloud
21. Cursor Docs, Cloud Agents : https://cursor.com/docs/cloud-agent
22. Zed Docs, Agent Panel : https://zed.dev/docs/ai/agent-panel
23. Zed Blog, The fastest AI code editor : https://zed.dev/blog/fastest-ai-code-editor
24. Primer, StateLabel : https://primer.style/product/components/state-label/
25. Primer, RelativeTime : https://primer.style/product/components/relative-time/
26. Primer, Loading : https://primer.style/product/ui-patterns/loading/
27. Primer, Progressive disclosure : https://primer.style/product/ui-patterns/progressive-disclosure/
28. Primer, Content : https://primer.style/product/getting-started/foundations/content/
29. Primer, Typography : https://primer.style/product/getting-started/foundations/typography/
30. Vercel Geist, Colors : https://vercel.com/geist/colors
31. Vercel Geist, Typography : https://vercel.com/geist/typography
32. Vercel, Web Interface Guidelines : https://vercel.com/design/guidelines
33. VS Code, Notifications UX guidelines : https://code.visualstudio.com/api/ux-guidelines/notifications
34. Raycast, Action Panel : https://developers.raycast.com/api-reference/user-interface/action-panel
35. Raycast, Prepare an extension for the Store : https://developers.raycast.com/basics/prepare-an-extension-for-store
36. Warp Docs, Blocks : https://docs.warp.dev/terminal/blocks
37. GitHub Docs, About status checks : https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/about-status-checks
38. Sentry Docs, Issue states & triage : https://docs.sentry.io/product/issues/states-triage/
39. Linear, Agent interaction best practices : https://linear.app/developers/agent-best-practices
40. OpenAI, Introducing the Codex app : https://openai.com/index/introducing-the-codex-app/ (403, contenu via extrait de recherche) ; Subagents : https://developers.openai.com/codex/subagents
41. Cursor Docs, Cloud Agents API : https://cursor.com/docs/cloud-agent/api/endpoints (états via extrait de recherche)
42. Cursor, Changelog 2.0 : https://cursor.com/changelog/2-0
43. Devin Docs, Session tools : https://docs.devin.ai/work-with-devin/devin-session-tools
44. Jules Docs, Reviewing plans & feedback : https://jules.google/docs/review-plan/
45. Conductor Docs : https://www.conductor.build/docs/
46. Factory, Factory Desktop : https://factory.com/news/factory-desktop
47. VS Code, UX guidelines overview : https://code.visualstudio.com/api/ux-guidelines/overview
