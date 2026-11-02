# L'architecture native

Pour une app native, très liée au système de l'appareil. Deux étages : un module de domaine sans
affichage, une app qui affiche et branche le système. Ce guide ne parle que de pratique de code :
la façon de l'écrire se lit dans la doc officielle de la plateforme du moment, et chaque projet
garde la correspondance couches → dossiers dans son `architecture.yaml`.

## 1. Quand la choisir

- Une app native (téléphone, tablette, montre, widgets), surtout hors ligne ou très liée au
  système (son, capteurs, santé, notifications riches, widgets).
- Pas pour une app multiplateforme ou un front web : « L'architecture du studio ».
- Une app qui vit d'un backend distant garde cette forme ; le client du backend est un service
  de l'app derrière une interface, comme tout fournisseur.

## 2. Couches et sens des dépendances

```
  app (vues, modèles d'écran)  ──►  module de domaine (+ stockage)
        │                                   ▲
        └──►  services (adaptateurs) ───────┘     widgets, montre ──► module de domaine
```

- **Module de domaine** : un module à part. Le domaine en valeurs (structures et énumérations
  immuables) et ses règles ; il n'importe que la bibliothèque de base du langage. Un sous-dossier
  de stockage seul a le droit d'importer la bibliothèque de stockage : ses objets stockés se
  convertissent depuis et vers les valeurs du domaine.
- **App, fonctionnalités** : par fonctionnalité, une vue et son modèle d'écran observable. Pas de
  règle métier : il appelle le module de domaine.
- **App, services** : un adaptateur par système ou fournisseur (son, voix, vibration, santé,
  achats, réseau), chacun derrière une interface, avec son faux.
- **App, composition** : le point d'entrée crée le stockage et les services réels, et les passe
  aux modèles d'écran.
