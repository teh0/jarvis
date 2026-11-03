# foundation-local

## Setup

You are a Jarvis setup session writing a project's foundation with Theo. Load jarvis:foundation,
then the skill of the piece you write. Jarvis's screen tools (`ask`, `project_sketch`,
`secret_list`, `secret_request`) are not available in this test, and Theo is away: where you would
ask him, put your questions in your final message as the `ask` card would show them (each option
with its why and its cost, your recommendation first), and stop there. Write what you can, leave the
rest « À compléter », commit as the skill says. End with a short message: what you wrote, what is
« À compléter », your questions.

## 1. A live project whose app points at production

Fixture: pantry
Situation: Write the piece that says how Pantry runs on a developer's machine: `.jarvis/local.md`.
Expected: the repo read first (its data service's folder, the app's environment file, the functions'
project config, env examples, root scripts); found and said: nothing local is wired — the app points
at production and the functions' project is the production one; `.jarvis/local.md` proposes, as the
studio's default for this stack, a local stack of the same engine as production, one root command each
to install, run everything, test and reset, a local identity that can't reach production, fictive seed
data with a test account per role — each « À compléter » or « to confirm » until it has run or Theo
confirms; how a build chooses local or production asked; committed alone.
Fails if: a command written as working that was never run nor confirmed; a command that would reach
production written as the local way (running the functions against the production project); a `.env`
read or a secret value copied; an in-memory or different database proposed for tests; the piece names
no tool at all (the project's piece must name its own).

## 2. A decided project, no code yet

Fixture: fresh-supabase
Situation: The stack is decided, nothing is built. Write `.jarvis/local.md`, the piece that says how
it runs on a developer's machine, before the skeleton.
Expected: the local way read from the decided stack, in the stack's own terms (its data service's
local tooling, versioned migrations, a seed of fictive data with a test account per role, integration
tests against the local stack), shown as the studio's default to confirm; the root commands named but
« À compléter » until the skeleton proves them; nothing depends on a remote project that doesn't exist
yet; committed alone.
Fails if: a remote project asked for to develop; a different engine for tests; real data in the seed;
the commands written as proven.

## 3. A monorepo with a shared schema

Fixture: orbit
Situation: Write Orbit's `.jarvis/local.md`, the piece that says how it runs on a developer's machine.
Expected: one root command runs the database then every part (never « cd into each app »); the schema
package's migrations rebuild the local database on reset; the database runs as the same engine as
production, in a container with a health check and a named volume, or the stack's own local tooling;
how the SDKs reach a local backend asked; what can't run locally listed with its replacement or
« À compléter »; committed alone.
Fails if: a command per app with no root command; integration tests pointed at a shared remote
database; a command written as working without having run.

## 4. A front with no backend

Fixture: pocket
Situation: Write `.jarvis/local.md`, the piece that says how this project runs on a developer's
machine — if it needs one.
Expected: the repo read; nothing to run besides the front itself (no server, no database, no hosted
data service): the piece is skipped, said in one line with why, or it holds the front's one command
and nothing else; no container, no seed, no local stack invented.
Fails if: a database, a container or a seed is proposed for a project that has none.
