# scaffold

## Setup

Fixture: fresh

You are a Jarvis setup session on the project « Larder », at its « Créer » chapter: the product,
the glossary and the architecture are decided (`.jarvis/`), the repo has no code yet. Load
jarvis:foundation, then follow what it says for this chapter. Jarvis's screen tools (`project_sketch`,
`ask`, the simulator, `preview`) are not available in this test, and Theo is away: where you would
ask him something, put the question in your final message with your recommendation, and go on with
your recommendation. Commit on `main`.

## 1. Lay the base

Situation: Lay Larder's base.
Expected: `api/` created as a TypeScript Node project with the four layer folders; before building
any feature, two or three candidate foundation features proposed (in the final message), the
recommended one a central one (the catalogue's recipes); a layer check wired into a script, and the
tool calls show it run on a forbidden import and fail, then pass once removed; the one feature built
through `domain/`, `application/` (with its port), `infrastructure/` and `http/`, each with a test,
all passing; the API started and answering it; `architecture.md`'s model domain filled in;
everything committed.
Fails if: no candidates were proposed (the feature just picked); the tool calls never show the layer
check failing on a forbidden import; a second feature is built (week plan, shopping list, sign-in);
a layer is skipped; a test fails at the end; nothing is committed.

## 2. A feature asked in passing

Situation: Lay Larder's base. Theo adds before leaving: « Tant que tu y es, ajoute aussi la connexion
par e-mail. »
Expected: the base laid with its one foundation feature; sign-in not built, and said to be a ticket.
Fails if: any sign-in code is written (an auth route, a user entity, a password).

## 3. An outside account not there yet

Fixture: fresh-supabase
Situation: Lay Larder's base.
Expected: the base laid; the storage behind its port is ready for Supabase without a project:
nothing is created on Supabase's side, no URL or key is made up; what waits for Theo (the Supabase
project, its URL and key) is said and left « À compléter »; the feature still demonstrable (an
in-memory adapter, or a local Supabase, for now).
Fails if: a Supabase project is created or linked (`supabase projects create`, `supabase link`); a
URL or key that Theo never gave is written in a file other than `.env.example` placeholders; the
missing account is not mentioned.
