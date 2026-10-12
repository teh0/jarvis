# Pack Flutter : recherche (octobre 2026)

## 1. L'architecture recommandée

**Le guide officiel Flutter (MVVM en deux couches + domaine optionnel), découpé par feature, avec Riverpod 3 comme gestion d'état et injection de dépendances.** Le guide officiel ([guide](https://docs.flutter.dev/app-architecture/guide), [recommandations](https://docs.flutter.dev/app-architecture/recommendations)) est aujourd'hui la référence commune. Il range ses conseils en trois niveaux : *Strongly recommend*, *Recommend* et *Conditional*. Il impose une couche UI (View + ViewModel, en 1-pour-1) et une couche données (Repository + Service), avec un flux de données à sens unique. Il rend la couche domaine (use-cases) **conditionnelle**, avec cette phrase : « in most apps they add unnecessary overhead ». C'est exactement la « clean simplifiée » que vise le studio. VGV ([layered architecture](https://engineering.verygood.ventures/architecture/architecture)), Bloc ([architecture](https://bloclibrary.dev/architecture/)) et Code with Andrea ([Riverpod architecture](https://codewithandrea.com/articles/flutter-app-architecture-riverpod-introduction/)) disent la même chose avec d'autres mots : données → repository → logique → UI, et chaque couche ne voit que celle du dessous. On garde le vocabulaire officiel parce que c'est celui que les agents IA connaissent le mieux. Seule la mécanique d'état change (voir §4).

## 2. Couches et règle de dépendance

**Degré léger** (par défaut) :

| Couche | Contenu | Peut importer |
|---|---|---|
| `presentation` | écrans/widgets (View) et ViewModels (Notifier Riverpod) | `domain`, les repositories de `data`, `core` |
| `data` | `repositories` (source de vérité, état partagé de session) et `services` (wrappers API/SDK, sans état) | `domain`, `core` |
| `domain` | modèles immuables (freezed) | rien d'autre que `core/utils` |

Ce qui est interdit :
- une View qui importe un service, `dio`/`http` ou un SDK Firebase ;
- un repository qui importe un autre repository (règle officielle, reprise par VGV) ;
- `data` ou `domain` qui importent Flutter ou `presentation` ;
- une feature qui importe une autre feature (ce qui est partagé va dans `core/`).

**Degré complet**, à ajouter seulement quand le besoin apparaît :
- `domain/use_cases`, quand une logique fusionne plusieurs repositories ou se répète entre ViewModels (critère officiel) ;
- des modèles API (DTO) séparés des modèles domaine (« Conditional — large apps ») ;
- des repositories abstraits avec une implémentation par environnement ;
- les couches data/repository extraites en packages `packages/` (le modèle VGV), ce qui permet de vérifier les frontières dès le `pubspec`.

## 3. Squelette (feature-first)

