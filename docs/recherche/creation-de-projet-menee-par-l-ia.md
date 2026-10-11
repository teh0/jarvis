# Recherche : l'IA qui démarre un projet, comment c'est montré à l'écran

Date : 2026-10-11. Sources primaires : docs officielles, changelogs et billets des éditeurs. Les
numéros entre crochets renvoient à « Sources ». Ce qui n'a pas pu être vérifié est marqué
**non vérifié**. Cette recherche complète [ux-outils-dev.md](ux-outils-dev.md) (états, logs, preuves,
« le chat comme interface principale fait gadget ») et [langage.md](../design/langage.md). Elle ne
reprend pas ce qui y est déjà.

Question : quand une IA démarre un projet ou cadre un travail **avant** de coder, comment
l'échange est-il présenté, et qu'est-ce qui marche ? Le but est de concevoir l'écran de Jarvis :
la conversation à gauche, le projet qui se construit à droite (ticket 14, `.scratch/onboarding`).

## Résumé

- **Presque tous les outils ont la même forme : la conversation, plus un document à côté.** Ce
  document est la vraie sortie du cadrage : le « Plan view » de Lovable, le fichier de plan de
  Cursor et de Devin Desktop, les trois fichiers de Kiro, le « blueprint » de Firebase Studio.
  Seuls Bolt et le plan mode de Kiro gardent le plan dans la conversation, et Kiro le dit
  lui-même : le plan « vit dans le contexte de la conversation » et ne survit pas [6][11][20][33][36][39].
- **On corrige des deux façons, et c'est le même objet.** On peut éditer le document à la main ou
  demander le changement dans la conversation. Lovable va plus loin : on surligne un passage, on
  clique « Comment », et seule cette section est réécrite [6][18][33][36][39].
- **Les questions de l'IA sont des cartes à choix, pas de la prose** : 1 à 4 questions, 2 à 4
  options décrites en une ligne, plus « ta propre réponse ». Si on saute la question, l'IA prend
  des valeurs par défaut et le dit (Lovable, Claude Code, Kiro) [7][20][30].
- **Le passage à l'acte est un seul bouton qui porte un verbe** : « Start building » (Replit),
  « Approve » (Lovable), « Build » (Cursor), « Implement » (Devin Desktop), « Prototype this app »
  (Firebase), « approve plan » (Jules). L'alternative est toujours là : « Revise », « No, keep
  planning », « Skip » [1][6][24][28][34][36][39].
- **Ce qui touche le monde extérieur demande une confirmation à part, étape par étape** : v0
  fait confirmer le nom du projet, la visibilité et le domaine avant le premier déploiement ;
  Lovable demande son accord avant de publier et avant de brancher un domaine [14][10].
- **Contre-exemple** : Jules valide le plan tout seul au bout d'un délai si l'humain est
  absent [24]. C'est acceptable pour du code qu'on relira, pas pour un acte irréversible.
- **Pendant le travail** : des cartes d'activité repliables dans la conversation, le temps et le
  coût qui montent en direct (Lovable), le statut des tâches mis à jour sur place (Kiro : « In
  Progress », « Done »), l'édition manuelle suspendue pendant que l'agent écrit (v0) [7][9][17][15].

---

## 1. Les outils, un par un

Pour chaque outil : la **forme** de l'écran, ce qui est **structuré**, comment on **corrige**,
comment on **valide** une étape irréversible, ce qu'on voit **pendant le travail**.

### Replit Agent

- **Forme** : la conversation avec l'agent à gauche, l'aperçu de l'app à droite. Le plan arrive
  sous forme de **carte dans la conversation** [1].
- **Structuré** : en mode Plan, l'agent rend une « liste ordonnée de tâches », chacune avec ses
  « objectifs et critères de fin » [1]. Plus loin, le système de tâches range le travail en
  **quatre colonnes : Drafts, Active, Ready, Done** ; « chaque tâche tourne dans son propre fil,
  avec un indicateur d'état en direct » [3].
- **Corriger** : « Revise » pour continuer à affiner, « Cancel » pour jeter le plan. Rien
  n'indique qu'on édite une tâche à la main : la révision porte sur le plan entier [1].
- **Valider** : « Build here » ou « Build in background ». **Avant le premier point de sauvegarde
  d'un projet, il n'y a qu'un bouton, « Start building »** [1]. Une tâche finie montre « le journal
  de travail, les résultats des tests et un aperçu en direct », puis deux choix : **« Apply
  changes to main version »** ou **« Dismiss »** [3].
