# MVVM modulaire

For a native app tied to the device's system. Two floors: a domain module with no display, and an
app that displays and plugs into the system. A guide of `foundation-architecture`: code practice
only, it names no language, framework or vendor. Each part keeps its mapping in its `AGENTS.md`.

## When it applies
- A native app (phone, tablet, watch, widgets), above all offline or tied to the system (sound, sensors, health).
- Not for a cross-platform app or a web front (`clean-architecture-legere`), nor a light prototype (`feature-first`).
- An app living off a remote backend keeps this shape: the backend's client is one more app service.

## Layers and dependency direction

```
  app (views, screen models)  ──►  domain module (+ storage)
        │                                  ▲
        └──►  services (adapters) ─────────┘      widgets, watch ──► domain module
```

- **Domain module**: a module of its own. The domain as values (immutable structures and
  enumerations) and their rules; it imports only the language's base library. A storage sub-folder
  alone may import the platform's storage library; its stored objects convert to and from domain values.
- **App, features**: by feature, a view and its observable screen model; no business rule, it calls the domain.
- **App, services**: one adapter per system or provider (sound, health, purchases, network), behind an interface, with its fake.
- **App, composition**: the entry point creates the storage and real services, hands them to screen models.
- The direction is guaranteed by the module boundary (the domain cannot see the app) and an import test.

## What goes where

| I need to write…                          | Where               | Name                                 |
|-------------------------------------------|---------------------|--------------------------------------|
| a business notion                         | domain/<Domain>     | `Workout` (a glossary word)          |
| a rule, a computation, a limit            | domain/<Domain>     | a method of the value, or its own type |
| what is stored; a storage version, a migration | domain/storage | `SavedWorkout`; `SchemaV2`, `MigrationPlan` |
| a screen; its state and actions           | app/<Feature>       | `XView`; `XModel`                    |
| a list read from storage                  | the view            | a read bound to the view             |
| a write to storage                        | app/services        | `XStore` (interface) + implementation |
| access to the system or a provider        | app/services        | `Announcer` + `SystemAnnouncer`      |
| a fake                                    | beside the interface | `FakeXStore`, `FakeAnnouncer`       |

```
domain:   FreeLimits.canSave(savedCount, isPlus) -> isPlus or savedCount < 3   // saving a named workout
services: LocalWorkoutStore.save(name, workout): insert a SavedWorkout; commit, or remove it and rethrow
app:      ConfigurationModel.save(name)
            if trim(name) empty: error <- SaveError.blankName
            else if not FreeLimits.canSave(store.count(), purchases.isPlus): error <- .limitReached
            else try store.save(name, workout) catch e: log(e); error <- .notSaved
```

## Naming

- Glossary words, in English, whatever the screen's text. `XView` for a view, `XModel` for its model;
  what the app needs from the domain module is public, the rest stays internal.
- An interface names the role (`HistoryStore`); the implementation its means (`LocalHistoryStore`);
  the fake is `Fake` + the role. Errors: one `XError` enumeration per domain that can refuse.

## Errors, by layer

- **Domain** returns a value, an absence, or raises its `XError`; it does not log.
- **Storage** raises; it never recreates a failing storage (the user's data lives only there).
- **Services** catch the provider's error, log, undo what is half written, rethrow or return a neutral state.
- **Screen model** alone decides what the user sees: an error state, an alert, a catalog text.

## Tests, by layer

- **Domain**: in seconds, injected clock, in-memory storage; no network, no disk outside a temp
  folder, no real time. One test folder per domain, same names as the sources.
- **Migrations**: each storage version has a test that opens the previous version and finds its data.
- **Screen models**: with the services' fakes and a manual clock.
- **Architecture**: a test reads the domain module's imports and fails outside the allowed list.
- A computation bug is fixed in the domain, red test first, never in a view.

## Mistakes to refuse

| Symptom                                                   | Fix                                                  |
|-----------------------------------------------------------|------------------------------------------------------|
| a display library or third-party kit imported in the domain | the rule stays in the domain, system access goes to a service |
| a stored object used as a domain value                    | a domain value, converted in storage                 |
| a screen model given the storage to write                 | go through an `XStore` interface                     |
| a counter that advances on each timer tick                | derive state from a start instant and the clock      |
| an effect (sound, write) fired from a view's display      | fire it from the model, once                         |
| a stored object changed without a new storage version     | one more version and a tested migration step         |
| a provider called without an interface                    | interface + fake in services                         |
| a third-party architecture library over the platform      | the platform's own tools are enough                  |

## Applying it in a stack

1. Read the part's `AGENTS.md`: it names each floor's folders and the domain's allowed imports.
2. Before writing something new to the project, read the platform's official docs of the day with
   the session's docs tool (never from memory).
3. A mapping the part lacks goes into its `AGENTS.md` in the same commit as the code that needs it.
4. The direction is checked in CI: the module boundary, plus the import test or the stack's import-checking tool.

## How it differs from `clean-architecture-legere`

- **No use-case classes** (a rule is a method of a domain value, the screen model orchestrates) and **no
  read repository** (a read bound to the view follows storage by itself; writes go through an `XStore`).
- **Boundary by module**, not by folder: the compiler holds it. **Time is data**: injected clock, state
  derived from instants, for background and resume.
