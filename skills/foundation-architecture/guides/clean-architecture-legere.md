# Clean Architecture légère

The studio's architecture for client apps, web fronts and APIs: a lightweight clean architecture,
filed by feature. A guide of `foundation-architecture`: code practice only, it names no language,
framework or vendor. Each part keeps its mapping (layers → folders, allowed dependencies) in its `AGENTS.md`.

## When it applies
- By default, for any product with business rules, data and more than one screen.
- Not for a script or a showcase page with no data; a small project or prototype with little
  business logic follows `feature-first`; a native app tied to the device follows `mvvm-modulaire`.
- **Thin client**: a front whose rules all live in an API has no domain layer, only presentation + infra.

## Layers and dependency direction

```
  presentation  ──►  domain  ◄──  infra
        ▲                           ▲
        └──────── composition ──────┘   (the only one that knows everybody)
```

- **Presentation**: screens, screen state; in an API, controllers. Calls use cases, never infra.
- **Domain**: entities, pure rules, use cases, interfaces; depends on nothing (no UI library, no vendor kit, no database client).
- **Infra**: implements the domain's interfaces (database, hosted data service, network, third-party
  kits) and turns the outside world into domain entities.
- **Composition**: the only place that creates implementations and wires them to interfaces.
- Filed by feature (`<feature>/{presentation, domain, infra}`), shared code apart. A feature never
  imports another's internals: only its public entry point, or an event.

**A hosted data service** (database, files, auth, server functions run by a third party) is infra:
its **client** appears only in infra, behind a domain interface. Its **server side** (schema, access
rules, functions) is a part of its own, shaped like an API: controller → use case → repository.
Access rules say who sees what; a business rule stays in a use case. Reading directly under access
rules is fine; a write that carries a business rule goes through the server.

## What goes where

| I need to write…                                  | Layer        | Name                              |
|---------------------------------------------------|--------------|-----------------------------------|
| a screen, a component                             | presentation | `XView`, `XComponent`             |
| a screen's state (loading, error, data)           | presentation | `XScreenModel`                    |
| a network entry point, a webhook, a job           | presentation | `XController`, `XWorker`          |
| an entity, a business enumeration                 | domain       | `X` (a glossary word)             |
| a pure rule (computation, sorting, limit)         | domain       | a function, or a method of the entity |
| a business action                                 | domain       | `<Verb><Noun>UseCase`             |
| the contract to reach data, or an outside service (AI, sending, payment) | domain | `XRepository`, `XService` / `XSource` (interfaces) |
| the real access to data, a third-party adapter    | infra        | `<Means>XRepository`, `<Means>XService` |
| wiring the dependencies                           | composition  | one module per feature            |
| a fake for tests                                  | tests        | `FakeXRepository`, `FakeXService` |

## Naming

- Business words are the project's glossary words (`.jarvis/glossary.md`), in English in code.
- A use case is a verb + a noun with one public method, `execute`; one per action, never a service
  that only relays use cases.
- One repository per entity, singular (`RecipeRepository`); its implementation names its means;
  a fake is `Fake` + the interface's name, kept with the tests.
- Files follow the language's casing, the suffix says the role (`recipe.repository`); domain
  errors are `<Cause>Error` (`NotFoundError`, `LimitReachedError`).

## Errors, by layer

- **Infra** turns the source's error into a domain error (`NotFound`, `Conflict`, `Forbidden`,
  `Unavailable`), keeping the cause for the log.
- **Domain** raises its own errors when a rule refuses; it neither logs nor catches to hide.
- **Presentation** alone decides: a screen shows an error state with a translation key; an API
  returns a status through one global filter.
- Never swallow an error: log and show it, or rethrow it. "Empty list on error" is a commented choice.

## Tests, by layer

- **Domain**: every use case and rule, with hand-written in-memory fakes. Most tests: fast, no network.
- **Infra**: against a throwaway local database, never production or staging.
- **Presentation**: screen state with a fake use case; a screen test for what breaks on display;
  in an API, one controller test per status it returns.
- A bug is fixed where it is born, with a red test beside the fixed code.

## Mistakes to refuse

| Symptom                                                         | Fix                                                |
|-----------------------------------------------------------------|----------------------------------------------------|
| a screen or controller calls the data source directly           | go through a use case and a repository             |
| a vendor kit imported in the domain                             | interface in the domain, adapter in infra          |
| a business rule in a component or a controller                  | move it down into the use case or the entity       |
| a use case writing its own query                                | the query belongs in the repository                |
| a feature importing another feature's internal files            | use its public entry point, or an event            |
| screen state fetching its own dependencies from a container     | receive them at creation; composition provides them |
| an error turned into "unknown error"                            | translate it into a domain error, keep the cause   |
| a fix applied in the view                                       | fix it at its source, with a test                  |

## Applying it in a stack

1. Read the part's `AGENTS.md`: it names each layer's folders and the allowed dependencies.
2. Before writing a layer in a way the project has not done yet, read the stack's official docs of
   the day with the session's docs tool (never from memory); follow the project's reference feature.
3. A mapping the part lacks (a layer's folder, a kind of file) goes into its `AGENTS.md` in the same commit.
4. The dependency direction is checked in CI by the stack's import-checking tool, configured from
   those rules. A known exception is listed in the `AGENTS.md`, dated; the list only shrinks.

A whole feature, layer by layer, with its tests: `clean-architecture-legere.example.md` beside this guide.