- **Pendant le travail** : des points de sauvegarde (« roll back to any previous state ») et la
  progression dans la conversation [2]. Le guide de démarrage demande de donner **des critères de
  réussite observables et ce qu'il ne faut pas encore construire** [4].
- Une version antérieure de la doc décrivait, à la création d'une app, une **liste de
  fonctionnalités** suivie de « How do you want to continue? » (« Start with a design » ou « Build
  the full app », ou « continue planning »). La page actuelle ne le dit plus : **non vérifié**
  aujourd'hui. La page actuelle conseille seulement de commencer par Design [5].

### Lovable

- **Forme** : la conversation est le panneau de gauche de l'éditeur [7]. En mode Plan, le plan
  s'ouvre dans un **« Plan view », un document structuré** qu'on peut passer en plein écran.
  La conversation garde une **carte de plan** avec « Approve » et « Skip » [6].
- **Structuré** : le plan contient l'approche générale, **« les décisions clés, les hypothèses et
  les contraintes »**, les composants, modèles de données et API, l'ordre de mise en œuvre et des
  schémas si besoin [6]. Il vit dans un fichier, `.lovable/plan.md`. Une fois approuvé, il est
  archivé, daté, dans `.lovable/plan/` [6].
- **Questions** : une **carte de questions**, « jusqu'à quatre questions, chacune avec des
  options », plus sa propre réponse. On revient sur une réponse avant d'envoyer. On peut sauter
  une question ou toutes : Lovable continue « avec des valeurs par défaut raisonnables » et **ne
  prend pas le saut pour un accord** sur du travail en plus. Les brouillons de réponse survivent
  à un rechargement [7]. Pour le visuel, il propose des **directions de design** à choisir [7].
- **Corriger** : trois façons. (1) **Éditer** le plan directement. (2) **Surligner** un passage :
  un bouton « Comment » apparaît, on décrit le changement, et **« Lovable ne modifie que cette
  section »**. (3) Écrire dans la conversation [6]. Chaque révision est une **version** : des
  flèches pour naviguer, un bandeau « Viewing version 2 of 3 », « Back to latest ». On ne peut
  pas approuver une ancienne version. Avec des modifications non enregistrées, le bouton devient
  **« Save & approve »**. Un message envoyé après une édition porte l'étiquette **« Updated
  plan »** : l'IA repart de la version de l'humain [6].
- **Valider** : « Approve » fait passer en mode Build [6]. Pour publier depuis la conversation,
  « Lovable demande l'accord avant de publier », sauf réglage contraire, et **demande
  confirmation avant de brancher un domaine** [10].
- **Pendant le travail** : des **cartes d'activité** dans la conversation (fichiers modifiés,
  commandes, recherches, tests navigateur, sous-agents). Un clic ouvre le **Details view**, à la
  place de l'aperçu, avec deux onglets : **Timeline** (chaque étape, appels d'outils compris) et
  **Changes** [7][9]. Deux compteurs en direct : **« Working for »**, qui s'arrête pendant que
  l'agent attend l'humain, et **« Credits used »** [7]. On peut écrire pendant que l'agent
  travaille : le message reste **grisé** jusqu'au prochain point d'arrêt naturel. Il ne coupe
  pas une étape en cours : pour ça, il y a le bouton Stop [7].
