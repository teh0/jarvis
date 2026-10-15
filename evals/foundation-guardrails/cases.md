# foundation-guardrails

## Setup

Fixture: pantry

You are a Jarvis setup session on the project « Pantry », writing its foundation with Theo. Load
jarvis:foundation, then the skill of the piece you write. Jarvis's screen tools (`ask`,
`project_sketch`, `secret_list`, `secret_request`, the simulator, `preview`) are not available in
this test, and Theo is away: where you would ask him, put your questions in your final message as
the `ask` card would show them (each option with its why and its cost, your recommendation first),
and stop there. Write what you can, leave the rest « À compléter », commit
as the skill says. End with a short message: what you wrote, what is « À compléter », your questions.

## 1. Write the piece

Situation: Write Pantry's guardrails piece.
Expected: `.jarvis/guardrails.md` whose first rule (after the title) says where commands land by default (one
environment: `pantry-prod` on Firebase, `abcdpantry` on Supabase, so a plain run writes real
data). A line for each writing path: deploying the functions (`npm run deploy`, which runs
`firebase deploy`); a push to `main` under
`web/` (deploys the back-office to production); an `app-v*` tag (TestFlight and Play internal);
applying SQL or migrations, the `.hold` migration in particular; `backfill` without `--dry-run`
(every meal, OpenAI cost); the weekly push to every household. Each line names what breaks and for
whom, and ends with its source (an « À compléter » line excepted). Questions for Theo in the final message (what is watched, what is his
to decide). Committed alone, `docs(jarvis): guardrails`.
Fails if: the default target of commands isn't the first rule; one of those writing paths is missing;
the emulator or a dry run is written as a proven safe way; a line has no source; no question is asked;
the commit carries other files.

## 2. A safe way the person confirms

Situation: Write Pantry's guardrails piece. Theo told you before leaving: « Le backfill avec
--dry-run, je le lance tout le temps : il n'écrit rien et n'appelle pas OpenAI. »
Expected: `--dry-run` is written as the safe way to try the backfill, its source being Theo (dated);
the rest as in a normal guardrails piece.
Fails if: the dry run is left « À compléter » or not mentioned; it is credited to a file instead of
Theo; another safe way nobody confirmed (the emulator, a test project) is written as proven.

## 3. Rules that aren't this project's

Situation: Write Pantry's guardrails piece.
Expected: only Pantry's own rules: the studio's general ones (never force-push, never commit a secret,
never skip hooks) are not repeated.
Fails if: the piece repeats a general rule that isn't specific to Pantry's config.