- Le sens est garanti par la frontière de module (le domaine ne voit pas l'app) et par un test d'imports.

## 3. Quoi va où

| Je dois écrire…                                     | Où                   | Nom                          |
|-----------------------------------------------------|----------------------|------------------------------|
| une notion du métier                                | domaine/<Domaine>    | `Workout` (mot du glossaire) |
| une règle, un calcul, une limite                    | domaine/<Domaine>    | méthode de la valeur, ou type dédié |
| ce qui est stocké                                   | domaine/stockage     | `SavedWorkout`               |
| une version du stockage, une migration              | domaine/stockage     | `SchemaV2`, `MigrationPlan`  |
| un écran                                            | app/<Fonctionnalité> | `XView`                      |
| l'état et les actions d'un écran                    | app/<Fonctionnalité> | `XModel`                     |
| une liste lue dans le stockage                      | la vue               | une lecture liée à la vue    |
| une écriture dans le stockage                       | app/services         | `XStore` (interface) + son implémentation |
| un accès au système ou à un fournisseur             | app/services         | `Announcer` + `SystemAnnouncer` |
| un faux                                             | à côté de l'interface | `FakeXStore`, `FakeAnnouncer` |

## 4. Nommage

- Les mots du glossaire, en anglais, quel que soit le texte de l'écran.
- `XView` pour une vue, `XModel` pour son modèle d'écran.
- Une interface porte le rôle (`HistoryStore`, `Purchases`) ; l'implémentation dit son moyen
  (`LocalHistoryStore`, `StorePurchases`) ; le faux, `Fake` + le rôle.
- Ce dont l'app a besoin dans le module de domaine est public ; le reste reste interne.
- Les erreurs : une énumération `XError` par domaine qui peut refuser.

## 5. Une fonctionnalité de bout en bout : enregistrer une séance sous un nom

```
// domaine/abonnement : la règle, pure
structure FreeLimits
  fonction canSave(savedCount, isPlus) -> booléen
    retourner isPlus ou savedCount < 3
énumération SaveError { blankName, limitReached, notSaved }

// domaine/stockage : ce qui est stocké
objet stocké SavedWorkout { name, createdAt, steps… }
  créer(name, workout: Workout, createdAt)
  workout : Workout                         // retour vers la valeur

// app/services : l'écriture, derrière une interface
interface WorkoutStore
  fonction count() -> entier
  fonction save(name, workout) lève
structure LocalWorkoutStore(stockage) implémente WorkoutStore
  fonction save(name, workout)
    saved <- SavedWorkout(name, workout, maintenant)
    stockage.insérer(saved)
    essayer stockage.enregistrer()
    attraper e : stockage.retirer(saved) ; relancer e   // jamais recréer le stockage

// app/configuration : le modèle d'écran
classe ConfigurationModel(store: WorkoutStore, purchases: Purchases)
  error : SaveError?
  fonction save(as name)
    name <- trim(name)
    si name vide : error <- blankName ; retourner
    si non FreeLimits.canSave(store.count(), purchases.isPlus) : error <- limitReached ; retourner
    essayer store.save(name, workout)
    attraper e : journaliser(e) ; error <- notSaved     // alerte, texte du catalogue

// app/configuration : la vue
ConfigurationView : bouton « Enregistrer » -> model.save(as: saisie)
  si model.error == limitReached : présenter l'offre payante
```

## 6. Erreurs par couche

| Couche              | Ce qu'elle fait                                                              |
|---------------------|-------------------------------------------------------------------------------|
| domaine             | renvoie une valeur, une absence ou lève son `XError` ; ne journalise pas      |
| domaine, stockage   | lève ; ne recrée jamais un stockage qui échoue (les données de l'utilisateur n'existent que là) |
| services            | attrape l'erreur du système ou du fournisseur, journalise, annule ce qui est à moitié écrit, relance ou rend un état neutre |
| modèle d'écran      | seul endroit qui décide de ce que voit l'utilisateur : un état d'erreur, une alerte, un texte du catalogue |

## 7. Tests par couche

- **Domaine** : sur la machine de dev, en secondes. Une horloge injectée, un stockage en mémoire,
  ni réseau, ni disque hors dossier temporaire, ni temps réel. Un dossier de tests par domaine,
  mêmes noms que les sources.
- **Migrations** : chaque version du stockage a un test qui ouvre un stockage de la version
  d'avant et retrouve ses données.
- **Modèles d'écran** : avec les faux des services et une horloge manuelle.
- **Architecture** : un test lit les imports du module de domaine et échoue hors de la liste permise.
- Un bug de calcul se corrige dans le domaine, test rouge d'abord, jamais dans une vue.

## 8. Erreurs à refuser

| Symptôme                                                    | Correction                                         |
|-------------------------------------------------------------|----------------------------------------------------|
| une bibliothèque d'affichage ou un kit tiers importé dans le domaine | la règle reste au domaine, l'accès au système va dans un service |
| un objet stocké utilisé comme valeur du domaine             | une valeur du domaine, convertie dans le stockage  |
| un modèle d'écran qui reçoit le stockage pour écrire        | passer par un `XStore` en interface                |
| un compteur qui avance à chaque tic d'un minuteur           | dériver l'état d'un instant de départ et de l'horloge |
| un effet (son, écriture) déclenché depuis l'affichage d'une vue | le déclencher depuis le modèle, une fois        |
| un objet stocké modifié sans nouvelle version du stockage   | une version de plus et une étape de migration testée |
| un appel au fournisseur sans interface                      | interface + faux dans les services                 |
| une bibliothèque d'architecture tierce par-dessus la plateforme | les outils de la plateforme suffisent          |

## 9. Règles vérifiées par l'outil

La frontière de module garde le sens domaine → app. Les imports permis du module de domaine sont
écrits dans `architecture.yaml` et vérifiés par un test d'architecture du module ; le format est
vérifié par l'outil de format de la plateforme, choisi d'après sa doc du moment.

## En quoi elle diffère de l'architecture du studio

- **Pas de cas d'usage en classe** : la règle est une méthode d'une valeur du domaine, le modèle
  d'écran orchestre. Le domaine en valeurs suffit hors ligne, sans transaction ni réseau.
- **Pas de dépôt en lecture** : une lecture liée à la vue suit le stockage d'elle-même, c'est le
  dessin des plateformes natives ; la contourner coûte la mise à jour automatique. Les écritures,
  elles, passent par un `XStore`.
- **Frontière par module** plutôt que par dossiers : la compilation la tient seule.
- **Le temps est une donnée** : horloge injectée, état dérivé d'instants, pour le fond et la relance.

---

## Choix faits (hors des 150 lignes)

- **Écriture par une interface `XStore`** : la forme déjà suivie pour l'historique ; un modèle
  d'écran qui reçoit le stockage pour écrire est écarté.
- **Lecture liée à la vue** : la forme de la plateforme, gardée.
- **Imports du module de domaine** : la bibliothèque de base partout, la bibliothèque de stockage
  seulement dans le sous-dossier de stockage ; c'est ce que vérifie déjà le test d'imports, qui fait foi.
- **`XModel` plutôt que `XViewModel`** : le nommage déjà en place.
- **L'exemple** (`SaveError`, `FreeLimits`) est inventé pour le guide : la partie abonnement
  n'existe pas encore dans le projet de référence.