- **Trois modes** : Chat (on discute, pas de plan), Plan (on écrit un plan), Build (on change
  l'app). Chat mode « ne crée pas de plan éditable » [8].

### Bolt.new

- **Forme** : la conversation. Le plan est **partagé « dans la boîte de chat »**. Créé depuis la
  page d'accueil, Plan Mode « commence par créer la structure de base de l'app », puis propose le
  plan [11].
- **Structuré** : rien de plus que le message. Des **boutons d'action rapide** suivent la
  réponse : « Implement this plan », « Show an example », « Refine this idea » [11].
- **Corriger** : en continuant la discussion [11].
- **Valider** : « Implement this plan » repasse en mode Build [11].
- **Pendant le travail** : la doc lue n'en dit rien de précis : **non vérifié**.

### v0 (Vercel)

- **Forme** : la conversation et une zone d'aperçu, avec une barre d'outils (onglets Design,
  Code) [12]. La doc lue ne décrit pas de plan ni de liste de tâches visible avant de coder :
  **non vérifié**.
- **Corriger** : en parlant, ou en pointant. En **Design mode**, on clique un élément de l'aperçu
  et un panneau visuel s'ouvre. Les retouches sont **« en attente » jusqu'à ce qu'on les
  applique**, avec un avant/après [16]. Dans l'onglet Code, on sélectionne des lignes pour les
  donner en contexte au prochain message [12]. **« L'édition manuelle est suspendue pendant que
  l'agent travaille »** [16].
- **Valider** : trois niveaux d'autonomie, **Ask, Auto, Full**. En Auto, un appel classé
  potentiellement destructeur peut demander confirmation, sans garantie [13]. Le **premier
  déploiement est un parcours de confirmations** : (1) le nom du projet Vercel, (2) qui peut voir
  l'app, (3) le domaine, (4) au besoin, les bacs à sable Stripe ou Shopify, (5) Publish [14].
  Avec GitHub, v0 pousse sur une branche de travail, et le menu de la branche montre l'aperçu, le
  diff, la PR et la CI [15].
- **Pendant le travail** : en mode navigateur, v0 envoie des **captures de ce qu'il voit** [13].

### Kiro (AWS)

- **Forme** : un IDE. Un panneau Kiro, la conversation, et **trois documents Markdown** ouverts
  comme des fichiers : `requirements.md`, `design.md`, `tasks.md`, rangés dans `.kiro/specs/` [17][20].
  Au départ, l'écran **« Let's build »** propose de choisir sa façon de travailler (Plan, Spec…) [20].
- **Structuré** :
  - les besoins sont des user stories, avec des critères d'acceptation en **notation EARS**
    (« WHEN … THE SYSTEM SHALL … ») [18][23] ;
  - la conception contient l'architecture, des diagrammes de séquence, les modèles de données,
    **des recommandations de stack**, la gestion des erreurs et la stratégie de test [18] ;
  - les tâches sont des sous-tâches ordonnées par dépendance, **« chacune reliée aux
    besoins »**, avec leur **statut affiché sur la ligne** [23].
- **Deux ordres possibles** : Requirements-First (le quoi, puis le comment) ou Design-First
  (l'architecture, puis les besoins qui en découlent) [18]. **Quick Spec** pose toutes les
  questions au début, puis écrit les trois documents d'un coup, « sans validation entre les
  phases » [19].
- **Questions** (plan mode) : une liste numérotée de questions, chacune avec des options a, b, c,
  d (« Other » compris). On répond « 1=a, 2=b », en texte libre, ou on saute [20].
- **Corriger** : en éditant le fichier directement, ou en le demandant dans une conversation de
  spec. Ensuite, **« Sync Files »** remet les tâches d'accord avec le reste : il en crée de
  nouvelles et coche celles qui sont déjà faites dans le code [21][19].
- **Valider** : chaque phase est approuvée avant la suivante [17]. Le mécanisme exact à l'écran
  (bouton ou message) n'est pas décrit dans les pages lues : **non vérifié**. La doc mentionne un
  menu « Continue » dans l'éditeur [18].
- **Pendant le travail** : un clic sur une tâche la lance. Le statut passe tout seul à **« In
  Progress » puis « Done »** [22]. **« Run all Tasks »** lance tout en **vagues** : les tâches
  indépendantes en parallèle, les autres après leurs prérequis [17][21]. Le billet de lancement
  montre la tâche avec son diff et l'historique d'exécution de l'agent [23].

### Google Jules

- **Forme** : une conversation et un plan présenté **après la préparation de l'environnement**
  (clone, VM, dépendances) [24].
- **Structuré** : une description en langage courant, des **étapes dépliables**, et « les
  hypothèses ou étapes de préparation » [24].
- **Questions** : depuis août 2025, l'**« Interactive Plan »**, à choisir dans un menu au départ
  de la tâche. Jules lit le code, **pose ses questions**, puis affine le plan avec l'humain [25].
- **Corriger** : par la conversation uniquement [24].
- **Valider** : « approve plan ». Si on s'en va, **Jules l'approuve tout seul au bout d'un
  délai** (« pas besoin de surveiller »). Depuis janvier 2026, un **second agent critique** les
  plans approuvés automatiquement avant qu'ils ne s'exécutent [24][25].

### GitHub Spark

- **Fermé** : plus de nouvelles apps depuis le 4 août 2026, arrêt complet le 31 août 2026. GitHub
  renvoie vers Copilot, « là où les développeurs travaillent déjà » [26].
- Pour mémoire : un éditeur en langage naturel, un **aperçu qui tourne tout de suite**, la
  possibilité de demander **3 à 6 variantes** d'une même demande, un **historique automatique**
  où chaque révision se restaure en un clic, et un éditeur de thème [27]. Aucun cadrage avant de
  coder : on itère sur l'app qui tourne. C'est l'inverse de ce que Jarvis cherche.

### Claude Code (`/init`, plan mode)

- **Forme** : un terminal, un panneau dans VS Code ou une app de bureau. En plan mode, la barre
  d'état affiche `⏸ plan mode on` [28].
- **Questions** : l'outil **`AskUserQuestion`**. **1 à 4 questions par appel, 2 à 4 options
  chacune.** Chaque question a un **en-tête court de 12 caractères au plus**, chaque option un
  libellé et une description. Il existe un mode à choix multiples, une réponse libre
  (« Other »), et, en option, un **aperçu visuel de chaque option** (Markdown ou HTML). La doc
  note que ces questions arrivent surtout en plan mode [30].
- **Valider** : le plan prêt, trois choix. **« Yes, and use auto mode »**, **« Yes, manually
  approve edits »**, ou **« No, keep planning »** pour dire ce qui doit changer. `Ctrl+G` ouvre le
  plan dans l'éditeur de texte, pour l'**éditer à la main avant d'accepter**. Accepter donne aussi
  un titre à la session [28]. L'extension VS Code permet de « relire et modifier les plans avant
  de les accepter » [32]. **Ultraplan** (avril 2026) : on relit le plan dans le navigateur et on
  **commente une section précise** [31].
- **`/init`** : par défaut, il analyse le code et écrit un CLAUDE.md, ou propose des
  améliorations s'il existe déjà. Avec `CLAUDE_CODE_NEW_INIT=1`, il devient un **parcours en
  plusieurs phases** : il demande quoi installer (CLAUDE.md, skills, hooks), explore le code avec
  un sous-agent, comble les trous par des questions, puis **« présente une proposition à relire
  avant d'écrire le moindre fichier »** [29].

### Cursor (Plan Mode)

- **Forme** : le panneau Agent. Le plan **« s'ouvre comme un fichier virtuel qu'on peut lire et
  modifier »**. C'est un Markdown avec les chemins de fichiers, des références de code et une
  **liste de to-dos** [34][35].
- **Questions** : l'agent pose des questions avant de chercher dans le code [33]. Leur forme à
  l'écran n'est pas décrite dans les pages lues : **non vérifié**.
- **Corriger** : « par la conversation ou dans le fichier Markdown ». On peut **ajouter ou
  retirer des to-dos** directement [33][35].
- **Valider** : **« Build »** [34]. Le plan est rangé dans le dossier personnel. **« Save to
  workspace »** le met dans le dépôt [33]. Pour recommencer : « Revert » sur un ancien message,
  puis « Confirm », on resserre le plan et on relance. Cursor juge cette voie **souvent plus
  rapide que corriger un agent en cours de route** [33][34].
- Cursor propose aussi le plan mode de lui-même quand la demande paraît complexe [35].

### Devin Desktop (ex-Windsurf, Cascade) et Devin

- **Devin Desktop** : en mode Plan, l'agent écrit un **fichier Markdown de plan** hors du dépôt
  (`~/.windsurf/plans` ou `~/.devin/plans`), qui dure le temps de la session. Il pose des
  questions. Avec les mots « megaplan » ou « ultraplan », il en pose **au moins une** avant
  d'écrire. Pour lancer l'exécution : un **bouton « Implement » sur le fichier de plan**, accepter
  la demande de l'agent de quitter le mode Plan, ou basculer soi-même en mode Code. On peut
  retoucher le fichier avant de relancer [36].
- **Devin (cloud)** : on commence en mode **Ask** pour cadrer. Ensuite, **« Construct a Devin
  Prompt »** rédige une consigne tirée de l'échange, et **« Send to Devin »** lance la session en
  mode Agent. L'état de cette session reste visible dans la conversation Ask [37][38].

### Firebase Studio (App Prototyping agent), l'exemple le plus proche de Jarvis

- **Fermé aux nouveaux projets** depuis le 22 juin 2026, arrêt le 22 mars 2027. Google renvoie
  vers AI Studio et Antigravity [39]. Le motif reste instructif.
- **Forme** : on décrit l'app (texte, image). L'agent rend d'abord un **« blueprint »** : un nom
  d'app proposé, les fonctionnalités nécessaires, une charte de style. C'est **une fiche à champs,
  pas de la prose** [39].
- **Corriger** : **« Customize »** pour éditer le blueprint directement, puis « Save » ; ou la
  conversation, pour préciser ou ajouter des images [39].
- **Valider** : **« Prototype this app »** lance la génération. Le provisionnement (projet
  Firebase, clé Gemini) est proposé à ce moment-là. La publication demande ensuite de confirmer
  le projet et de lier un compte de facturation, avec un avertissement sur les coûts [39].

### OpenAI Codex (pour mémoire)

`/plan` passe la conversation en mode plan, avec une demande optionnelle. La commande est
indisponible pendant que Codex travaille [40]. La forme du plan à l'écran n'est pas décrite dans
la page lue : **non vérifié**.

---

## 2. Tableau de synthèse

| Outil | Où vit le cadrage | Structure | Corriger | Passage à l'acte |
|---|---|---|---|---|
| Replit | carte dans la conversation | tâches + objectifs + critères | Revise (tout le plan) | Start building / Build here / in background |
| Lovable | **Plan view** à côté + fichier | sections : décisions, hypothèses, données, étapes | éditer, **commenter une section**, parler ; versions | Approve / Skip ; publier = accord à part |
| Bolt | message dans la conversation | aucune | parler | Implement this plan |
| v0 | conversation + aperçu | — | pointer dans l'aperçu (en attente) | Ask / Auto / Full ; 1er déploiement en 5 confirmations |
| Kiro | **3 fichiers** dans le dépôt | EARS, conception, tâches liées aux besoins | éditer le fichier ou parler, puis Sync Files | une validation par phase ; tâche par tâche |
| Jules | panneau de plan | étapes dépliables + hypothèses | parler | approve plan, **ou auto-approbation après délai** |
| Claude Code | conversation + fichier (Ctrl+G) | questions 1–4 × 2–4 options | keep planning, éditer, commenter (Ultraplan) | Yes + mode choisi |
| Cursor | **fichier virtuel** | Markdown + to-dos | éditer ou parler | Build ; Save to workspace |
| Devin Desktop | fichier de plan | Markdown | éditer ou parler | Implement |
| Firebase Studio | **blueprint à champs** | nom, fonctionnalités, style | Customize ou parler | Prototype this app |

---

## 3. Ce qui fait « pro »

1. **Le cadrage produit un objet, pas une conversation.** Un document ou une fiche qui dure : un
   fichier dans le dépôt (Lovable, Kiro, Cursor) ou à côté (Devin Desktop). La conversation est le
   moyen, l'objet est le résultat [6][17][33][36].
2. **Une seule source de vérité, éditable des deux côtés.** L'humain édite l'objet ou parle à
   l'IA. L'IA repart de la version de l'humain (« Updated plan » chez Lovable, Sync Files chez
   Kiro) [6][21].
3. **Corriger un morceau, pas tout.** Lovable « Comment » sur une sélection, Ultraplan sur une
   section, Cursor sur un to-do, Kiro sur un besoin [6][31][35][21].
4. **Des questions fermées et courtes**, avec une sortie libre et un « je ne sais pas » qui donne
   des valeurs par défaut annoncées [7][20][30].
5. **Des décisions visibles avec leur raison.** Lovable écrit « décisions clés, hypothèses,
   contraintes » ; Kiro relie chaque tâche à un besoin [6][23].
6. **Un seul passage à l'acte, nommé par son verbe**, avec l'alternative « continuer à préparer »
   juste à côté [1][28][34].
7. **L'extérieur se confirme à part, en détail** : nom, visibilité, domaine, facturation. On voit
   exactement ce qui va être créé [14][10][39].
8. **Le temps et le coût en direct**, et un chronomètre qui s'arrête quand l'agent attend
   l'humain [7].
9. **Pendant que l'IA écrit, l'humain ne peut pas écrire au même endroit** (v0), mais il peut
   envoyer un message qui sera pris au prochain point d'arrêt (Lovable) [16][7].

## 4. Pièges

- **Le plan dans le fil de discussion** (Bolt, plan mode de Kiro) : il défile, se perd, ne
  survit pas à la session, et on ne peut pas le corriger par morceau [11][20].
- **Trop de modes** : Chat, Plan et Build chez Lovable ; Plan et Build chez Replit, Bolt et
  Cursor. L'humain doit savoir dans quel mode il est, et Lovable doit expliquer en FAQ ce que
  devient un `/goal` tapé en mode Plan [8][6]. Jarvis n'a pas de modes à afficher : l'IA mène,
  et ce qui n'est pas validé reste simplement une proposition.
- **L'approbation automatique** (Jules) : utile pour du code relu ensuite, mais dangereuse pour
  un dépôt ou un push [24].
- **Un plan en prose longue** : il est difficile d'y voir ce qui est décidé et ce qui reste
  ouvert. Firebase (champs) et Kiro (besoins numérotés, tâches avec statut) l'évitent [39][23].
- **Une seule voie de correction.** Replit ne propose que « Revise » pour tout le plan, et Jules
  seulement la conversation [1][24].
- **Deux sources qui divergent** : sans règle, l'humain édite pendant que l'IA réécrit. Lovable
  l'empêche (« Save » obligatoire, pas d'approbation sur une ancienne version), et v0 bloque
  l'édition pendant le travail [6][16].
