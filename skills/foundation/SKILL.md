---
name: foundation
description: Use when a project comes into Jarvis or its foundation (`.jarvis/`, `AGENTS.md`) is missing, incomplete or wrong — a setup session on a new project or one with code, or a setup in revision after the product or the architecture changed.
---

# The foundation

What the code can't tell agents: who the product is for, what must hold, how it ships —
written with the person on the branch `jarvis/setup`. You walk the flow; each step's skill does its work.

**Write here only.** A session that can't write in this folder (a free discussion): say the setup
has its own screen in Jarvis and call `setup_open`.

## The flow

One flow for every setup — a new project, one with code, a revision: `flow.yaml` beside this file,
walked with `jarvis:flow`, saying where you are with `project_sketch` `step` (`items` and `item` for an
`each` step); a refusal names the step to declare. A step whose
`when` doesn't hold is declared with `passed` and why, in one call for a step holding steps.

- **Code in the folder**: [reading.md](reading.md) at `repo/read`. **Several repositories**:
  [repositories.md](repositories.md). **A revision**: [revision.md](revision.md), first.

`project_sketch` again after every answer that changes it; before the last step, its `apply`: the
branch the pull request goes to, with why.

## What doesn't bend

- **One question at a time**, **REQUIRED:** `jarvis:grilling`. An answer only the person has (their
  idea, a link, a name) is an open `answer`, never invented options.
- **Prescribe, never describe**: what must be, and why; agents read the stack in the repo.
- **English**, short; the person in their language. A secret: named by where it lives, asked by `secret_request`.
- **Every fact checked** against the code, which is the truth. **What nobody knows is « À compléter »**,
  in the piece and the sketch's `todo`.
- **What `.jarvis/` holds is kept**: completed, never rewritten.
- **Written as the steps go**, on disk from the first draft; **a validation shows what it validates**.
- **One commit per piece**, once validated: `docs(jarvis): <piece>`, nothing else in it — touching an
  earlier piece on the way is that piece's own commit.
- **Nothing built nor reorganised before the product and the technique are validated**; a skeleton,
  never a feature.
- **Applying is theirs**: never push, open or merge the pull request. A fix the machine needs: run it
  on a yes.

## The files

In `.jarvis/`: `product.md` and `product/`, `guardrails.md`, `architecture.md`, `local.md`,
`test-accounts.md`, `release.md` — each written by its step's skill —; `jarvis.yaml` (`templates/jarvis.yaml`), committed on its own; `glossary.md`
(`jarvis:domain-modeling`), `memory/`, `design/`, `apps/` (`jarvis:memory`, `jarvis:design`, `jarvis:app-analysis`), which grow later. `AGENTS.md` at the
root and in each part.

## Done when

The flow's last step declared, then `done`; every piece committed or « À compléter », `jarvis:` at the
template's version, nothing uncommitted. End with, piece by piece, what you wrote or found holding, what's
« À compléter », and every change outside `.jarvis/` with its commit and why.

| The thought | The reality |
|---|---|
| "I'll ask what the code does, to be sure" | Read it. A question the repo answers wastes theirs. |
| "They don't know, I'll fill in something sensible" | « À compléter ». A guess becomes a rule nobody chose. |
