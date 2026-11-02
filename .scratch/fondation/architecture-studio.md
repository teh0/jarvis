# L'architecture du studio

Une clean architecture allégée, rangée par feature. Vaut pour les apps Flutter, le web
React/Next.js, les API Node/TypeScript et les backends Supabase/Firebase. Le code concret de chaque
stack se lit dans sa doc officielle ; la correspondance couches → dossiers est dans
`architecture.yaml` du projet.

## 1. Quand la choisir

- Par défaut, pour tout produit du studio qui a des règles métier, une base et plus d'un écran.
- Pas pour un script, un prototype jeté, une page vitrine sans données. iOS natif : « L'architecture Swift ».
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
  rien : ni framework d'UI, ni SDK d'un fournisseur, ni client de base.
- **Infra** : implémentations des interfaces : base, BaaS, HTTP, SDK tiers. Elle traduit le monde
  extérieur en entités du domaine.
- **Composition** : le conteneur DI ou le module, qui branche une implémentation par interface.
- Rangement par feature (`<feature>/{présentation, domaine, infra}`), le partagé dans `core/`. Une
  feature n'importe pas l'intérieur d'une autre : sa porte publique (index) ou un événement.

**Supabase / Firebase** sont de l'infra. Leur **client** (tables, Storage, Auth, Messaging)
n'apparaît que dans `infra/`, derrière une interface du domaine. Leur **serveur** (migrations, RLS,
règles Firestore, Edge/Cloud Functions) est une partie à part, de même forme qu'une API :
contrôleur → cas d'usage → dépôt. La RLS dit qui voit quoi ; la règle métier reste dans un cas
d'usage. Lire en direct sous RLS : oui ; une écriture qui porte une règle passe par le serveur.

## 3. Quoi va où

| Je dois écrire…                                   | Couche       | Nom                              |
|---------------------------------------------------|--------------|----------------------------------|
| un écran, un composant                            | présentation | `XView`, `XComponent`            |
| l'état d'un écran (chargement, erreur, données)   | présentation | `XScreenModel` (suffixe du framework) |
| un point d'entrée HTTP, un webhook, un worker     | présentation | `XController`, `XWorker`         |
| une entité, une énumération du métier             | domaine      | `X` (mot du glossaire)           |
| une règle pure (calcul, tri, limite)              | domaine      | fonction ou méthode de l'entité  |
| une action métier                                 | domaine      | `<Verb><Noun>UseCase`            |
| le contrat d'accès à des données                  | domaine      | `XRepository` (interface)        |
| le contrat d'un service externe (IA, push, paie)  | domaine      | `XService` / `XSource` (interface) |
| l'accès réel à la base ou au BaaS                 | infra        | `<Vendor>XRepository`            |
| l'adaptateur d'un SDK tiers                       | infra        | `<Vendor>XService`               |
| le branchement des dépendances                    | composition  | `di`, `<feature>.module`         |
| un faux pour les tests                            | tests        | `FakeXRepository`, `FakeXService` |

## 4. Nommage

- Les mots du métier sont ceux du glossaire du projet, en anglais dans le code.
- Un cas d'usage = un verbe + un nom, une seule méthode publique (`execute`).
- Un dépôt par entité, au singulier : `RecipeRepository`. Son implémentation porte le nom du
  fournisseur : `SupabaseRecipeRepository`, `DrizzleTagRepository`.
- Un faux : `Fake` + le nom de l'interface, rangé avec les tests (ou les aperçus).
- Fichiers et dossiers suivent la casse de la stack ; le suffixe dit le rôle
  (`get-similar-recipes.usecase.ts`, `get_similar_recipes_usecase.dart`).
- Erreurs du domaine : `<Cause>Error` (`NotFoundError`, `LimitReachedError`).