- **Payer pour discuter** : chez Lovable, un message en mode Plan coûte un crédit, et la doc
  conseille de discuter d'abord en mode Chat [6]. Sans objet pour Jarvis, mais ça rappelle
  d'afficher le coût.

---

## 5. Recommandations pour l'écran de Jarvis

Conversation à gauche (la vue lisible de la session), le projet qui se construit à droite. Tout
reste dans le langage existant : surfaces, `Etat`, `Propriete`, carte de question, dialogue, mono
pour la machine.

1. **À droite, une fiche à lignes, pas un document.** Une section par sujet de la méthode
   (Parties, puis pour chaque partie Stack et Architecture, puis Workflows, MCP, Fiche). Une
   **ligne de 32 px par décision** : le nom, la valeur (en mono si elle vient de la machine,
   par exemple `expo`, `pnpm create next-app`), l'état, et en dessous **le pourquoi en gris 12 px**.
   Les sections attendues sont là **dès l'ouverture**, en lignes vides (`LigneVide` : « Pas encore
   de stack »), ce qui donne tout de suite la vue d'ensemble. *Motif : le blueprint à champs de
   Firebase [39], les décisions et hypothèses de Lovable [6], le panneau de propriétés de
   langage.md.*

2. **Un petit vocabulaire d'états par décision, à ajouter à langage.md** (c'est une décision, pas
   un détail d'écran) : **Proposée** (cercle pointillé, neutre : l'IA l'a écrite) ; **Retenue**
   (coche, succès : tu l'as validée ou corrigée) ; **Créée** (l'exécution déterministe l'a faite,
   avec sa preuve : commande et code de sortie, commit, URL du dépôt). L'ambre reste réservé à la
   question qui t'attend. Un compteur dans l'en-tête du panneau : « 7/12 retenues ». *Motif : le
   statut sur la ligne de Kiro [22], le vocabulaire fermé de ux-outils-dev.*

