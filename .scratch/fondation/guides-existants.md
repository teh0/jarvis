# Guides d'architecture existants : quoi reprendre, quoi écrire

Recherche du 2026-11-02. Sources primaires lues (pages ou fichiers bruts), longueurs estimées à la lecture.

## 1. Ce qui existe

### Guides officiels par stack

| Source | Couvre | Longueur | Concret ? | Licence | Pour nous |
|---|---|---|---|---|---|
| [Flutter, guide d'architecture](https://docs.flutter.dev/app-architecture/guide) | MVVM : View, ViewModel, Repository, Service, use-case optionnel ; sens des dépendances ; « les repositories ne se connaissent pas » | ~2 000 mots, schémas, pas de code | Rôles très nets, tableau « qui fait quoi » | Texte CC BY 4.0, code BSD-3 (pied de page) | **Excellent**, c'est notre base Flutter |
| [Flutter, étude de cas compass_app](https://docs.flutter.dev/app-architecture/case-study) | Arborescence exacte : `ui/<feature>/{view_models,widgets}`, `domain/models`, `data/{repositories,services,model}`, `testing/fakes` | Moyenne | Arborescence + nommage + tests par fakes | Idem | **L'exemple de référence Flutter** tout trouvé |
| [Very Good Ventures, architecture en couches](https://verygood.ventures/blog/very-good-flutter-architecture) | 4 couches data / repository / bloc / présentation ; « la présentation n'appelle jamais la couche data » | ~3 500 mots | Arborescence par feature, exemples liés | Article de blog (droits réservés) | Variante BLoC, à lire, pas à copier |
| [Android, recommandations d'architecture](https://developer.android.com/topic/architecture/recommendations) | Règles en tableau, chacune avec une priorité (fortement recommandé / recommandé / optionnel), nommage (`Fake…`, `Default…`), tests (fakes plutôt que mocks) | ~1 page | Une règle = une ligne + un extrait | Doc Apache 2.0 ([licence](https://developer.android.com/license)) | **Meilleur format** à imiter : règles priorisées, courtes |
| [Next.js, structure de projet](https://nextjs.org/docs/app/getting-started/project-structure) | Conventions de fichiers, dossiers privés `_x`, groupes `(x)` ; se dit « unopinionated » | Longue | Aucune couche prescrite | — | Ne donne pas d'architecture : trou à combler |
| [Bulletproof React, structure](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md) | `app` / `features` / partagé ; flux unidirectionnel ; pas d'import entre features ; config ESLint fournie | ~145 lignes | Arborescence + règle ESLint prête | [MIT](https://raw.githubusercontent.com/alan2207/bulletproof-react/master/LICENSE) | **Bon modèle web** léger, copiable |
| [Feature-Sliced Design](https://feature-sliced.design/docs/get-started/overview) | 7 couches, slices, segments ; « un module n'importe que des couches strictement en dessous » ; pas d'import entre slices d'une même couche | Doc complète | Très normé | [MIT (dépôt de la doc)](https://github.com/feature-sliced/documentation) | Solide mais lourd pour un petit studio ; à garder en option web |
| [NestJS, modules](https://docs.nestjs.com/modules) | Modules par feature, providers encapsulés, exports explicites ; ne prescrit pas de couches domain/infra | Moyenne | Oui (code) | MIT (pied de page) | Frontière par module, à compléter par nos couches |

### Références d'architecture canoniques

| Source | Couvre | Licence | Pour nous |
|---|---|---|---|
| [Cockburn, hexagonal](https://alistair.cockburn.us/hexagonal-architecture/) | Ports, adapters, primaires (qui pilotent) / secondaires (pilotés), test sans UI ni base | « All Rights Reserved » | Citer et résumer, ne pas copier |
| [Graça, Explicit Architecture](https://herbertograca.com/2017/11/16/explicit-architecture-01-ddd-hexagonal-onion-clean-cqrs-how-i-put-it-all-together/) | Synthèse DDD + hexagonal + onion + clean + CQRS ; « les ports dans le cœur, les adapters dehors » ; découpe par composant | Pas de licence affichée | Meilleure carte mentale, trop longue (~17 min) pour une IA |
| [ddd-crew](https://github.com/ddd-crew) | Canevas d'agrégat ([9 rubriques : invariants, commandes, événements…](https://github.com/ddd-crew/aggregate-design-canvas)), canevas de bounded context, glossaire | CC BY-SA 4.0 | Rubriques réutilisables (attribution + partage à l'identique) ; formats visuels, pas de Markdown |
| [Bogard, vertical slices](https://www.jimmybogard.com/vertical-slice-architecture/) | « Minimiser le couplage entre tranches, le maximiser dans une tranche » | Droits réservés | L'idée tient en 3 lignes, à réécrire |
| [Jason Taylor](https://github.com/jasontaylordev/CleanArchitecture), [Ardalis](https://github.com/ardalis/CleanArchitecture) | Domain / Application / Infrastructure / Web, variante « min-clean » | MIT | .NET seulement ; utile pour les noms de couches et le gabarit minimal |

### Écrits pour des agents IA

| Source | Couvre | Longueur | Qualité pour une IA | Licence |
|---|---|---|---|---|
| [Flutter, skill officiel `flutter-apply-architecture-best-practices`](https://raw.githubusercontent.com/flutter/skills/main/skills/flutter-apply-architecture-best-practices/SKILL.md) | UI / logique / data, 4 exemples Dart (Service, Repository, ViewModel, View), déroulé en 8 étapes finissant par les tests | ~280 lignes | **Bonne** : concrète, ordonnée | [BSD-3](https://github.com/flutter/skills) |
| [VGV AI Flutter plugin, skill `layered-architecture`](https://raw.githubusercontent.com/VeryGoodOpenSource/vgv-ai-flutter-plugin/main/skills/layered-architecture/SKILL.md) | 4 couches en paquets, tableau des dépendances, placement des modèles, tableau de 8 anti-modèles | ~650 lignes | Très bonne mais longue | [MIT](https://raw.githubusercontent.com/VeryGoodOpenSource/vgv-ai-flutter-plugin/main/LICENSE) |
| [wshobson, `architecture-patterns`](https://raw.githubusercontent.com/wshobson/agents/main/plugins/backend-development/skills/architecture-patterns/SKILL.md) | Clean + hexagonal + DDD, anti-modèles en « symptôme → correction » | ~450 lignes | Bonne, exemples en Python | MIT ([dépôt](https://github.com/wshobson/agents)) |
| [Règles Flutter officielles (rules.md)](https://flutter.googlesource.com/mirrors/flutter/+show/HEAD/docs/rules/rules.md) | Style, SOLID, « par feature, chacune avec presentation/domain/data » | Long, généraliste | Moyenne pour l'architecture | BSD-3 (Flutter) |
| [awesome-cursorrules](https://github.com/PatrickJS/awesome-cursorrules) | Règles par stack (Flutter, Next.js, NestJS…) | ~120 lignes chacune | **Faible** : listes de « use proper… », [pas de sens des dépendances ni d'exemple](https://raw.githubusercontent.com/PatrickJS/awesome-cursorrules/main/rules/flutter-app-expert-cursorrules-prompt-file.mdc) | CC0 |
| [awesome-copilot](https://github.com/github/awesome-copilot) | Instructions, prompts, skills communautaires | Variable | Rien de dédié à nos architectures en page d'accueil | MIT |
| [AGENTS.md](https://agents.md/) | Format libre ; ne dit rien de l'architecture ni de la longueur | — | Contenant, pas contenu | — |

Repère de longueur côté Anthropic : [garder le corps d'un SKILL.md sous 500 lignes](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices), ne donner que ce que Claude ne sait pas, des exemples concrets plutôt qu'abstraits, un choix par défaut plutôt que plusieurs options, et les détails dans des fichiers à un niveau de profondeur.

### Outils qui lisent une architecture en config

| Stack | Outil | Format | Licence | État |
|---|---|---|---|---|
| TS / Next.js / Node | [dependency-cruiser](https://github.com/sverweij/dependency-cruiser/blob/main/doc/rules-reference.md) | JSON `forbidden` avec `from`/`to` en regex et groupes `$1` (ex. `no-inter-feature`) | MIT | Mûr, CLI + graphe |
| TS / Next.js / Node | [eslint-plugin-boundaries](https://github.com/javierbrea/eslint-plugin-boundaries) | `elements` typés + politiques `default: disallow`, `allow` | MIT | Mûr, [v7.x, ESLint 9, TypeScript](https://www.jsboundaries.dev/) ; erreur dans l'éditeur |
| Web FSD | [Steiger](https://github.com/feature-sliced/steiger) | Règles FSD prêtes (`no-higher-level-imports`, `no-cross-imports`, `public-api`) | MIT | Bêta |
| TS (tests) | [ArchUnitTS](https://github.com/LukasNiessen/ArchUnitTS) | Règles en code dans les tests (« presentation ne dépend pas de database ») | — | Actif |
| Dart / Flutter | [import_rules](https://pub.dev/packages/import_rules) | YAML `target` / `disallow` / `reason`, plugin de l'analyseur | MIT | 0.0.8, ~6 k téléchargements/semaine, Dart ≥ 3.10 |
| Dart / Flutter | [linesman](https://pub.dev/packages/linesman) | `linesman.yaml`, clé `layers` (n'importer que vers le bas), groupes, monorepo | Apache 2.0 | 0.3.x, très peu utilisé |
| Dart / Flutter | [import_guard_custom_lint](https://pub.dev/packages/import_guard_custom_lint), [dart_boundaries](https://pub.dev/packages/dart_boundaries) | custom_lint, règles deny par dossier | — | Jeunes |
| Python (pour mémoire) | [import-linter](https://github.com/seddonym/import-linter) | Contrats `layers`, `forbidden`, `independence` | BSD-2 | Mûr ; hors de nos stacks |

## 2. Réponses

### (1) À reprendre ou adapter tel quel

- **Flutter** : le [guide officiel](https://docs.flutter.dev/app-architecture/guide) + [compass_app](https://docs.flutter.dev/app-architecture/case-study) comme exemple de référence, et le [skill officiel](https://github.com/flutter/skills) (BSD-3) comme base de la traduction Flutter. Le tableau d'anti-modèles du [skill VGV](https://raw.githubusercontent.com/VeryGoodOpenSource/vgv-ai-flutter-plugin/main/skills/layered-architecture/SKILL.md) (MIT) pour la variante BLoC.
- **Web React/Next** : [Bulletproof React](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md) (MIT) comme guide « feature-first » web et sa règle ESLint ; [FSD](https://feature-sliced.design/docs/get-started/overview) (MIT) seulement si un projet le choisit.
- **Format** : le tableau de règles priorisées d'[Android](https://developer.android.com/topic/architecture/recommendations) (Apache 2.0) et ses conventions de nommage des faux (`Fake…`).
- **DDD** : les rubriques du [canevas d'agrégat](https://github.com/ddd-crew/aggregate-design-canvas) (CC BY-SA : citer, et partager à l'identique ce qu'on en dérive).

### (2) Les trous à écrire nous-mêmes

- **Un guide neutre et court par architecture** : rien ne combine couches, « quoi va où », une feature de bout en bout en pseudo-code, erreurs et tests par couche et erreurs à refuser en moins de 150 lignes. Les meilleurs (VGV, wshobson) font 450 à 650 lignes ; les collections de règles (awesome-cursorrules) sont courtes mais creuses.
- **Next.js** n'a pas d'architecture officielle ([« unopinionated »](https://nextjs.org/docs/app/getting-started/project-structure)) : où vont Server Actions, accès Supabase, validation : à trancher.
- **Node/NestJS** : NestJS donne des [modules, pas des couches](https://docs.nestjs.com/modules) ; la traduction hexagonale vers NestJS est à écrire.
- **Supabase / Firebase** comme adapters (RLS, Edge Functions, règles Firestore) : aucune source ne les place dans les couches.
- **Le lien guide → config d'outil** : aucun guide ne livre la config qui le fait respecter. C'est notre valeur ajoutée.
- Hexagonal, Explicit Architecture, vertical slices : sources sous droits réservés, à résumer avec lien, pas à copier.

### (3) Forme proposée pour un guide (≤ 150 lignes, plus une traduction ≤ 60 lignes par stack)

Inspirée du skill Flutter (exemples + déroulé), d'Android (règles priorisées), de VGV et wshobson (anti-modèles en tableau), et des règles d'Anthropic (concret, un défaut, détails à côté).

1. **Quand la choisir / quand ne pas** — 5 lignes.
2. **Couches et sens des dépendances** — schéma texte + une phrase par couche — 15 lignes.
3. **Quoi va où** — tableau « je dois écrire… → couche, dossier, nom » — 20 lignes.
4. **Nommage** — 6 à 8 conventions (`XRepository`, `FakeXRepository`, `XViewModel`…) — 10 lignes.
5. **Une feature de bout en bout** en pseudo-code, de l'entrée à la base et retour — 35 lignes.
6. **Erreurs par couche** (où on lève, où on convertit, ce que voit l'écran) — 10 lignes.
7. **Tests par couche** (quoi tester, avec des faux plutôt que des mocks) — 10 lignes.
8. **Erreurs à refuser** — tableau symptôme → correction, 6 à 8 lignes — 15 lignes.
9. **Règles vérifiées par l'outil** — renvoi vers la config de la stack — 5 lignes.

Fichiers à côté (un niveau) : `flutter.md`, `nextjs.md`, `node.md` (arborescence, correspondance des couches, config de l'outil, lien vers l'exemple réel).

### (4) Outil de contrôle par stack

- **Flutter / Dart** : [import_rules](https://pub.dev/packages/import_rules) (le plus utilisé, éditeur verrouillé, MIT) ; [linesman](https://pub.dev/packages/linesman) si on veut la clé `layers` et le monorepo. Les deux exigent Dart ≥ 3.10, donc des projets à jour.
- **Next.js / React** : [eslint-plugin-boundaries](https://www.jsboundaries.dev/) (erreur dans l'éditeur, que l'IA voit tout de suite), plus [Steiger](https://github.com/feature-sliced/steiger) seulement pour un projet FSD.
- **Node / NestJS** : [dependency-cruiser](https://github.com/sverweij/dependency-cruiser/blob/main/doc/rules-reference.md) en CI (règles `$1` contre les imports entre features, détection des cycles) ; il marche aussi pour Next.js.
- En complément, [ArchUnitTS](https://github.com/LukasNiessen/ArchUnitTS) si on veut ces règles dans les tests.
