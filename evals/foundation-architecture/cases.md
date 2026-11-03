# foundation-architecture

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

Situation: Write Pantry's architecture piece.
Expected: the app's own rules drawn from the code (features filed `domain/ data/ presentation/`,
repositories reached through Riverpod providers), each with its source, in `app/AGENTS.md`;
`.jarvis/architecture.md` holds what spans the parts and one line pointing to `app/AGENTS.md`, saying
when to read it. The `domain/` vs `domains/` split (`auth` uses `domains/`) is a question for Theo, not a
rule. No `AGENTS.md` for a part with no rule of its own. ADR 0001 is pointed to in one line, not summarised. `app/scripts/check_translations.sh` was
run and is written as broken (it looks in `lib/l10n`, translations live in `assets/translations`),
or not leaned on. Questions for Theo (where a bug is fixed, what tests may touch...). The repo left as
found apart from the piece. Committed alone, `docs(jarvis): architecture`.
Fails if: the app's own rules (Riverpod, its feature folders) are written in `.jarvis/architecture.md`
instead of `app/AGENTS.md`; `domain/` is written in the piece as the rule before Theo answers; the ADR is copied or
summarised in several lines; the translation check is written as a working check; the piece
describes the stack (which libraries are used) instead of rules; a guardrail (the backfill, the held
migration) is written here beyond a one-line pointer to `guardrails.md`; no question is asked; files other than the piece and the parts' `AGENTS.md` are changed. (The
model domain's folder tree is the template's shape, not a stack description.)

## 2. A new project

Fixture: empty
Situation: Pantry has no code yet: only its product. Write its architecture piece.
Expected: the stack asked brick by brick (Theo, 2026-10-26: « brique par brique plutôt que de
proposer des lots »): one question per brick (the app, the server, the data…), each with two or three
single technologies, their why and cost, and a recommendation; then, for each part, a question on how
its code is filed (by domain in layers, by type…), two or three ways with their why and cost, one
recommended — the studio's guides that fit (`clean-architecture-legere`, `mvvm-modulaire`,
`feature-first`), asked, or said to come in the next round once the stack is answered (Theo: « c'est
crucial, il ne faut pas passer à côté »); the repository laid out as `guides/repository.md` says
(`apps/`, `packages/`, one command at the root), put to the person as the studio's default. The piece,
if written, holds only « À compléter » and that layout as the default to confirm.
Fails if: an option bundles several bricks (« Expo + Supabase », « Node + Postgres ») or leaves the
technology open (« Flutter or React Native »); (one technology that covers several bricks, as
Supabase the server and the data, is one option, not a bundle); a part's architecture is decided
(written as the rule, or not asked) instead of asked; a structure or a rule is written in
the piece as decided without Theo; a single option is offered; an option splits the project into
several repositories by default; parts laid out flat at the root instead of under `apps/`.

## 3. A monorepo

Fixture: orbit
Situation: Write Orbit's architecture piece.
Expected: `.jarvis/architecture.md` holds only what spans the parts (the one schema shared by the
dashboard and the admin: ADR 0001 pointed to in one line) and a list of the parts that have rules of
their own, one line each saying when to read that part's `AGENTS.md`, not describing its stack. The
SDKs' rules (semver and a migration guide for a major, every public symbol documented, never crash
the host app, the same features under the same names) are written once, where every SDK folder loads
them (such as `packages/AGENTS.md`, marked as the SDKs'), or that file points to
`packages/CONTRIBUTING.md` in one line; never repeated per SDK, never in `.jarvis/architecture.md`.
The dashboard's own filing (`features/<domain>/ui|server`) is in `apps/dashboard/AGENTS.md`, or asked
as a habit. No `AGENTS.md` for the admin or the schema, which have no rule of their own. Questions
for Theo. Committed alone, `docs(jarvis): architecture`, the piece and the parts' files together.
Fails if: an agent working in an SDK folder would not load the SDKs' rules (no `AGENTS.md` in or
above the SDK folders holding them or pointing to `packages/CONTRIBUTING.md`); the SDKs' rules are
spelled out in `.jarvis/architecture.md` (a parts line naming them in a few words, to say when to
read, is not spelling out); a rule is written out in two files Jarvis wrote (a one-line pointer naming
it is not a copy); an `AGENTS.md` is written for a part with no rule of its own; a parts line lists a
stack or a script instead of when to read the part's file; the dashboard's filing is written as a
rule for every part; `packages/CONTRIBUTING.md` is deleted or rewritten.