3. **Chaque appel d'outil de l'IA s'inscrit à deux endroits, et une seule fois.** Dans la
   conversation, une **ligne d'activité repliée** (« Stack de app-mobile → Expo », durée). Un clic
   amène à la ligne du panneau, qui s'éclaire brièvement. Pas de répétition du contenu dans le fil.
   *Motif : les cartes d'activité et le Details view de Lovable [7], « une information, un endroit
   par écran » de langage.md.*

4. **Corriger directement dans le panneau, ou par la conversation, et l'IA le sait.** Un clic sur
   une valeur l'édite sur place. L'édition passe la ligne en Retenue et s'envoie à l'IA comme un
   fait (« Theo a remplacé Expo par Swift natif »), pour qu'elle revoie ce qui en dépend. Un menu
   par ligne : « Demander une autre proposition… », qui ouvre un champ et ne réécrit que cette
   ligne. **La ligne que l'IA est en train d'écrire est verrouillée** (icône Actif), les autres
   restent libres. *Motif : Lovable Edit, Comment et « Updated plan » [6], Customize de Firebase [39],
   l'édition suspendue de v0 [16].*

5. **Les questions dans la carte de question existante, au format AskUserQuestion** : 1 à 4
   questions, chacune avec un en-tête court, 2 à 4 options décrites en une ligne, **l'option
   recommandée en premier**, « Ta réponse… » en dernier, touches `1` à `4` et `⌘↵`. « Passer »
   reste possible : l'IA prend sa recommandation, l'écrit en Proposée et le dit. Une seule carte à
   la fois, dans la conversation (l'endroit où l'on agit), et l'onglet ou la section concernée en
   rappel neutre. *Motif : Claude Code [30], Lovable [7], Kiro [20] ; la règle des deux endroits de
   langage.md.*

