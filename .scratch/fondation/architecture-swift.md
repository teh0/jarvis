# L'architecture Swift

Pour une app iOS native en Swift et SwiftUI. Deux étages : un paquet de domaine sans UI, une app
qui affiche et branche le système. Le code concret se lit dans la doc d'Apple ; la correspondance
couches → dossiers est dans `architecture.yaml` du projet.

## 1. Quand la choisir

- Une app iOS native (iPhone, iPad, montre, widgets), surtout hors ligne ou très liée au système
  (audio, HealthKit, Live Activity, widgets).
- Pas pour une app Flutter ou web : « L'architecture du studio ».
- Une app qui vit d'un backend distant garde cette forme ; le client du backend est un service
  de l'app derrière un protocole, comme RevenueCat.

## 2. Couches et sens des dépendances

```
  app (vues, modèles d'écran)  ──►  Kit (domaine + persistance)
        │                               ▲
        └──►  services (adaptateurs) ───┘     widgets, montre ──► Kit
```

- **Kit** : un paquet Swift local. Le domaine en valeurs (`struct`, `enum`, `Sendable`) et ses
  règles ; il n'importe que Foundation. Un sous-dossier `Persistence/` seul a le droit d'importer
  SwiftData : ses classes `@Model` se convertissent depuis et vers les valeurs du domaine.
- **App, features** : par feature, une vue SwiftUI et son modèle d'écran `@Observable`. Pas de
  règle métier : il appelle le Kit.
- **App, services** : un adaptateur par système ou fournisseur (son, voix, vibration, HealthKit,
  achats, réseau), chacun derrière un protocole, avec son faux.
- **App, composition** : le point d'entrée crée le `ModelContainer` et les services réels, et les
  passe aux modèles d'écran.
