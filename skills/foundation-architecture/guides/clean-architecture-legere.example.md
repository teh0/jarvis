# A feature end to end: add a recipe to favourites

Pseudo-code, language-agnostic: the shape every feature copies. A free user may keep up to 20
favourites; a premium user, any number.

```
// domain
entity Favorite { userId, recipeId, createdAt }

interface FavoriteRepository
  count(userId) -> integer
  add(userId, recipeId) -> Favorite

error LimitReachedError
constant FREE_FAVORITES_LIMIT = 20

class AddFavoriteUseCase(favorites: FavoriteRepository, plans: PlanService)
  function execute(userId, recipeId) -> Favorite
    if not plans.isPremium(userId) and favorites.count(userId) >= FREE_FAVORITES_LIMIT
      raise LimitReachedError
    return favorites.add(userId, recipeId)

// infra
class RemoteFavoriteRepository(source) implements FavoriteRepository
  function add(userId, recipeId)
    try
      row <- source.insert("favorites", { user_id: userId, recipe_id: recipeId })
      return Favorite.from(row)
    catch SourceError e
      raise translate(e)          // duplicate -> ConflictError, network -> UnavailableError

// presentation
class FavoriteButtonModel(addFavorite: AddFavoriteUseCase)
  state: idle | saving | saved | error(message)
  function tap(userId, recipeId)
    state <- saving
    try
      addFavorite.execute(userId, recipeId) ; state <- saved
    catch LimitReachedError
      state <- error("favorites.limit_reached")     // a translation key, never a text
    catch Error e
      log(e) ; state <- error("common.try_again")

// composition
screen <- FavoriteButtonModel(AddFavoriteUseCase(RemoteFavoriteRepository(source), plans))
```

In an API, the controller holds the presentation's role: it validates the input against a schema,
calls `execute`, and returns the status; the global filter turns `LimitReachedError` into its
status.

## Its tests

```
// domain: the rule, with hand-written fakes
test "a free user at the limit cannot add a favourite"
  favorites <- FakeFavoriteRepository(count: 20)
  plans <- FakePlanService(premium: false)
  expect AddFavoriteUseCase(favorites, plans).execute(u, r) raises LimitReachedError

test "a premium user has no limit"
  favorites <- FakeFavoriteRepository(count: 500)
  plans <- FakePlanService(premium: true)
  expect AddFavoriteUseCase(favorites, plans).execute(u, r) returns a Favorite

// presentation: the screen state, with a fake use case
test "the limit shows its own message"
  model <- FavoriteButtonModel(FakeAddFavorite(raises: LimitReachedError))
  model.tap(u, r)
  expect model.state = error("favorites.limit_reached")
```