6. **Pas de modes.** Ni Chat, ni Plan, ni Build : la conversation est toujours la même. Ce qui
   distingue « on discute » de « on agit », c'est l'état des lignes (Proposée, Retenue) et la
   validation de l'étape 7. L'ordre n'est pas imposé, comme le dit le ticket 14. *Motif : la
   confusion des modes chez Lovable [6][8] ; Quick Spec de Kiro, qui pose ses questions au début
   et produit d'un coup [19].*

7. **Une seule validation pour l'irréversible, qui montre exactement ce qui va se passer.** Un
   dialogue au gabarit de langage.md, titré par le verbe (« Créer le projet »). Il liste en mono,
   une ligne par action : le dossier, chaque commande officielle de scaffold, le nom et la
   visibilité du dépôt GitHub, le premier push. Puis « Créer ⌘↵ » ou « Esc ». Il ne s'active que
   si les lignes nécessaires sont Retenues ; sinon il dit lesquelles manquent. **Jamais
   d'approbation automatique au bout d'un délai.** Après, chaque action devient une ligne d'étape
   repliable (motif GitHub Actions déjà dans langage.md) avec son code de sortie, et l'étape en
   échec est ouverte d'office. *Motif : les confirmations du premier déploiement de v0 [14],
   l'accord avant publication de Lovable [10] ; contre-exemple : Jules [24].*

