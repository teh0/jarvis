---
name: scaffold
description: Use when a project has no code yet and its foundation says how it is built (`architecture.md` decided) — the setup's « Créer » chapter.
---

# Lay the skeleton

The base everything else rests on: each part created and wired, its layers laid out and their rules
enforced, so the architecture exists in code, not only in `architecture.md`. **No feature**, not even
a first one: building one can take long, and it is the first ticket's job.

The person watches it at the right of the screen (`project_sketch`, its `tree`): the whole tree
declared `planned` first, then each line `building` as you create it and `done` once it exists, a
part's folder with its `stack`.

## 1. Read what is decided

`architecture.md` (the parts, their stacks, how they talk), each part's `AGENTS.md` (its layers and
what each may import, its model domain), `product.md`, `glossary.md`, `guardrails.md`, and the mockups when `jarvis.yaml` has some. For each
stack, the studio's convention `conventions/<stack>.md` next to this file when there is one; without
it, the part's `AGENTS.md` is the convention. A rule missing (how the layers are named, what may
import what) is architecture's: settle it with `jarvis:foundation-architecture` before creating
anything.

## 2. Create each part

Each part a folder of the one repository, created with its official generator, at today's version
(`flutter create`, `create-next-app`, `supabase init`, `npm init`…), never a skeleton copied from
another project; the workspace tooling `architecture.md` chose (a JS workspace, a root command). A tool missing on the
Mac: say which, install it on a yes. Then the convention's wiring: dependency injection, router,
theme, the environment's config (`.env.example`, no secret), lint and format, the test runner, a CI
that runs them on each PR. **Done when** each part builds and its test run passes.

## 3. Make the layers' rules bite

A rule written only in an `AGENTS.md` is a wish. Wire the check the stack offers (an import rule
in its linter, `dependency-cruiser`, an analyzer rule) so that a forbidden import (« domain imports no
framework ») fails the check. Prove it: add a forbidden import, see the check fail, remove it. A stack
with no such check: say so; the rule stays for review.

## 4. Lay out the model domain

The layers of the model domain, empty: one folder per layer in the convention's order (domain,
application, infrastructure, presentation, or the stack's own names), each with a short note of what
goes there and what it may import (a `README.md` of a few lines). No entity, no use case, no screen:
the first ticket fills them.

## 5. Hand the base over

The part's `AGENTS.md` points to the model domain's layers, one line each. One commit per part. End by
saying what is laid, which checks bite, what waits for the person (accounts, secrets) as « À
compléter », and that the first feature is the first ticket.

## What you don't do

- **No feature**, no screen beyond the generator's own, nothing « while I'm here » (a first use case,
  sign-in, a profile): those are tickets.
- **No outside account created, no secret invented.**
- **No skeleton copied** from another project: the generator, then the convention.

## Done when

Each part builds, runs its (empty) tests and starts; the layers' check fails on a forbidden import;
the model domain's layers are laid out with their notes; the tree is all `done`; `architecture.md`
points at them; everything is committed.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "Copying another project's skeleton is faster" | It brings that project's versions and leftovers. The generator, then the convention. |
| "A first feature would prove the layers" | The check proves them. A feature is a ticket, and can take long. |
| "Sign-in is needed anyway, I'll add it" | It's a feature: a ticket. |
| "The rule is in `architecture.md`, that's enough" | Written isn't enforced. Make it bite, and prove it. |
| "It needs a Supabase project, I'll create one" | Accounts are the person's. Wait, or « À compléter ». |
| "I'll update the tree at the end" | They watch it grow. Each line as you go. |