## 5. Une feature de bout en bout : mettre une recette en favori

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
classe SupabaseFavoriteRepository implémente FavoriteRepository
  fonction add(userId, recipeId)
    essayer
      ligne <- baas.table("favorites").insert({user_id: userId, recipe_id: recipeId})
      retourner Favorite.fromRow(ligne)
    attraper ErreurBaaS e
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
di.register(FavoriteRepository, SupabaseFavoriteRepository)
di.register(AddFavoriteUseCase, AddFavoriteUseCase(di.get(FavoriteRepository), di.get(PlanService)))
```

Côté API, le contrôleur tient ce rôle : valide l'entrée par schéma, appelle `execute`, rend le statut HTTP.

## 6. Erreurs par couche

| Couche       | Ce qu'elle fait                                                             |
|--------------|------------------------------------------------------------------------------|
| infra        | attrape l'erreur du fournisseur, la traduit en erreur du domaine (`NotFound`, `Conflict`, `Forbidden`, `Unavailable`), garde la cause pour le journal |
| domaine      | lève ses propres erreurs quand une règle refuse ; ne journalise pas, n'attrape pas pour cacher |
| présentation | seul endroit qui décide : écran → état d'erreur visible et clé de traduction ; API → statut HTTP par un filtre global |

Jamais d'erreur avalée en silence : journalisée et montrée, ou relancée. « Liste vide si erreur »
est un choix écrit en commentaire, pas un réflexe.

## 7. Tests par couche

- **Domaine** : chaque cas d'usage et chaque règle, avec des faux écrits à la main
  (`FakeXRepository` en mémoire). Le gros des tests est là, rapides, sans réseau.
- **Infra** : contre une base jetable locale (Docker, émulateur). Jamais la prod ni la recette.
- **Présentation** : l'état d'écran avec un faux cas d'usage ; un test d'écran pour ce qui casse
  à l'affichage. Côté API, un test du contrôleur par statut rendu.
- Un bug se corrige là où il naît, avec un test rouge à côté du code corrigé.

## 8. Erreurs à refuser

| Symptôme                                                      | Correction                                          |
|---------------------------------------------------------------|-----------------------------------------------------|
| l'écran ou le contrôleur appelle le client BaaS / la base     | passer par un cas d'usage et un dépôt               |
| un SDK fournisseur importé dans le domaine                    | interface dans le domaine, adaptateur dans l'infra  |
| une règle métier dans un composant ou un contrôleur           | la descendre dans le cas d'usage ou l'entité        |
| un cas d'usage qui écrit sa requête SQL lui-même              | la requête va dans le dépôt                         |
| une feature qui importe les fichiers internes d'une autre     | passer par sa porte publique ou un événement        |
| l'état d'écran va chercher ses dépendances dans le conteneur  | les recevoir au constructeur, la composition les donne |
| une erreur transformée en `Exception('Unknown error')`        | traduire en erreur du domaine, garder la cause      |
| un correctif posé dans la vue                                 | corriger à la source, avec un test                  |

## 9. Règles vérifiées par l'outil

Le sens des dépendances de la section 2 est écrit dans `architecture.yaml` du projet (couches →
dossiers, dépendances permises) et vérifié par l'outil de la stack, branché en CI : `import_rules`
en Dart, `eslint-plugin-boundaries` ou `dependency-cruiser` en TypeScript. Une exception connue
est listée dans le fichier, datée ; la liste ne fait que rétrécir.
---

## Choix faits (hors des 150 lignes)

- **Un cas d'usage par action, toujours** : Basta (app et backend) et la cible d'appwin le font ;
  la façade `XService` d'appwin (`TagsService` qui relaie quatre cas d'usage) et l'ADR-0003
  (« service quand c'est trivial ») sont écartées pour qu'il n'y ait qu'une façon de faire.
- **Interface de dépôt dans le domaine, implémentation préfixée du fournisseur** : forme de Basta
  (`RecipeRepository` / `SupabaseRecipeRepository`) ; appwin a des dépôts concrets sans interface.
- **Erreurs typées du domaine, pas de `Either`/`Failure`** : dartz est quasi inutilisé chez Basta
  (seul `auth`) ; appwin lève des exceptions. On garde l'exception, mais typée par le domaine
  (appwin lève des `HttpException` Nest dès le cas d'usage : la traduction HTTP remonte au filtre).
- **Faux écrits à la main plutôt que mocks** : forme des tests de Basta ; appwin utilise `vi.fn`
  (117 fichiers), à faire évoluer au fil des tickets.
- **Dépendances reçues au constructeur** : Basta appelle `GetIt.I<…>` depuis 47 fichiers de
  présentation ; écarté.
- **La transaction s'ouvre dans le cas d'usage**, les dépôts la reçoivent (forme d'appwin,
  `runWithTenant` puis `repo.insert(tx, …)`).
- **Noms de dossiers** : non figés ici (`domain/` ou `domains/`, `infra/` ou `repositories/`) ;
  c'est `architecture.yaml` qui les donne, le guide ne parle que de couches.
