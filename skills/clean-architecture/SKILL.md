---
name: clean-architecture
description: Use when writing, reviewing, planning or restructuring code in a part whose architecture is « Clean Architecture légère » (its `.jarvis/architecture.md` or `architecture.yaml` says so) — where a piece of code goes, what it is called, how errors and tests flow between layers.
---

# Clean Architecture légère

The studio's architecture for client apps, web fronts and APIs: a lightweight clean architecture,
filed by feature. This skill is about code practice only; it names no language, framework or
vendor. How to write it in a given stack is read live in that stack's official docs, and each
project keeps its own mapping (layers → folders, allowed dependencies) in `architecture.yaml`.

## When it applies

- By default, for any product with business rules, data and more than one screen.
- Not for a script, a throwaway prototype, or a showcase page with no data. A native app tied to
  the device's system follows « MVVM modulaire » instead.
- **Thin client**: a front whose rules all live in an API has no domain layer; it keeps
  presentation + infra (the API's client), nothing else.

## Layers and dependency direction

```
  presentation  ──►  domain  ◄──  infra
        ▲                           ▲
        └──────── composition ──────┘   (the only one that knows everybody)
```

- **Presentation**: screens, screen state; in an API, controllers. Calls use cases, never infra.
- **Domain**: entities, pure rules, use cases, interfaces (repositories, services). Depends on
  nothing: no UI library, no vendor kit, no database client.
- **Infra**: implementations of the domain's interfaces — database, hosted data service, network
  calls, third-party kits. It turns the outside world into domain entities.
- **Composition**: the only place that creates implementations and wires them to interfaces.
- Filed by feature (`<feature>/{presentation, domain, infra}`), shared code apart. A feature never
  imports another's internals: only its public entry point, or an event.

**A hosted data service** (database, files, auth and server functions run by a third party) is
infra. Its **client** appears only in infra, behind a domain interface. Its **server side**
(schema, access rules, functions) is a part of its own, shaped like an API: controller → use case
→ repository. Access rules say who sees what; the business rule stays in a use case. Reading
directly under access rules is fine; a write that carries a business rule goes through the server.

## What goes where

| I need to write…                                  | Layer        | Name                              |
|---------------------------------------------------|--------------|-----------------------------------|
| a screen, a component                             | presentation | `XView`, `XComponent`             |
| a screen's state (loading, error, data)           | presentation | `XScreenModel`                    |
| a network entry point, a webhook, a job           | presentation | `XController`, `XWorker`          |
| an entity, a business enumeration                 | domain       | `X` (a glossary word)             |
| a pure rule (computation, sorting, limit)         | domain       | a function, or a method of the entity |
| a business action                                 | domain       | `<Verb><Noun>UseCase`             |
| the contract to reach data                        | domain       | `XRepository` (interface)         |
| the contract of an outside service (AI, sending, payment) | domain | `XService` / `XSource` (interface) |
| the real access to data                           | infra        | `<Means>XRepository`              |
| the adapter of a third-party service              | infra        | `<Means>XService`                 |
| wiring the dependencies                           | composition  | one module per feature            |
| a fake for tests                                  | tests        | `FakeXRepository`, `FakeXService` |

## Naming

- Business words are the project's glossary words (`.jarvis/glossary.md`), in English in code.
- A use case is a verb + a noun with one public method, `execute`. One per action, always — never
  a service that only relays use cases.
- One repository per entity, singular: `RecipeRepository`; its implementation is named after its
  means (`<Means>RecipeRepository`: the database, the hosted service, the API it calls).
- A fake is `Fake` + the interface's name, kept with the tests.
- Files and folders follow the language's usual casing; the suffix says the role
  (`get-similar-recipes.usecase`, `recipe.repository`).
- Domain errors: `<Cause>Error` (`NotFoundError`, `LimitReachedError`).

## Errors, by layer

- **Infra** catches the source's error and turns it into a domain error (`NotFound`, `Conflict`,
  `Forbidden`, `Unavailable`), keeping the cause for the log.
- **Domain** raises its own errors when a rule refuses; it neither logs nor catches to hide.
- **Presentation** is the only place that decides: a screen shows an error state with a
  translation key; an API returns a status through one global filter.
- Never swallow an error: log it and show it, or rethrow it. "Empty list on error" is a choice
  written in a comment, not a reflex.

## Tests, by layer

- **Domain**: every use case and every rule, with hand-written fakes (an in-memory
  `FakeXRepository`). Most tests live here: fast, no network.
- **Infra**: against a throwaway local database. Never production, never staging.
- **Presentation**: screen state with a fake use case; a screen test for what breaks on display.
  In an API, one controller test per status it returns.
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

1. Read `architecture.yaml`: it names the folders of each layer and the allowed dependencies.
2. Before writing a layer in a way the project has not done yet, read the stack's official docs
   of the day with the docs tool of the session (never from memory), and follow the project's own
   reference feature when it has one.
3. A mapping the project lacks (a new layer's folder, a new kind of file) is added to
   `architecture.yaml` in the same commit as the code that needs it.
4. The dependency direction is checked in CI by the stack's import-checking tool, configured from
   `architecture.yaml`. A known exception is listed there, dated; the list only shrinks.

A whole feature, layer by layer, in pseudo-code: [example.md](example.md).
