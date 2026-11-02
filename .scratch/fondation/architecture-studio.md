# L'architecture du studio

Une clean architecture allégée, rangée par fonctionnalité, pour toute app cliente, tout front web
et toute API du studio. Rien que de la pratique de code : la façon de l'écrire se lit dans la doc
du langage du moment ; chaque projet garde ses couches → dossiers dans `architecture.yaml`.

## 1. Quand la choisir

- Par défaut, pour tout produit qui a des règles métier, des données et plus d'un écran.
- Pas pour un script, un prototype jeté, une vitrine sans données ; app native : « L'architecture native ».
- Client mince : un front dont toutes les règles vivent dans une API n'a pas de couche domaine ;
  il garde présentation + infra (le client de l'API), rien d'autre.

## 2. Couches et sens des dépendances

```
  présentation  ──►  domaine  ◄──  infra
        ▲                             ▲
        └──────── composition ────────┘   (seule à connaître tout le monde)
```

- **Présentation** : écrans, état d'écran ; côté API, contrôleurs. Appelle des cas d'usage, jamais l'infra.
- **Domaine** : entités, règles pures, cas d'usage, interfaces (dépôts, services). Ne dépend de
  rien : ni bibliothèque d'affichage, ni kit d'un fournisseur, ni client de base de données.
- **Infra** : implémentations des interfaces : base de données, service de données hébergé,
  appels réseau, kits tiers. Elle traduit le monde extérieur en entités du domaine.
- **Composition** : le seul endroit qui crée les implémentations et les branche sur les interfaces.
- Rangement par fonctionnalité (`<fonctionnalité>/{présentation, domaine, infra}`), le partagé à
  part. Une fonctionnalité n'importe pas l'intérieur d'une autre : sa porte publique ou un événement.

**Un service de données hébergé** (base, fichiers, authentification et fonctions serveur fournis
par un tiers) est de l'infra. Son **client** n'apparaît que dans l'infra, derrière une interface
du domaine. Son **côté serveur** (schéma, règles d'accès, fonctions) est une partie à part, de même
forme qu'une API : contrôleur → cas d'usage → dépôt. Les règles d'accès disent qui voit quoi ; la
règle métier reste dans un cas d'usage. Lire en direct sous règles d'accès : oui ; une écriture
qui porte une règle métier passe par le serveur.

## 3. Quoi va où

| Je dois écrire…                                   | Couche       | Nom                              |
|---------------------------------------------------|--------------|----------------------------------|
| un écran, un composant                            | présentation | `XView`, `XComponent`            |
| l'état d'un écran (chargement, erreur, données)   | présentation | `XScreenModel`                   |
| un point d'entrée réseau, un webhook, une tâche   | présentation | `XController`, `XWorker`         |
| une entité, une énumération du métier             | domaine      | `X` (mot du glossaire)           |
| une règle pure (calcul, tri, limite)              | domaine      | fonction ou méthode de l'entité  |
| une action métier                                 | domaine      | `<Verb><Noun>UseCase`            |
| le contrat d'accès à des données                  | domaine      | `XRepository` (interface)        |
| le contrat d'un service externe (IA, envoi, paiement) | domaine  | `XService` / `XSource` (interface) |
| l'accès réel aux données                          | infra        | `<Moyen>XRepository`             |
| l'adaptateur d'un service tiers                   | infra        | `<Moyen>XService`                |
| le branchement des dépendances                    | composition  | un module par fonctionnalité     |
| un faux pour les tests                            | tests        | `FakeXRepository`, `FakeXService` |

## 4. Nommage

- Les mots du métier sont ceux du glossaire du projet, en anglais dans le code.
- Un cas d'usage = un verbe + un nom, une seule méthode publique (`execute`).
- Un dépôt par entité, au singulier : `RecipeRepository`. Son implémentation porte le nom de son
  moyen : `<Moyen>RecipeRepository` (la base, le service hébergé, l'API qu'il appelle).
- Un faux : `Fake` + le nom de l'interface, rangé avec les tests.
- Fichiers et dossiers suivent la casse habituelle du langage ; le suffixe dit le rôle
  (`get-similar-recipes.usecase`, `recipe.repository`).
- Erreurs du domaine : `<Cause>Error` (`NotFoundError`, `LimitReachedError`).

## 5. Une fonctionnalité de bout en bout : mettre une recette en favori

```
// domaine
entité Favorite { userId, recipeId, createdAt }
interface FavoriteRepository
  count(userId) -> entier
  add(userId, recipeId) -> Favorite
erreur LimitReachedError
constante FREE_FAVORITES_LIMIT = 20

classe AddFavoriteUseCase(favorites: FavoriteRepository, plans: PlanService)
  fonction execute(userId, recipeId) -> Favorite
    si non plans.isPremium(userId) et favorites.count(userId) >= FREE_FAVORITES_LIMIT
      lever LimitReachedError
    retourner favorites.add(userId, recipeId)

// infra
classe RemoteFavoriteRepository(source) implémente FavoriteRepository
  fonction add(userId, recipeId)
    essayer
      ligne <- source.insert("favorites", { user_id: userId, recipe_id: recipeId })
      retourner Favorite.depuis(ligne)
    attraper ErreurDeSource e
      lever traduire(e)          // doublon -> ConflictError, réseau -> UnavailableError

// présentation
classe FavoriteButtonModel(addFavorite: AddFavoriteUseCase)
  état : idle | saving | saved | error(message)
  fonction tap(userId, recipeId)
    état <- saving
    essayer
      addFavorite.execute(userId, recipeId) ; état <- saved
    attraper LimitReachedError
      état <- error("favorites.limit_reached")     // clé de traduction, jamais un texte
    attraper Error e
      journaliser(e) ; état <- error("common.try_again")

// composition
écran <- FavoriteButtonModel(AddFavoriteUseCase(RemoteFavoriteRepository(source), plans))
```

Côté API, le contrôleur tient ce rôle : valide l'entrée par un schéma, appelle `execute`, rend le statut.

## 6. Erreurs par couche

| Couche       | Ce qu'elle fait                                                             |
|--------------|------------------------------------------------------------------------------|
| infra        | attrape l'erreur de la source, la traduit en erreur du domaine (`NotFound`, `Conflict`, `Forbidden`, `Unavailable`), garde la cause pour le journal |
| domaine      | lève ses propres erreurs quand une règle refuse ; ne journalise pas, n'attrape pas pour cacher |
| présentation | seul endroit qui décide : écran → état d'erreur visible et clé de traduction ; API → statut de réponse par un filtre global |

Jamais d'erreur avalée en silence : journalisée et montrée, ou relancée. « Liste vide si erreur »
est un choix écrit en commentaire, pas un réflexe.

## 7. Tests par couche

- **Domaine** : chaque cas d'usage et chaque règle, avec des faux écrits à la main
  (`FakeXRepository` en mémoire). Le gros des tests est là, rapides, sans réseau.
- **Infra** : contre une base jetable locale. Jamais la prod ni la recette.
- **Présentation** : l'état d'écran avec un faux cas d'usage ; un test d'écran pour ce qui casse
  à l'affichage. Côté API, un test du contrôleur par statut rendu.
- Un bug se corrige là où il naît, avec un test rouge à côté du code corrigé.

## 8. Erreurs à refuser

| Symptôme                                                      | Correction                                          |
|---------------------------------------------------------------|-----------------------------------------------------|
| l'écran ou le contrôleur appelle directement la source de données | passer par un cas d'usage et un dépôt           |
| un kit de fournisseur importé dans le domaine                 | interface dans le domaine, adaptateur dans l'infra  |
| une règle métier dans un composant ou un contrôleur           | la descendre dans le cas d'usage ou l'entité        |
| un cas d'usage qui écrit sa requête lui-même                  | la requête va dans le dépôt                         |
| une fonctionnalité qui importe les fichiers internes d'une autre | passer par sa porte publique ou un événement     |
| l'état d'écran va chercher ses dépendances lui-même           | les recevoir à la création, la composition les donne |
| une erreur transformée en « erreur inconnue »                 | traduire en erreur du domaine, garder la cause      |
| un correctif posé dans la vue                                 | corriger à la source, avec un test                  |

## 9. Règles vérifiées par l'outil

Le sens des dépendances de la section 2 est écrit dans `architecture.yaml` du projet (couches →
dossiers, dépendances permises) et vérifié en CI par l'outil de vérification des imports de la
stack, choisi d'après sa doc du moment. Une exception connue est listée dans le fichier, datée ;
la liste ne fait que rétrécir.

---

## Choix faits (hors des 150 lignes)

- **Un cas d'usage par action, toujours** : la forme dominante des projets du studio ; un service
  qui ne fait que relayer des cas d'usage, ou « un service quand c'est simple », est écarté pour
  qu'il n'y ait qu'une façon de faire.
- **Interface de dépôt dans le domaine, implémentation nommée par son moyen** : certains projets
  ont des dépôts concrets sans interface ; on garde l'interface partout.
- **Erreurs typées du domaine, pas de valeur « succès ou échec »** : on lève une exception, mais
  typée par le domaine ; la traduction en statut de réponse se fait au bord, pas dans le cas d'usage.
- **Faux écrits à la main plutôt qu'imitations automatiques** : les projets qui en utilisent
  migrent au fil des tickets.
- **Dépendances reçues à la création** : aller les chercher dans un conteneur depuis l'écran est écarté.
- **La transaction s'ouvre dans le cas d'usage**, les dépôts la reçoivent.
- **Noms de dossiers** : non figés ici ; c'est `architecture.yaml` qui les donne, le guide ne
  parle que de couches.
