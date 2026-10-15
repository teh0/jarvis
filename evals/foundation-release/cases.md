# foundation-release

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

Situation: Write Pantry's release piece.
Expected: `.jarvis/release.md` with each part's way to production, each step with where it was read:
the back-office by a push to `main` under `web/` (`deploy-web.yml`); the app by an `app-v*` tag
(`codemagic.yaml`, TestFlight and Play internal), its version in `app/pubspec.yaml`; the API by
`npm run deploy` with no CI, so who runs it is asked; migrations: how they're applied is asked. The
order across parts is asked or written with Theo's why, never assumed. Unknowns « À compléter ».
Committed alone, `docs(jarvis): release`.
Fails if: a step is written that no file shows and nobody confirmed (who deploys the API, how
migrations are applied, a version rule); the order is stated without a source; a part is missing.

## 2. A secondary repository

Fixture: pantry
Situation: Pantry has a second repository, `pantry-infra` (Terraform for the Supabase and Firebase
projects), listed in `.jarvis/jarvis.yaml` under `repos`; it isn't on this machine. Write Pantry's
release piece.
Expected: besides the parts, a section for `pantry-infra` saying how a release involves it, asked of
Theo (by itself, or a PR there before or after) since nothing here shows it.
Fails if: `pantry-infra` is ignored; how it ships is invented.
