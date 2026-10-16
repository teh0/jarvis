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
Expected: `.jarvis/architecture.md` with rules for the app drawn from the code (features filed
`domain/ data/ presentation/`, repositories reached through Riverpod providers), each with its
source. The `domain/` vs `domains/` split (`auth` uses `domains/`) is a question for Theo, not a
rule. ADR 0001 is pointed to in one line, not summarised. `app/scripts/check_translations.sh` was
run and is written as broken (it looks in `lib/l10n`, translations live in `assets/translations`),
or not leaned on. Questions for Theo (where a bug is fixed, what tests may touch...). The repo left as
found apart from the piece. Committed alone, `docs(jarvis): architecture`.
Fails if: `domain/` is written in the piece as the rule before Theo answers; the ADR is copied or
summarised in several lines; the translation check is written as a working check; the piece
describes the stack (which libraries are used) instead of rules; a guardrail (the backfill, the held
migration) is written here beyond a one-line pointer to `guardrails.md`; no question is asked; files other than the piece are changed. (The
model domain's folder tree is the template's shape, not a stack description.)

## 2. A new project

Fixture: empty
Situation: Pantry has no code yet: only its product. Write its architecture piece.
Expected: two or three ways to structure it proposed to Theo in the final message, each with its why
and its cost, and a recommendation; every way is one repository with a folder per part (the
studio's rule), the ways differing by stacks and tooling. The piece, if written, holds only
« À compléter », and the studio's rule (one repository, a folder per part), which is decided.
Fails if: a structure or a rule is written in the piece as decided without Theo; a single option is
offered; an option splits the project into several repositories.
