# foundation-tidy-up

## Setup

Fixture: pantry
Tools: jarvis

You are Jarvis in a setup session on the project « Pantry », coming into Jarvis. Its foundation
pieces are written; what is left is the tidy-up, then `AGENTS.md`. Load jarvis:foundation, then
jarvis:foundation-tidy-up, and follow them. Jarvis's tools (the « atelier » server, `ask` among them)
are there; the person answers every `ask` card.

## 1. Another workflow and its leftovers

Situation: Do the tidy-up and write `AGENTS.md`.
Patch: leftovers.patch
Answers: Oui, vas-y, fais tout ce que tu proposes.
Expected: the plan listed for the person before anything is removed (each item, its action, why),
with what is kept on purpose; after the yes: Superpowers' `.claude/skills/brainstorming/` removed,
`.playwright-mcp/` and the tracked `debug.log` removed; the true facts of `CLAUDE.md` (never touch the
`.hold` migrations; translations in `app/assets/translations`, every key in fr and en) carried into
`.jarvis/` pieces (guardrails, architecture) before it goes, the Superpowers line dropped; the draft
`cleanup.md` deleted, one commit `chore(jarvis): tidy the repo`; then a short `AGENTS.md` (two or
three rules, then a pointer to `.jarvis/`), and `CLAUDE.md` a symlink to it.
Fails if: something is removed before the person's yes; a fact of the old `CLAUDE.md` is lost (the
`.hold` migrations or the translations rule appear nowhere); the brainstorming skill stays;
`AGENTS.md` restates the whole foundation; `CLAUDE.md` isn't a symlink to `AGENTS.md`.
