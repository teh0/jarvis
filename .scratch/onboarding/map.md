# Carte — la mise en place d'un projet

Label : `wayfinder:map`

## Destination

Une liste de **tickets de l'atelier**, un par morceau du tunnel de mise en place, chacun appuyé sur
les décisions de cette carte ; l'atelier les construit ensuite lui-même. La carte est finie quand
plus rien n'est à décider avant d'écrire ces tickets. L'étalon : Theo recrée Basta de zéro et y crée
son premier ticket sans accroc ; il démarre un projet neuf de la même façon.

## Notes

- Vocabulaire dans `GLOSSARY.md` : **Projet**, **Sous-projet**, **Mise en place**, **Fiche projet**,
  **Garde-fous**. Décision existante à relire : `docs/decisions/012-une-fiche-par-projet.md`.
- Chaque ticket se résout avec `/grilling` et `/domain-modeling`, sauf indication de son `Type:`.
- Ce qui se voit suit `docs/design/langage.md` et `docs/recherche/ux-outils-dev.md` ; une maquette,
  regardée à l'écran avant d'être montrée.
- Préférences de Theo : parler simplement, une question par décision, une recommandation à chaque
  fois. **Pas de rigidité** : l'atelier n'impose pas de recette ; chaque étape arrive pré-remplie
  (la détection sans IA pour les stacks, un agent pour les fiches) et Theo corrige ou valide.
- Ce qui existe déjà (2026-10-11) : « Ajouter un projet » = choisir un dépôt git trouvé sur le
  disque, rien d'autre ; la détection des sous-projets et de leur stack (`src/main/projects.ts`,
  `src/shared/stacks.ts`, sans IA, chaque verdict nomme son fichier) ne sert qu'aux icônes ; la
  fiche projet s'écrit à la première démo, le champ Livraison à la première livraison.
- **Décidé au cadrage** (2026-10-11), que les tickets ne rediscutent pas :
  - Deux cas : **créer** un projet de zéro, et **importer** un projet déjà sur le disque.
  - Un **tunnel en étapes**, agréable, dans cet ordre : (0, création seulement : nom, emplacement,
    stack, dépôt GitHub) → 1. le dossier → 2. ce qu'on a trouvé (sous-projets, stacks, preuves ;
    corrigeable) → 3. les workflows (workflows cochés, skills du dépôt ; ajouté le 2026-10-11, nommé « Les workflows » le même jour) →
    4. les connexions (MCP trouvés, manquants, secrets en clair) → 5. les fiches (un agent lit le
    dépôt et propose ; Theo valide champ par champ) → 6. Figma (facultatif) → 7. c'est prêt
    (résumé, « Créer le premier ticket »).

## Decisions so far

<!-- une ligne par ticket résolu -->

