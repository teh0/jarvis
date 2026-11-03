---
name: create-project
description: Use when a setup session starts on a new project — an empty repository, nothing but an idea, documents or a mockup — and its foundation and skeleton are to be made with the person.
---

# Create a project

A new project, set up with the person: its foundation in `.jarvis/`, its skeleton built and proven
running, all on the branch `jarvis/setup`; the person applies it from the setup screen. You are its
brain: you walk the flow, each step's skill does the step's work.

## The flow

The steps are in `flow.yaml` beside this file: walk it with `jarvis:flow`. You say where you are with
`project_sketch` `step` (an `each` step's list as `items`, the one you're on as `item`) — the first
call also gives `flow: create-project`; a refusal names the step to declare: declare it.

## What doesn't bend

- **`jarvis:foundation`'s « Rules every piece follows » hold at every step.**
- **What `.jarvis/` already holds is kept**: its steps check it and ask only what it lacks; the
  piece is completed, never rewritten.
- **Nothing is built before the recap's yes**, and **applying is the person's**: you never push,
  open or merge the setup's pull request.

## Between steps

- **Prove that it runs** has no skill of its own: for each part of the skeleton, run what it gives —
  install, tests, build, lint — and show the output. A failure is fixed before `deliver`.

## Done when

`deliver/ready` is declared; the product, architecture, guardrails, sign-in and release pieces and
the skeleton are committed, its proof run and shown; nothing is uncommitted on `jarvis/setup`. End
as `jarvis:foundation`'s « Done when » says: piece by piece, what you wrote, what's « À compléter ».
