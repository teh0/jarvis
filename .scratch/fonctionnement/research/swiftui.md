# Pack SwiftUI (iOS) — recherche, octobre 2026

## 1. L'architecture recommandée

**MVVM allégé, découpé par fonctionnalité.** Un écran qui a de la logique ou de l'asynchrone a un modèle d'écran `@Observable` (le « ViewModel »), possédé par la vue via `@State`. Un écran qui ne fait qu'afficher n'en a pas. Les accès au monde extérieur (réseau, stockage, horloge) sont des **clients** dans `Core`, injectés dans le modèle d'écran. Pourquoi :
- Apple ne parle jamais de « ViewModel ». Elle parle de « data model » `@Observable`, posé en `@State` puis passé par `@Environment` ou `@Bindable`, et elle justifie cette séparation par la testabilité ([Managing model data](https://developer.apple.com/documentation/swiftui/managing-model-data-in-your-app)). Un modèle d'écran `@Observable`, c'est exactement ça.
- Le courant « MV » ([Ricouard, *SwiftUI in 2025: Forget MVVM*](https://dimillian.medium.com/swiftui-in-2025-forget-mvvm-262ff2bbd2ed)) a raison sur un point : pas de ViewModel par réflexe. Mais il laisse des vues pleines de logique, ce que des agents testent et vérifient mal. Hacking with Swift garde MVVM pour la testabilité ([Hudson](https://www.hackingwithswift.com/books/ios-swiftui/introducing-mvvm-into-your-swiftui-project)).
- TCA (v1.26 en 2026, la v2 n'est pas sortie) est cohérent mais lourd : réducteurs, une dépendance forte, beaucoup de concepts. C'est trop pour une petite équipe. On reprend ses idées : dépendances contrôlées, navigation pilotée par l'état ([Point-Free, Modern SwiftUI](https://www.pointfree.co/blog/posts/97-modern-swiftui-dependencies)).

**Verdict :** MVVM reste une bonne pratique avec `@Observable`, à condition d'être *léger*. Ça veut dire : pas de protocole par ViewModel, pas de Combine, pas de Coordinator. Pour un studio où les agents écrivent le code, une règle uniforme et vérifiable vaut mieux que « ça dépend ».

## 2. Couches et règle de dépendance

**Léger** (une seule cible d'app, des dossiers) :
- `App` → `Features` → `Core`. Une flèche ne remonte jamais.
- `Features/X` n'importe jamais `Features/Y`. La navigation entre écrans passe par `App`, qui assemble les routes.
- `Core` n'importe ni `SwiftUI` ni `SwiftData`, à l'exception de `Core/Persistence`.
- Les vues n'appellent jamais `URLSession` ni le `ModelContext` directement : elles passent par le modèle d'écran ou par `@Query`.

**Complet** : on ajoute un **package Swift local** qui contient une cible par feature plus `Core`, `DesignSystem` et `Networking`. Le compilateur refuse alors tout import qui n'est pas déclaré dans `Package.swift`. On découpe aussi `Core` en `Domain` (modèles purs) et en clients.

## 3. Squelette

```
MonApp/
├── MonApp.xcodeproj            # ou Project.swift (Tuist) au degré complet
├── App/                        # @main, composition des dépendances, routes NavigationStack
│   ├── MonAppApp.swift
│   └── AppRouter.swift
├── Packages/AppKit/            # degré complet : un package local
│   ├── Package.swift
│   └── Sources/
│       ├── Core/               # modèles, clients (protocoles + live), sans SwiftUI
│       ├── DesignSystem/       # composants visuels, couleurs, typographie
│       ├── FeatureProfil/      # ProfilView.swift, ProfilModel.swift
│       └── FeatureCommandes/
└── Tests/                      # Swift Testing, une suite par feature
```
Au degré léger, on garde la même arborescence en dossiers dans la cible d'app (`Features/`, `Core/`, `DesignSystem/`), sans package.

## 4. Choix techniques, une ligne chacun

- **État** : `@Observable` + `@State` pour la possession, `@Bindable` pour les liaisons. `ObservableObject` est interdit : c'est l'ancien modèle, et il redessine trop.
- **Concurrence** : Swift 6, isolation `MainActor` par défaut dans la cible d'app (c'est le défaut des projets Xcode 26), `@concurrent` pour sortir du thread principal ([Donny Wals](https://www.donnywals.com/should-you-opt-in-to-swift-6-2s-main-actor-isolation/)). Dans le package Networking : pas d'isolation par défaut.
- **Injection** : par l'`init` du modèle d'écran (protocole + implémentation live). C'est simple, ça se teste sans bibliothèque. Ajouter `swift-dependencies` de Point-Free seulement au degré complet.
- **Navigation** : `NavigationStack(path:)` avec une enum `Route: Hashable` par app, possédée par `App`. C'est déclaratif, et ça rend les liens profonds testables.
- **Réseau** : `URLSession` + `async/await` + `Codable` derrière un client protocole. Pas d'Alamofire : rien ne le justifie aujourd'hui.
- **Persistance** : SwiftData si les données sont locales et simples. Dans ce cas, `@Query` dans la vue est permis (Hudson le note : SwiftData se marie mal avec MVVM). Si les données viennent d'un serveur, on passe par un client et un cache simple.

## 5. Vérifier les frontières en CI

1. **Modules SPM (degré complet), la protection la plus forte.** Le compilateur refuse un import qui n'est pas déclaré :
```swift
.target(name: "FeatureProfil", dependencies: ["Core", "DesignSystem"]),
.target(name: "Core", swiftSettings: [.defaultIsolation(nil)]),
```
En CI, `swift build --explicit-target-dependency-import-check=error` attrape les imports transitifs implicites ([forum Swift](https://forums.swift.org/t/should-swiftpm-diagnose-missing-dependencies/70926)). Attention : ce flag a des ratés avec les macros précompilées.

2. **SwiftLint `custom_rules` (degré léger)**, des expressions régulières sur les chemins :
```yaml
custom_rules:
  core_sans_ui:
    included: "Core/.*\\.swift"
    excluded: "Core/Persistence/.*"
    regex: "^import (SwiftUI|SwiftData|UIKit)"
    message: "Core ne dépend pas de l'interface."
    severity: error
  vue_sans_reseau:
    included: "Features/.*View\\.swift"
    regex: "URLSession|ModelContext\\("
    severity: error
  pas_d_observableobject:
    regex: "ObservableObject|@Published"
    severity: error
```
Feature vers feature : au degré léger, ces imports ne sont pas visibles (une seule cible), donc c'est un script `grep` sur les noms de types d'une autre feature. C'est une vraie raison de passer au package.

3. **Tuist** (si le projet est généré) : `tuist inspect dependencies --only implicit` sort en erreur sur les imports implicites ([doc Tuist](https://tuist.dev/en/docs/guides/features/projects/inspect/implicit-dependencies)). Il ne voit pas les imports conditionnels.

4. **Periphery** : il détecte le code mort, pas les frontières. Utile en complément, hors du gate.

## 6. Tests

- **Swift Testing** (`@Test`, `#expect`) pour tout le nouveau code. XCTest seulement pour les tests UI (`XCUIApplication`) et les tests de performance, que Swift Testing ne couvre pas ([migration Apple](https://developer.apple.com/documentation/testing/migratingfromxctest)).
- **Modèle d'écran** : c'est la cible principale. On injecte des clients factices et on vérifie les transitions d'état après les appels `async`.
- **Core** : des tests purs (décodage, règles métier).
- **Clients live** : quelques tests avec `URLProtocol` stubé.
- **Vues** : pas de test unitaire. Des previews avec des clients factices, et un test UI pour chaque parcours critique.

## 7. Ce qu'on reprend et ce qu'on laisse

| Source | On reprend | On laisse | Pourquoi |
|---|---|---|---|
| Apple (Observation, SwiftData) | `@Observable`, `@State`/`@Environment`/`@Bindable`, `@Query` | — | C'est la référence, et elle évite les redessins inutiles |
| Hacking with Swift | ViewModel `@Observable` par écran, nommé court | Les ViewModels avec SwiftData | Testabilité ; l'auteur dit lui-même que SwiftData se marie mal avec MVVM |
| Ricouard / courant « MV » | Pas de ViewModel pour les vues simples | « Jamais de ViewModel » | Les agents ont besoin d'un endroit testable et uniforme |
| Point-Free / TCA | Dépendances contrôlées, navigation par l'état | Réducteurs, Store, TCA entier | Trop de concepts pour une petite équipe |
| Donny Wals (concurrence) | `MainActor` par défaut dans l'app | — | Moins de pièges de concurrence |
| Tuist | Vérification des imports implicites | Imposer Tuist au degré léger | Un outil de plus à maintenir |

## 8. Questions ouvertes pour le studio

1. Le degré léger se contente-t-il de SwiftLint + `grep`, ou le package local est-il imposé dès le premier jour ? Le package est la seule frontière vraiment garantie, et il coûte peu.
2. Pour les données : SwiftData par défaut (local d'abord), ou un serveur par défaut ? Cela décide si `@Query` est permis dans les vues.
3. Faut-il adopter `swift-dependencies` partout, pour avoir une seule façon d'injecter, ou s'en tenir à l'injection par `init` ?
