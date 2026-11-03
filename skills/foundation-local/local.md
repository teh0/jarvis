# Local

<!-- Part of `foundation-local`: the shape of `.jarvis/local.md`. How the project runs and is tested
on a developer's machine; every session reads it before running or testing. Its tools are named here,
for this project's stack. A line not proven is « À compléter ». -->

## Commands

Run from the repository's root.

- **install**: `<command>` — tools, dependencies, env files from their examples.
- **dev**: `<command>` — the services up and healthy, then every part; prints each address.
- **test**: `<command>` — what it starts, what each level runs against.
- **reset**: `<command>` — local data erased, the schema rebuilt from migrations, the seed loaded.

## Services

| Service | Runs as | Address | Data kept in |
|---|---|---|---|
| <the database> | <the stack's local tooling, or a container> | <localhost:port> | <a named volume> |

## Configuration

- `<part>/<env example>` → `<env file>`: what it holds locally; secrets named, never written.
- **Local identity**: <the address or project id that proves a command stays local>.

## Reaching the local stack from each part

- <part>: <address>; <an emulator, a simulator, a real phone>: <how>.
- **Local or production**: <how a build chooses>.

## Seed

<Where it lives, what it holds (fictive data, a test account per role, where their credentials live),
when it loads.>

## Tests

- **Unit**: nothing running.
- **Integration**: <the local stack, how each test leaves it clean>.
- **Third parties**: <sandbox or fake, per service>.

## Not local

<What can't run on the machine, and what stands in for it.>
