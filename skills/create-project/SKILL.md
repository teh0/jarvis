---
name: create-project
description: Use when a setup session starts on a new project — an empty repository, nothing but an idea, documents or a mockup — and its foundation and skeleton are to be made with the person.
---

# Create a project

A new project, set up with the person: its foundation in `.jarvis/` and a skeleton ready for its
first use case, all on the branch `jarvis/setup`; the person applies it from the setup screen. You are its
brain: you walk the flow, each step's skill does the step's work.

## The flow

The steps are in `flow.yaml` beside this file: walk it with `jarvis:flow`. You say where you are with
`project_sketch` `step` (an `each` step's list as `items`, the one you're on as `item`) — the first
call also gives `flow: create-project`; a refusal names the step to declare: declare it.

## What doesn't bend

- **`jarvis:foundation`'s « Rules every piece follows » hold at every step.**
- **What `.jarvis/` already holds is kept**: its steps check it and ask only what it lacks; the
  piece is completed, never rewritten.
- **A piece is written as its steps go**: on disk from its first draft, completed after every answer
  — the person watches it written beside the conversation —, committed once validated.
- **A validation shows what it validates**: the piece as it stands, its main lines in your message,
  never a « does it suit you? » on something they haven't seen.
- **Nothing is built before the person validated the product and the technique**, and **applying is
  theirs**: you never push, open or merge the setup's pull request.
- **The skeleton stays a skeleton**: what the first use case needs to start — the layout, each part's
  starting code, the root commands —, never a feature.

## Done when

`build` is declared; the product, architecture, guardrails, sign-in and release pieces (and the
local one, when it applies) and the skeleton are committed; nothing is uncommitted on `jarvis/setup`. End
as `jarvis:foundation`'s « Done when » says: piece by piece, what you wrote, what's « À compléter ».