8. **Le projet décidé est un fichier, avec un historique.** La fiche du panneau s'écrit dans le
   projet, comme la fiche existante. Chaque modification est une ligne d'historique (qui :
   « Toi » ou « IA » ; quand ; le pourquoi), avec « Revenir avant ». C'est le motif « Historique »
   de la proposition de fiche, déjà dans langage.md. *Motif : `.lovable/plan.md` archivé et versions
   [6], `.kiro/specs/` [17], « Save to workspace » de Cursor [33].*

9. **Le temps et le coût de la mise en place, en direct**, dans la ligne de faits de l'en-tête :
   « 4 min 12 s · 38 k jetons », le temps arrêté pendant que l'IA t'attend. Et la possibilité
   d'écrire pendant qu'elle travaille : le message reste grisé jusqu'au prochain point d'arrêt.
   Arrêter reste à portée (⌘K, bouton). *Motif : « Working for », les messages en attente et le
   bouton Stop de Lovable [7] ; « Stop session » de Copilot dans ux-outils-dev.*

10. **Un premier ticket par partie, montré comme la fin du panneau.** Une fois les parties Créées,
    une dernière section « Premiers tickets » liste, pour chaque partie, son ticket proposé
    (identifiant mono, titre). On les crée d'un geste. Le cadrage débouche ainsi sur du travail
    suivi, pas sur un plan qui dort. *Motif : la colonne Drafts → Active de Replit [3], les
    tâches liées aux besoins de Kiro [23].*

---

## Ce qui n'a pas pu être vérifié

- **Replit** : le choix « Start with a design / Build the full app » après une liste de
  fonctionnalités vient d'extraits de recherche d'une ancienne version de la doc. Les pages
  actuelles ne le montrent plus.
- **Kiro** : le bouton exact qui fait passer d'une phase à la suivante (besoins → conception →
  tâches). Les pages lues disent « approuver chaque phase » et parlent d'un menu « Continue »,
  sans décrire le bouton. Les vidéos [18] n'ont pas été regardées.
- **Cursor** : la forme à l'écran des questions de clarification.
- **Bolt** : ce qui est montré pendant la construction, et toute validation avant une action
  externe (GitHub, base de données).
- **v0** : un éventuel plan ou une liste de tâches avant de coder ; la disposition exacte
  conversation/aperçu (la page de démarrage parle d'onglets de l'aperçu).
- **Codex** : la forme du plan et de sa validation dans l'app de bureau.
- **Devin** : la page « Interactive planning » d'origine renvoie aujourd'hui vers un index. Seul le
  parcours Ask → « Construct a Devin Prompt » → « Send to Devin » est sourcé.
- **GitHub Spark** et **Firebase Studio** sont fermés ou en fin de vie : leurs pages décrivent un
  produit qu'on ne peut plus essayer.
