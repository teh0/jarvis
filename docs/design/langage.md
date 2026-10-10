# Le langage visuel de l'atelier

Octobre 2026. Ce document fixe la forme de l'atelier. Chaque règle renvoie à
[la recherche](../recherche/ux-outils-dev.md) : les numéros entre crochets sont ses sources.
Le code vit dans `apps/atelier/src/renderer/src/index.css` (les tokens),
`components/langage/` (les composants) et `src/shared/format.ts` (les formats).

**En une phrase** : un fond neutre et dense ; la couleur ne sert qu'à dire un état, et toujours
avec une icône et un mot ; tout ce qui vient de la machine s'écrit en mono.

## Couleur

**Neutres.** Un gris à peine chaud, sans bleu, pour les fonds, les bordures et le texte [1][2].
La barre latérale est un cran en retrait du contenu : plus foncée en sombre, plus grise en
clair [2]. Les deux thèmes ont les mêmes tokens, et `color-scheme` est posé [12][32].

**Le bouton primaire est neutre** : il est à l'encre (noir en clair, blanc en sombre), comme chez
Vercel et Linear. Le violet est retiré : il disait « IA », il ne disait pas un état [8].

**Cinq tons d'état, un sens chacun** (rôles fonctionnels de Primer [8][12]) :

| Ton | Token | Sens | Exemple |
|---|---|---|---|
| neutre | `--etat-neutre` | rien ne bouge : à faire, en attente, arrêté | cercle pointillé |
| actif | `--etat-actif` | ça travaille, ou c'est sélectionné (focus) | en cours, actif |
| attention | `--etat-attention` | **toi**, tu dois faire quelque chose | t'attend |
| succès | `--etat-succes` | c'est prêt ou c'est réussi | à vérifier, fini |
| danger | `--etat-danger` | ça a échoué | erreur |

