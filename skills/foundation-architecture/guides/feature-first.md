# Feature-first, no layers

For a small project: code filed by feature, each folder holding its screens, its state and its data
calls together, with no domain layer. A guide of `foundation-architecture`: code practice only, it
names no language, framework or vendor. Each part keeps its mapping in its `AGENTS.md`.

## When it applies

- A small project, a prototype, a tool with little business logic, a showcase site with a few data calls.
- Not once business rules appear (a computation, a limit, a rule repeated in two places) or a second
  data source: move to `clean-architecture-legere`, feature by feature. Not for a native app tied
  to the device: `mvvm-modulaire`.

## Layers and dependency direction

```
  <feature>/   view ──► state ──► <feature>.api   (one feature, no layers)
       │
       └──►  shared/            never  <feature> ──► <other feature>'s internals
```

- **A feature folder** holds its screens, its state and its data calls, side by side.
- **Data calls** live in one file per feature (`<feature>.api` or `<feature>.data`), never inside a view.
- **`shared/`** holds what two features use: a component, a formatter, the data client's setup.
- **No domain layer**, no repository interfaces, no use cases. The data file is the only seam.
- A feature never imports another's internals: only what it exposes, or something moved to `shared/`.

## What goes where

| I need to write…                                  | Where                  | Name                       |
|---------------------------------------------------|------------------------|----------------------------|
| a screen, a component of one feature              | `<feature>/`           | `XView`, `XComponent`      |
| a screen's state (loading, error, data)           | `<feature>/`           | `XState`                   |
| a read or a write to the data source              | `<feature>/<feature>.api` | a verb + noun: `listRecipes` |
| something two features use                        | `shared/`              | what it is: `PriceTag`, `formatDate` |
| the data client's setup                           | `shared/`              | `dataClient`               |
| a fake for tests                                  | beside the tests       | `FakeRecipesApi`           |

```
// recipes/recipes.api
function listRecipes() -> Recipe[]
  rows <- dataClient.select("recipes")      // the only place that knows the source
  return rows mapped to Recipe
// recipes/RecipesView
state <- loading; try state <- loaded(listRecipes()) catch e: log(e); state <- failed
```

## Naming

- Business words are the project's glossary words (`.jarvis/glossary.md`), in English in code.
- A feature folder is named after what the user does or sees (`recipes`, `checkout`), not a technique.
- A data function is a verb + a noun (`listRecipes`, `saveOrder`); a fake is `Fake` + the file's name.

## Errors, by layer

- **The data file** turns the source's error into a plain error (`NotFound`, `Forbidden`,
  `Unavailable`), keeping the cause for the log.
- **The state** alone decides what the user sees: an error state with a translation key.
- Never swallow an error: log and show it, or rethrow it.

## Tests, by layer

- **The data file**: against a throwaway local database or a fake. Never production, never staging.
- **Screens**: for what breaks on display, with the data file's fake.
- A rule worth a unit test is the sign to move that feature to `clean-architecture-legere`.

## Mistakes to refuse

| Symptom                                                   | Fix                                                 |
|-----------------------------------------------------------|-----------------------------------------------------|
| a data call inside a view                                 | move it to `<feature>.api`                          |
| a feature importing another feature's internal file       | use what it exposes, or move the code to `shared/`  |
| the same rule written in two features                     | the feature moves to `clean-architecture-legere`    |
| a second data source behind a feature                     | the feature moves to `clean-architecture-legere`    |
| a repository interface or a use case « just in case »     | not here: add layers only when a rule appears       |
| `shared/` growing with one-feature code                   | move it back into its feature                       |

## Applying it in a stack

1. Read the part's `AGENTS.md`: it names the feature folders, `shared/` and the data file's suffix.
2. Before writing something the project has not done yet, read the stack's official docs of the day
   with the session's docs tool (never from memory).
3. A mapping the part lacks goes into its `AGENTS.md` in the same commit as the code that needs it.
4. « No feature imports another's internals » is checked in CI by the stack's import-checking tool.
