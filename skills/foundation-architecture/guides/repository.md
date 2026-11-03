# The repository

How a project's repository is laid out, for every project, whatever its stacks: one repository,
its parts side by side, one command per job at the root. A guide of `foundation-architecture`: code
practice only, it names no language, framework or vendor. Each part's own architecture is another guide.

## When it applies

- Always: every project, from a single app to a mix of apps, web fronts and server sides.
- It says where parts live and how they depend on each other. Inside a part, follow
  `clean-architecture-legere`, `mvvm-modulaire` or `feature-first`.

## The layout

```
  <project>/
    AGENTS.md            the project's map: parts, root commands, where to start
    .jarvis/             the foundation (product, glossary, decisions, memory)
    apps/<part>/         what runs or ships: mobile, web, admin, api…   + AGENTS.md
    packages/<name>/     shared code: domain models, contracts, design system, tooling config  + AGENTS.md
    <workspace config>   the stack's workspace tool, knowing every part; shared versions pinned once

  apps/<part>  ──►  packages/<name>        never  apps ──► apps,   never  packages ──► apps
```

- **One repository.** Every part of the product lives in it, with its history.
- **`apps/<part>`** for what runs or ships: each app, each web front, the API, or the server side
  of a hosted data service (schema, access rules, functions).
- **`packages/<name>`** for shared code: domain models, contracts between parts, a design system,
  shared tooling config.
- **Dependencies**: a part never imports another app; it imports packages only. A package never
  imports an app. Two apps talk through a contract in a package, over the network.
- **Each part** keeps its own config and its own dependencies; versions shared across parts are
  pinned once at the root.
- **A single-app project** keeps the same layout (`apps/<the app>`), so a second part never moves the first.

## What goes where

| I need to write…                                      | Where                    | Name                       |
|-------------------------------------------------------|--------------------------|----------------------------|
| an app, a web front, an admin                         | `apps/<part>`            | what it is for: `mobile`, `web`, `admin` |
| the API, a hosted data service's server side          | `apps/<part>`            | `api`                      |
| a type or contract two parts share                    | `packages/<name>`        | `contracts`, `domain`      |
| the shared look (tokens, components)                  | `packages/<name>`        | `design-system`            |
| a lint, format or test config used by several parts   | `packages/<name>`        | `config`                   |
| a part's own dependencies and config                  | inside the part          | the stack's usual files    |
| a version shared by several parts                     | the root                 | pinned once                |
| what the product is, its words, its decisions         | `.jarvis/`               | the foundation             |
| how to work in a part                                 | `<part>/AGENTS.md`       | layers → folders, commands |

## Naming

- A part is named by what it is for the product (`mobile`, `web`, `api`, `admin`), never by its
  technology: the stack can change, the name stays.
- A package is named by what it holds (`contracts`, `design-system`, `config`), short, lowercase.
- Root commands carry the same names in every project: `install`, `dev`, `test`, `reset`, `build`.

## Tests and the one command

- **One command at the root for each job**, whatever the mix of stacks: install, run everything
  locally, test everything, reset the local data, build. The workspace tool runs it in every part that has it.
- A part in another stack is wrapped by a script in that part that the root command calls; the
  root never asks to go into a folder first.
- Each part's tests run alone from the part, and all together from the root; CI runs the root ones.
- A package's tests live in the package; a part never tests another part's internals.

## Mistakes to refuse

| Symptom                                                  | Fix                                                   |
|----------------------------------------------------------|-------------------------------------------------------|
| one app imports a file of another app                    | move the shared code into a package                   |
| a package imports an app                                 | turn the dependency around, or move the code to the app |
| a second repository for the API or the admin             | one repository: a new folder under `apps/`            |
| a part named after its technology                        | name it by what it is for the product                 |
| a single app at the root, outside `apps/`                | `apps/<the app>`, from the first day                  |
| a part that needs « cd there, then run this »            | a script in the part, called by the root command      |
| the same library pinned to different versions in two parts | pin it once at the root                             |
| a part without its own `AGENTS.md`                       | add it: its layers, folders and commands              |

## Applying it in a stack

1. Read the root `AGENTS.md` and the part's `AGENTS.md`: parts, root commands, allowed dependencies.
2. Before adding a part or a workspace setting the project has not done yet, read the official docs
   of the day of the stack's workspace tool with the session's docs tool (never from memory).
3. A new part, a new root command or a new package goes into the root `AGENTS.md` in the same commit.
4. The rule « apps import packages, never apps » is checked in CI by the stack's import-checking tool.