Chaque ton a une variante `-texte` (contraste 4,5:1) pour le mot qui l'accompagne. L'ambre est le
seul ton qui crie, et il ne sert qu'à « t'attend » (Linear : ne pas réclamer une attention qu'on
n'a pas méritée [2]). Le bleu du focus (`--ring`) est le seul bleu hors des états.

**Jamais la couleur seule** [12][15][24][32] : un état s'affiche avec son icône **et** son mot.
L'icône seule n'est permise que dans une ligne dense dont le mot est déjà lu juste au-dessus
(l'en-tête de son groupe) ; elle garde alors son mot en info-bulle et pour les lecteurs d'écran.
Le type d'un ticket (Bug, Feat) n'a pas de couleur : un bug n'est pas une erreur de l'outil.

## États : un vocabulaire fermé

Composant : `<Etat etat="…" />` et `<IconeEtat />` (`components/langage/etat.tsx`). Un état qui
n'est pas dans cette liste n'existe pas ; en ajouter un est une décision, pas un détail d'écran
(Sentry, Linear : chaque état a une condition testable [38][7]).

**Gestion d'un ticket** — ce que *toi* tu as à faire, dans cet ordre fixe ([010](../decisions/010-deux-etats-par-ticket.md),
catégories ordonnées de Linear [5]) :

| État | Icône | Ton | Condition (`shared/gestion.ts`) |
|---|---|---|---|
| À faire | cercle pointillé | neutre | pas de session de workflow |
| En cours | cercle à moitié plein | actif | la session vit et travaille, ou un sous-agent travaille |
| T'attend | disque plein, « ! » | attention | une question attend, ou la session est au repos ou en pause |
| À vérifier | cercle aux trois quarts | succès | la session est close, ou toutes les tâches du plan sont finies |

**Session, étape ou agent** — calqué sur les six états de session de Linear [7] :

| État | Icône | Ton | Linear |
|---|---|---|---|
| En attente | cercle pointillé | neutre | `pending` |
| Actif | arc qui tourne | actif | `active` |
| T'attend | disque plein, « ! » | attention | `awaitingInput` |
| Erreur | disque plein, croix | danger | `error` |
| Fini | disque plein, coche | succès | `complete` |
| Arrêté | cercle barré | neutre | (arrêt demandé) |

Toutes les icônes partagent le même cercle de 14 px : c'est la forme intérieure qui distingue,
pour qu'on les lise sans la couleur. **Seul « Actif » s'anime** ; le reste est fixe (Geist [15],
VS Code [16]). Pas de halo ni de pulsation au repos.

## Typographie

Inter pour l'interface, Google Sans Code en mono. Échelle serrée (Geist label-13 / copy-13 [31]) :

| Token | Taille / interligne | Usage |
|---|---|---|
| `text-micro` | 11 / 16 | touches de clavier, compteurs minuscules |
| `text-note` | 12 / 16 | métadonnées : identifiant, temps, branche, progression |
| `text-ui` | 13 / 20 | **le corps de l'interface** : listes, boutons, menus |
| `text-page` | 15 / 20 | le titre d'une page, un seul par écran |
| `text-lecture` | 15 / 1,65 | ce qu'on lit vraiment : le corps d'un ticket, un plan |

Pas de titre d'affiche, pas de phrase d'accroche sous un titre [2]. `text-titre` et
`text-affiche` ne servent plus qu'à la vue d'un ticket et partent en vague 2.

**Mono pour tout ce qui vient de la machine** : identifiant, branche, chemin, hash, commande,
durée, compteur, progression (`code 2/5`) [31]. Chiffres tabulaires partout où l'on compare des
nombres (`.font-mono`, `kbd`, `time` les ont d'office) [32].

## Densité

- Ligne de liste : **32 px** (`h-8`). En-tête de groupe : 32 px, fond `muted`, collant.
- En-tête de page et barre du haut : 40 à 44 px, une seule ligne.
- Entrée de barre latérale : 28 px. Barre latérale : 200 px.
- Espacements sur une grille de 4 px : 4, 8, 12, 16 [29]. Gouttière de page : 16 px.
- Rayons : 6 px (boutons, cartes), 4 px (touches, puces). Pas de carte flottante ni d'ombre
  pour séparer : la structure se sent, elle ne se voit pas — un filet ou une nuance de fond [2].

## Icônes

Un seul jeu : **Lucide**, au trait, déjà livré avec shadcn [13]. 14 px dans les lignes et les
boutons, 12 px dans les métadonnées, en `text-trait` ou `text-muted-foreground` : une icône est
neutre, sauf l'icône d'état. Une icône complète un mot, elle ne le remplace pas (Primer [13]) ;
moins d'icônes, plus petites (Linear 2025 [2]).

**Interdits** : les emojis dans l'interface (VS Code, Primer [14][28]), les étincelles et
`Sparkles`, les dégradés, tout ce qui signale « IA » plutôt qu'un état [8].

## Formats

`src/shared/format.ts`, testés. Composants : `<Ident>`, `<TempsRelatif>`.

| Donnée | Format | Source |
|---|---|---|
| Identifiant de ticket | `BAS-12` : préfixe de 3 lettres tiré du nom du projet + numéro séquentiel par projet, en mono | Linear ENG-123 [4] |
| Temps relatif | `à l'instant`, `4 min`, `2 h`, `3 j`, date absolue au-delà de 30 j ; date complète en info-bulle | Primer RelativeTime [25] |
| Durée | `53 s`, `2 min 13 s`, `1 h 04` | GitHub Actions [9] |
| Jetons | `812`, `42 k`, `1,2 M` | Zed, Copilot [22][17] |
| Diff | `+81 −3` (vrai signe moins) | GitHub, Zed [22] |
| Progression | quatre segments gris + l'étape en clair : `▪▪▪▫ Code 2/5` (`<Progression>`) | liste de cases Linear / Copilot [7][18] |

Le numéro d'un ticket est posé à sa création et ne change jamais ; le préfixe se dérive du nom du
projet à l'affichage. Pas de prose quand un chiffre suffit : « 3 t'attendent », pas « 3 tickets
ont besoin de ton attention » [12][28].

## Motifs

Composants réutilisables posés en vague 2 (vue d'un ticket).

**Progression** — `<Progression p={…} />` (`components/langage/progression.tsx`). Quatre
segments (entretien, plan, code, fini) puis le nom de l'étape en clair, en gris neutre : c'est le
travail de l'agent, pas ce que tu as à faire — ça, c'est l'`Etat` de gestion. Jamais un mot seul.

**En-tête de page d'objet** — façon PR GitHub / issue Linear : une ligne de 44 px (fermer,
identifiant mono, titre à 15 px tronqué, actions du moment à droite), puis une ligne de faits à
12 px (état, type, projet, branche copiable, progression, puis les **chiffres** : commits, `+N −M`,
durée, jetons, coût), séparés des faits par un filet vertical [9][22]. Le bouton primaire dit le
verbe (« Lancer ») et met le nom du workflow en secondaire.

**Bannière « t'attend »** — `<Banniere titre detail action />`. Une ligne ambre sobre de 40 px,
pleine largeur, sous l'en-tête, avec une seule action ; visible quel que soit l'onglet. C'est le
seul fond ambre de l'atelier, et il ne sert qu'à une question qui bloque un agent.

**Panneau de propriétés** — `<GroupeProprietes titre>` / `<Propriete nom mono>`, façon Linear :
libellé gris 12 px (92 px de large), valeur 13 px, lignes de 28 px, groupes séparés d'un filet,
mono pour chemins, branches et hashs. Il ne répète pas l'en-tête. Le bouton du panneau droit de la
barre du haut le replie.

**Ligne d'étape repliable** — la vue lisible d'une session, sur le modèle des étapes de GitHub
Actions [9] : une ligne de 32 px par étape — chevron, `IconeEtat`, nom en clair, nom technique en
mono gris, durée à droite. L'étape active ou qui t'attend est ouverte d'office, les autres
repliées ; un choix à la main l'emporte. Dedans, les sous-agents en lignes compactes (rôle, nom
mono, modèle, résumé : fichiers, tests, commit en mono ; jetons et durée à droite), dépliables vers
leurs actions ; questions, décisions, documents et commits en lignes sobres avec une icône Lucide.

**Copiable** — `<Copiable texte />` : un identifiant mono qu'un clic copie ; l'icône de copie
n'apparaît qu'au survol, « Copié » remplace le texte une seconde.

**Jauge de contexte** — `<JaugeContexte />` : `97 k / 200 k · 49 %` au-dessus d'une barre de
2 px, dans la barre des onglets de session ; le détail (socle, échange, libre, coût API) au clic.
Le chiffre passe à l'ambre au-delà des trois quarts : le résumé automatique approche.

**Onglets** — 36 px, un mot, le filet d'encre de 2 px sous l'actif ; une marque mono à droite du
mot (`Modifs +81 −3`), l'état d'une session par son `IconeEtat` seule (le mot en info-bulle).

## Rédaction

Casse de phrase, un verbe en tête des boutons, pas de point d'exclamation, pas de « je » pour
l'agent, des points de suspension pour ce qui ouvre une suite (« Supprimer… ») [28][32].

## Raccourcis

Composant : `<Raccourci touches="⌘K" />`. Un raccourci s'affiche à côté de l'action qu'il
déclenche — bouton, entrée de palette — pour qu'on l'apprenne en le voyant [14][34].

| Touches | Action |
|---|---|
| `⌘K` | palette : aller à un ticket (identifiant ou titre), nouveau ticket, thème, réglages |
| `⌘N` | nouveau ticket |
| `⌘,` | réglages |
| `⌘J` | basculer la session (vue d'un ticket) |
| `Échap` | fermer le ticket |

## Ce qui reste à reprendre

La vue d'un ticket est reprise (vague 2). Restent : les réglages et les connexions (gros titres, phrases d'accroche), l'onglet
Modifs qui ne montre que le non-commité (pas encore le diff de la branche ni ses commits).