- Le sens est garanti par le compilateur (le Kit ne voit pas l'app) et par un test d'imports.

## 3. Quoi va où

| Je dois écrire…                                     | Où               | Nom                          |
|-----------------------------------------------------|------------------|------------------------------|
| une notion du métier                                | Kit/<Domaine>    | `Workout` (mot du glossaire) |
| une règle, un calcul, une limite                    | Kit/<Domaine>    | méthode de la valeur, ou type dédié |
| ce qui est stocké                                   | Kit/Persistence  | `SavedWorkout` (`@Model`)    |
| une version du schéma, une migration                | Kit/Persistence  | `SchemaV2`, `<App>MigrationPlan` |
| un écran                                            | App/Features/<F> | `XView`                      |
| l'état et les actions d'un écran                    | App/Features/<F> | `XModel` (`@Observable`)     |
| une liste lue en base                               | la vue           | `@Query`                     |
| une écriture en base                                | App/Services     | `XStore` (protocole) + `ModelContextXStore` |
| un accès au système ou à un fournisseur             | App/Services     | `Announcer` + `SystemAnnouncer` |
| un faux                                             | à côté du protocole | `FakeXStore`, `FakeAnnouncer` |

## 4. Nommage

- Les mots du glossaire, en anglais, quel que soit le texte français de l'écran.
- `XView` pour une vue, `XModel` pour son modèle d'écran, sans suffixe `ViewModel`.
- Un protocole porte le rôle (`HistoryStore`, `Purchases`) ; l'implémentation dit son moyen
  (`ModelContextHistoryStore`, `RevenueCatPurchases`) ; le faux, `Fake` + le rôle.
- Ce dont l'app a besoin dans le Kit est `public` ; le reste reste `internal`.
- Les erreurs : un `enum XError: Error` par domaine qui peut refuser.

## 5. Une feature de bout en bout : enregistrer une séance sous un nom

```
// Kit/Subscription : la règle, pure
struct FreeLimits
  fonction canSave(savedCount, isPlus) -> booléen
    retourner isPlus ou savedCount < 3
enum SaveError : Error { blankName, limitReached, notSaved }

// Kit/Persistence : ce qui est stocké
@Model classe SavedWorkout { name, createdAt, steps… }
  init(name, workout: Workout, createdAt)
  var workout : Workout                     // retour vers la valeur

// App/Services : l'écriture, derrière un protocole
protocole WorkoutStore
  fonction count() -> entier
  fonction save(name, workout) lève
structure ModelContextWorkoutStore : WorkoutStore
  fonction save(name, workout)
    saved <- SavedWorkout(name, workout, maintenant)
    context.insert(saved)
    essayer context.save()
    attraper e : context.delete(saved) ; relancer e   // jamais recréer la base

// App/Features/Configuration : le modèle d'écran
@Observable classe ConfigurationModel(store: WorkoutStore, purchases: Purchases)
  var error : SaveError?
  fonction save(as name)
    name <- trim(name)
    si name vide : error <- .blankName ; retourner
    si non FreeLimits.canSave(store.count(), purchases.isPlus) : error <- .limitReached ; retourner
    essayer store.save(name, workout)
    attraper e : journaliser(e) ; error <- .notSaved     // alerte, texte du catalogue

// App/Features/Configuration : la vue
ConfigurationView : bouton « Enregistrer » -> model.save(as: saisie)
  si model.error == .limitReached : présenter le paywall
```

## 6. Erreurs par couche

| Couche          | Ce qu'elle fait                                                              |
|-----------------|-------------------------------------------------------------------------------|
| Kit, domaine    | renvoie une valeur, un optionnel ou lève son `XError` ; ne journalise pas     |
| Kit, persistance| lève ; ne recrée jamais un magasin qui échoue (les données de l'utilisateur n'existent que là) |
| services        | attrape l'erreur du système ou du fournisseur, journalise (`Logger`), annule ce qui est à moitié écrit, relance ou rend un état neutre |
| modèle d'écran  | seul endroit qui décide de ce que voit l'utilisateur : un état d'erreur, une alerte, un texte du catalogue |

## 7. Tests par couche

- **Kit** : Swift Testing, sur le Mac, en secondes. Une horloge injectée, un `ModelContainer` en
  mémoire, ni réseau, ni disque hors dossier temporaire, ni temps réel. Un dossier de tests par
  domaine, mêmes noms que les sources.
- **Migrations** : chaque version du schéma a un test qui ouvre un magasin de la version d'avant
  et retrouve ses données.
- **Modèles d'écran** : avec les faux des services et une horloge manuelle.
- **Architecture** : un test lit les `import` du Kit et échoue hors de la liste permise.
- Un bug de calcul se corrige dans le Kit, test rouge d'abord, jamais dans une vue.

## 8. Erreurs à refuser

| Symptôme                                                    | Correction                                         |
|-------------------------------------------------------------|----------------------------------------------------|
| `import SwiftUI` / `UIKit` / un SDK dans le Kit             | la règle reste au Kit, l'accès au système va dans un service |
| une classe `@Model` utilisée comme valeur du domaine        | une `struct` du domaine, convertie dans `Persistence/` |
| un modèle d'écran qui reçoit un `ModelContext` pour écrire  | passer par un `XStore` en protocole                |
| un compteur qui avance à chaque tick de `Timer`             | dériver l'état d'un instant de départ et de l'horloge |
| un effet (son, écriture) déclenché depuis le rendu d'une vue | le déclencher depuis le modèle, une fois           |
| un `@Model` modifié sans nouvelle version du schéma         | `SchemaVn+1` et une étape de migration testée      |
| un appel au fournisseur sans protocole                      | protocole + faux dans `Services/`                  |
| une bibliothèque d'architecture tierce (TCA, RxSwift…)      | SwiftUI, Observation et SwiftData suffisent        |

## 9. Règles vérifiées par l'outil

Le compilateur garde la frontière Kit → app. Les imports permis du Kit sont écrits dans
`architecture.yaml` et vérifiés par un test d'architecture du paquet, lancé par `swift test` ; le
format est vérifié par `swift-format` et sa configuration à la racine.

## En quoi elle diffère de l'architecture du studio

- **Pas de cas d'usage en classe** : la règle est une méthode d'une valeur du Kit, le modèle
  d'écran orchestre. Le domaine en valeurs suffit hors ligne, sans transaction ni réseau.
- **Pas de dépôt en lecture** : `@Query` lie la vue au magasin, c'est le dessin d'Apple ; le
  contourner coûte la mise à jour automatique. Les écritures, elles, passent par un `XStore`.
- **Frontière par module Swift** plutôt que par dossiers : le compilateur la tient seul.
- **Le temps est une donnée** : horloge injectée, état dérivé d'instants, pour le fond et la relance.

---

## Choix faits (hors des 150 lignes)

- **Écriture par protocole `XStore`** : `HistoryStore` le fait déjà ; `ConfigurationModel.save(as:in:)`
  reçoit un `ModelContext`, écarté.
- **Lecture par `@Query` dans la vue** : forme de Ritmo et d'Apple, gardée.
- **Imports du Kit** : `.jarvis/architecture.md` dit « Foundation et SwiftData », `RitmoKit/AGENTS.md`
  et `ImportRuleTests` disent « Foundation et Observation, SwiftData dans Persistence ». On garde
  le test (il est la vérité vérifiée) : Foundation partout, SwiftData seulement dans `Persistence/`.
- **`XModel` plutôt que `XViewModel`** : nommage de Ritmo et de SwiftUI avec Observation.
- **`SaveError` et `FreeLimits`** sont inventés pour l'exemple : `Subscription/` n'a encore que son
  README chez Ritmo, et les erreurs y sont rares (persistance seulement).