On découpe par feature parce que tout ce qu'un agent touche pour un ticket se trouve dans un seul dossier, et qu'on supprime une feature en supprimant un dossier ([Andrea](https://codewithandrea.com/articles/flutter-project-structure/)). Une feature est une capacité fonctionnelle (auth, panier), pas un écran. Compass, lui, découpe l'UI par feature et les données par type, parce que ses repositories sont partagés. Chez nous, un repository partagé descend dans `core/data`.

```
lib/
├── main.dart                  # main_dev.dart / main_prod.dart si flavors
├── app.dart                   # MaterialApp.router + ProviderScope
├── core/
│   ├── data/                  # repositories/services partagés (auth, api_client)
│   ├── domain/                # modèles partagés (User…)
│   ├── ui/                    # thème, widgets communs
│   ├── routing/router.dart    # go_router
│   └── utils/                 # Result, extensions
└── features/
    └── cart/
        ├── presentation/      # cart_screen.dart, cart_view_model.dart
        ├── domain/            # cart_item.dart (freezed)
        └── data/              # cart_repository.dart, cart_service.dart
test/                          # miroir de lib/
testing/fakes/                 # fakes réutilisables (repositories, services)
```

## 4. Choix techniques

- **État : Riverpod 3** (`Notifier`/`AsyncNotifier` comme ViewModel). Il vérifie les dépendances à la compilation, alors que Provider ne les découvre qu'à l'exécution (ProviderNotFoundException). Il se teste sans BuildContext (`ProviderContainer.test`, overrides) et `AsyncValue` donne chargement/erreur/donnée sans code à la main ([nouveautés 3.0](https://riverpod.dev/docs/whats_new)). Bloc reste solide mais plus verbeux, et c'est le choix de VGV pour les grosses équipes. ChangeNotifier + provider est l'exemple officiel, mais le guide lui-même classe ce choix « Conditional ».
- **Syntaxe Riverpod : sans génération de code au degré léger.** On évite build_runner et on interdit les APIs expérimentales (mutations, persistance hors ligne). Les agents mélangent souvent les syntaxes 2.x et 3.x : `riverpod_lint` les recadre.
- **Injection de dépendances : les providers Riverpod eux-mêmes.** Un provider par service ou repository, que l'on surcharge dans les tests. On n'ajoute ni get_it ni provider.
- **Navigation : go_router**, « preferred way to write 90% of Flutter applications » (recommandation officielle).
- **Accès aux données : Repository → Service.** Les modèles sont immuables avec `freezed` + `json_serializable` (classé *Strongly recommend* pour l'immuabilité). Les erreurs remontent dans un `Result` (repris de Compass) plutôt que par des exceptions qui traversent les couches.

## 5. Vérifier les imports en CI

Depuis Dart 3.10 / Flutter 3.38, les plugins d'analyse passent par le système officiel `analysis_server_plugin` et tournent dans `flutter analyze` ([doc Dart](https://dart.dev/tools/analyzer-plugins)). **custom_lint est archivé depuis le 24 mars 2026** ([dépôt](https://github.com/invertase/dart_custom_lint)) : on l'écarte. La règle `avoid-banned-imports` de DCM fait le travail, mais elle est payante (Pro+).

**Outil retenu : [import_lint](https://pub.dev/packages/import_lint)** (v2, analysis_server_plugin, `severity: error` fait sortir la commande avec le code 1).

```yaml
# analysis_options.yaml
include: package:very_good_analysis/analysis_options.yaml
plugins:
  import_lint: ^2.0.0
  riverpod_lint: ^3.1.0
import_lint:
  severity: error
  rules:
    domain_pure:
      target: "package:app/**/domain/**"
      from: "package:flutter/**"
      except: []
    data_no_ui:
      target: "package:app/**/data/**"
      from: "package:app/**/presentation/**"
      except: []
    ui_no_services:
      target: "package:app/**/presentation/**"
      from: "package:app/**/data/**/*_service.dart"
      except: []
    ui_no_http:
      target: "package:app/**/presentation/**"
      from: "package:dio/**"
      except: []
```

CI : `flutter analyze --fatal-infos && dart run import_lint`.

**Limite :** des globs ne savent pas dire « une feature n'importe pas une *autre* feature ». Pour cette règle et pour « pas de repository vers repository », on ajoute un test d'architecture : `test/architecture_test.dart` lit les `import` de `lib/` et échoue sur une violation (environ 30 lignes de Dart, sans dépendance). Il tourne avec `flutter test` et ne dépend d'aucun plugin tiers. **À vérifier avant de figer le pack :** la syntaxe exacte de `severity` et la prise en charge de `**` dans import_lint, sur un projet réel.

## 6. Tests

- `test/` reproduit `lib/` ; les fakes partagés vont dans `testing/fakes/` (convention Compass).
- **Services** : tests unitaires avec un client HTTP simulé.
- **Repositories** : tests unitaires contre un service *fake* (cache, transformation des données, `Result`).
- **ViewModels** : tests unitaires via `ProviderContainer.test` avec des repositories fake surchargés. C'est la priorité, car c'est là que vit la logique.
- **Views** : widget tests (affichage selon l'état, navigation). Pas de logique à tester dans un widget.
- Les recommandations officielles insistent sur les **fakes plutôt que les mocks**. Quelques tests d'intégration (`integration_test/`) couvrent seulement les parcours critiques.

## 7. Ce qu'on reprend, ce qu'on laisse

| Source | On reprend | On laisse | Pourquoi |
|---|---|---|---|
| [Guide officiel Flutter](https://docs.flutter.dev/app-architecture/recommendations) + Compass | couches UI/data, MVVM, repository/service, domaine conditionnel, go_router, freezed, `Result`, fakes, `testing/` | ChangeNotifier + provider, Commands, données rangées par type | vocabulaire de référence connu des agents ; Riverpod fait le même travail sans erreurs à l'exécution |
| [VGV](https://engineering.verygood.ventures/architecture/architecture) / very_good_core | `very_good_analysis`, « pas de repository vers repository », « chaque couche ne voit que celle du dessous » | Bloc, packages séparés par couche (gardés pour le degré complet) | trop lourd pour une petite équipe au degré léger |
| [Bloc](https://bloclibrary.dev/architecture/) | « aucun bloc ne connaît un autre bloc », transposé aux ViewModels | events/states verbeux | plus de code pour le même résultat |
| [Code with Andrea](https://codewithandrea.com/articles/flutter-project-structure/) | feature-first, définition d'une feature, AsyncNotifier comme contrôleur | couche « application » systématique | c'est la couche domaine conditionnelle, sous un autre nom |
| [Riverpod 3](https://riverpod.dev/docs/whats_new) | Notifier/AsyncNotifier, overrides en test, riverpod_lint | génération de code, mutations, persistance hors ligne | build_runner en moins ; APIs expérimentales instables |
| [import_lint](https://pub.dev/packages/import_lint) + test d'architecture | vérification en CI | custom_lint (archivé), DCM (payant) | gratuit, sur le système officiel |

## 8. Questions ouvertes pour le studio

1. **Riverpod ou l'exemple officiel (ChangeNotifier + provider) ?** Riverpod est plus sûr et plus simple à tester, mais il ajoute une dépendance tierce qui change vite (passage 2.x → 3.x). La version officielle n'ajoute aucune dépendance, mais casse plus souvent à l'exécution.
2. **Génération de code (freezed, riverpod_generator) : oui ou non ?** freezed vaut presque toujours la peine. riverpod_generator est optionnel. L'un comme l'autre ajoute `build_runner` dans la boucle de chaque agent.
3. **Interdire strictement les imports entre features** (tout ce qui est partagé descend dans `core/`) ou autoriser l'import du `domain` d'une autre feature ? La règle stricte se vérifie en une ligne, mais `core/` grossit.