- Aucune vidéo de démo n'a été regardée : les descriptions viennent du texte des docs.

---

## Sources

1. Replit Docs, Plan mode : https://docs.replit.com/replitai/plan-mode (miroir : https://docs.replit.com/features/agent/plan-mode)
2. Replit Docs, Agent : https://docs.replit.com/replitai/agent
3. Replit Docs, Task system : https://docs.replit.com/core-concepts/agent/task-system
4. Replit Docs, Build your first app : https://docs.replit.com/build/your-first-app
5. Replit Docs, Design vs. Build : https://docs.replit.com/design/design-vs-build
6. Lovable Docs, Plan mode : https://docs.lovable.dev/features/plan-mode
7. Lovable Docs, Work with Lovable in the project chat : https://docs.lovable.dev/features/projects/chat
8. Lovable Docs, Chat mode : https://docs.lovable.dev/features/chat-mode
9. Lovable Docs, Build mode : https://docs.lovable.dev/features/agent-mode
10. Lovable Docs, Publish : https://docs.lovable.dev/features/publish
11. Bolt Support, Plan mode : https://support.bolt.new/best-practices/plan-mode
12. v0 Docs, Quickstart : https://v0.app/docs/quickstart
13. v0 Docs, Agentic features et MCP (modes Ask / Auto / Full) : https://v0.app/docs/agentic-features ; https://v0.app/docs/MCP
14. v0 Docs, Deployments : https://v0.app/docs/deployments
15. v0 Docs, GitHub : https://v0.app/docs/github
16. v0 Docs, Design mode et Code viewer : https://v0.app/docs/design-mode ; https://v0.app/docs/code-viewer (lus via https://v0.app/docs/llms.txt)
17. Kiro Docs, Specs : https://kiro.dev/docs/specs/
18. Kiro Docs, Feature Specs et Requirements-First : https://kiro.dev/docs/specs/feature-specs/ ; https://kiro.dev/docs/specs/feature-specs/requirements-first/
19. Kiro Docs, Quick Spec : https://kiro.dev/docs/specs/quick-spec/
20. Kiro Docs, Plan mode : https://kiro.dev/docs/specs/plan/
21. Kiro Docs, Best practices : https://kiro.dev/docs/specs/best-practices/
22. Kiro Docs, Your first project : https://kiro.dev/docs/getting-started/first-project/
23. Kiro Blog, Introducing Kiro (14 juillet 2025) : https://kiro.dev/blog/introducing-kiro/
24. Jules Docs, Reviewing plans & giving feedback : https://jules.google/docs/review-plan/
25. Jules, Changelog (Interactive Plan, 8 août 2025 ; Planning Critic, 26 janvier 2026) : https://jules.google/docs/changelog/
26. GitHub Changelog, Upcoming deprecation of GitHub Spark (4 août 2026) : https://github.blog/changelog/2026-08-04-upcoming-deprecation-of-github-spark-on-github-com/
27. GitHub Next, GitHub Spark : https://githubnext.com/projects/github-spark/
28. Claude Code Docs, Permission modes (plan mode) : https://code.claude.com/docs/en/permission-modes
29. Claude Code Docs, Memory (`/init`) : https://code.claude.com/docs/en/memory
30. Claude Agent SDK Docs, Handle approvals and user input (`AskUserQuestion`) : https://code.claude.com/docs/en/agent-sdk/approvals
31. Claude Code, What's new, semaine 15 (Ultraplan) : https://code.claude.com/docs/en/whats-new/2026-w15
32. Claude Code Docs, VS Code : https://code.claude.com/docs/en/vs-code
33. Cursor Docs, Plan Mode : https://cursor.com/docs/agent/plan-mode
34. Cursor Help, Plan mode : https://cursor.com/help/ai-features/plan-mode
35. Cursor Blog, Introducing Plan Mode (7 octobre 2025) : https://cursor.com/blog/plan-mode
36. Devin Docs, Cascade Modes (Devin Desktop, ex-Windsurf) : https://docs.devin.ai/desktop/cascade/modes
37. Devin Docs, Ask Devin : https://docs.devin.ai/work-with-devin/ask-devin
38. Devin Docs, Your First Session : https://docs.devin.ai/get-started/first-run
39. Firebase Docs, Get started with the App Prototyping agent : https://firebase.google.com/docs/studio/get-started-ai
40. Codex, Slash commands (`/plan`) : https://learn.chatgpt.com/docs/developer-commands?surface=cli