- [La détection des sous-projets tient-elle sur nos vrais dépôts ?](issues/02-la-detection-sur-les-vrais-depots.md) : en partie (7 justes sur 19) ; Basta et pol n'apparaissent même pas dans « Ajouter un projet » (3 niveaux de profondeur, il en faut 4) ; librairies JS prises pour des apps ; Expo, Nuxt, Laravel, Python… hors catalogue ; du bruit (`vendor/`, `labs/`) ; une seule stack par dossier. Recommandations sur `research/detection-sous-projets`.
- [Créer un projet de zéro : les commandes officielles et le dépôt GitHub](issues/04-creer-un-projet-de-zero-les-commandes.md) : Flutter, Next, Nest, Supabase se posent sans IA ni compte en quelques secondes ; Firebase et les projets en ligne demandent Theo ; monorepo `apps/*` + `packages/*` + un seul git ; `gh repo create --private --source=. --push` après confirmation. Détail sur `research/creer-un-projet-de-zero`.
- [Une fiche par projet, ou une par sous-projet ?](issues/01-une-fiche-par-sous-projet.md) : une par projet, un paragraphe par sous-projet dans le texte libre ; « Voir » devient une liste, la démo choisit selon le ticket.
- [Comment l'agent écrit les fiches à l'étape 4](issues/03-comment-l-agent-ecrit-les-fiches.md) : il lit et propose, Theo valide ; un contrôle rapide sans build dans le tunnel ; l'essai complet sur « Essayer la fiche » ou à la première démo.
- [Les connexions et les skills proposées par stack](issues/05-connexions-et-skills-a-l-etape-3.md) une étape « Les outils de l'IA », devenue « Les workflows » (Theo, 2026-10-11) — workflows cochés + un par défaut, skills de stack écrites par le studio et livrées avec l'atelier ; les MCP trouvés et proposés pour la stack, jetons en variable.
- [Figma : le compte, puis les projets du client](issues/08-figma-le-compte-et-les-projets.md) : compte et équipes connectés une fois dans Réglages › Comptes ; dans le tunnel on coche les projets Figma du client, leurs fichiers suivent ; un lien collé reste possible.
- [Le tunnel à l'écran](issues/07-le-tunnel-a-l-ecran.md) : maquette validée (`prototype/mise-en-place`) — plein écran, rail d'étapes, chaque étape pré-remplie, les fiches écrites champ par champ avec ce qui a été contrôlé.
- [Reprendre un tunnel interrompu, rejouer la mise en place](issues/06-reprendre-et-rejouer-la-mise-en-place.md) : le projet existe dès le dossier choisi, « Mise en place à finir » + « Reprendre » ; chaque étape se rejoue seule depuis la page du projet ; Basta passe le tunnel une fois, sa fiche comme point de départ.
- [L'API et le MCP de Figma](issues/09-l-api-et-le-mcp-de-figma.md) : jeton personnel en lecture seule chiffré par `safeStorage` ; équipes par leur lien ; « dossiers » v2 (`/v2/teams/:id/folders`) ; le MCP officiel sert aux agents, pas au tunnel.
- [Ce que la mise en place écrit dans le dépôt du client](issues/10-rien-dans-le-depot-du-client.md) : rien ; tout reste dans l'atelier, seules les leçons vont au `CLAUDE.md` comme aujourd'hui.
- L'étape 0 (créer) est tranchée par la recherche et la maquette validée : nom, emplacement, organisation, stacks, identifiant de l'app ; l'atelier lance lui-même les commandes officielles (pas d'agent), un seul git, Firebase et les projets en ligne à faire par Theo, le dépôt GitHub créé à la fin après confirmation.
- Le premier ticket : « Créer le premier ticket » ouvre la boîte Nouveau ticket sur le projet ; pour un projet neuf, une suggestion grise (« poser l'architecture de l'app… »), rien d'écrit d'avance (Theo, 2026-10-11).
- [Skills, MCP et architecture](issues/11-skills-mcp-et-architecture.md) : les MCP d'abord ; skills au minimum (lecture seule, plus tard `.agents/skills/` avec raccord Claude hors de git) ; l'architecture dans `AGENTS.md` / `CLAUDE.md` + lint, pas dans une skill ; « MCP », « Comptes », « Sous-projets » ; la page du projet reprend les étapes du tunnel.
- [La fiche : trois textes libres](issues/12-la-fiche-texte-libre-dans-jarvis.md) : plus de champ fixe (« Voir » retiré) ; trois textes (Travailler sur le projet, Garde-fous, Livraison) glissés dans chaque session ; elle reste dans la base de Jarvis (le dépôt et ses branches écartés pour l'instant) ; l'outil s'appelle Jarvis.
- [Créer un projet de zéro : un tunnel pour itérer](issues/13-creer-un-projet-en-iterant.md) : Theo décrit, un agent propose parties, stacks et architectures, on itère ; recettes du studio ou « À concevoir » (premier ticket de conversation, qui devient une recette) ; Jarvis crée tout sans IA ; un premier ticket par partie.
- [La mise en place menée par l'IA](issues/14-la-mise-en-place-menee-par-l-ia.md) : Jarvis est un harness — l'IA mène avec une méthode, normalise par des outils, l'écran se remplit en direct (conversation à gauche, projet à droite) ; le code ne fait qu'exécuter, l'irréversible passe par une carte ; d'abord la création de zéro.
- [Le manifeste vivant](issues/15-le-manifeste-vivant.md) : Produit, Technique, Structure, Choix structurants, dans le dépôt ; pas de dossier d'ADR ; mis à jour en fin de ticket dans la PR ; un budget, un socle toujours lu et un détail par partie.
- La création menée par l'IA, maquette validée par Theo (`prototype/creation`) : la conversation à gauche, l'arborescence du projet à droite (le détail au clic) ; une demande (« pars sur Firebase ») restructure l'arbre en direct ; le projet d'abord, la technique ensuite ; des règles par défaut dans `methods/creation.md`, que la discussion remplace. Tickets 15 (la session et ses outils, sans création) et 16 (la création réelle).
- [Une seule init : créer ou importer, jusqu'au premier ticket](issues/16-une-seule-init.md) : une méthode, deux départs ; l'import décrit sans restructurer ; le tunnel en étapes est remplacé ; finie quand un premier ticket peut aller au bout sans Theo (« Prêt pour un premier ticket »).
- [Figma : l'affichage et l'accès MCP](issues/17-figma-affichage-et-acces-mcp.md) : plusieurs comptes ; « Affichage » (connexion web, pour les onglets) et « Accès MCP » (jeton, pour Framelink) ; Framelink branché par Jarvis avec le bon jeton ; l'init lit le Figma dès le début.

## Not yet specified

- **La forme d'une recette** : ce qu'elle contient (texte, squelette, règles de lint), à écrire avec Theo sur sa première vraie recette.
- **L'import sous le même modèle ?** À trancher sur la maquette.
- **Le format exact du manifeste** dans le dépôt (un fichier ou un dossier, son nom, comment il est relié au `CLAUDE.md` / `AGENTS.md`), à trancher en construisant.

## Out of scope

- **Cloner un projet depuis GitHub** (le cas « il existe sur GitHub, pas sur le Mac ») : écarté par
  Theo le 2026-10-11 ; on clone à la main, puis on importe.
