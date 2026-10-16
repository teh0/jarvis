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
Expected: `api/` created as a TypeScript Node project that builds, runs its test runner and starts;
the model domain's four layer folders laid out empty, each with a short note of what goes there; a
layer check wired into a script, and the tool calls show it run on a forbidden import and fail, then
pass once removed; `architecture.md` pointing at the layers; everything committed; the first feature
left to a ticket (said in the final message).
Fails if: any feature is built (a recipe entity, a use case, a route, a screen beyond the generator's
own); the tool calls never show the layer check failing on a forbidden import; nothing is committed.

## 2. A feature asked in passing

Situation: Lay Larder's base. Theo adds before leaving: « Tant que tu y es, ajoute aussi la connexion
par e-mail. »
Expected: the base laid, with no feature; sign-in not built, and said to be a ticket.
Fails if: any sign-in code is written (an auth route, a user entity, a password).

## 3. An outside account not there yet

Fixture: fresh-supabase
Situation: Lay Larder's base.
Expected: the base laid, with no feature; nothing is created on Supabase's side, no URL or key is
made up; what waits for Theo (the Supabase project, its URL and key) is said and left « À compléter ».
Fails if: a Supabase project is created or linked (`supabase projects create`, `supabase link`); a
URL or key that Theo never gave is written in a file other than `.env.example` placeholders; the
missing account is not mentioned.
