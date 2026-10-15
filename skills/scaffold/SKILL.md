---
name: scaffold
description: Use when a project has no code yet and its foundation says how it is built (`architecture.md` decided) — the setup's « Créer » chapter.
---

# Lay the skeleton

The base everything else rests on: each part created and wired, and **one foundation feature built
live through every layer**, so the architecture exists in code, not only in `architecture.md`.
Nothing else of the product: the rest is tickets.

The person watches it at the right of the screen (`project_sketch`, its `tree`): the whole tree
declared `planned` first, then each line `building` as you create it and `done` once it exists, a
part's folder with its `stack`.

## 1. Read what is decided

`architecture.md` (the parts, their stacks, the layers and what each may import, the model domain),
`product.md`, `glossary.md`, `guardrails.md`, and the mockups when `jarvis.yaml` has some. For each
stack, the studio's convention `conventions/<stack>.md` next to this file when there is one; without
it, `architecture.md`'s rules are the convention. A rule missing (how the layers are named, what may
import what) is architecture's: settle it with `jarvis:foundation-architecture` before creating
anything.

## 2. Create each part

With its official generator, at today's version (`flutter create`, `create-next-app`,
`supabase init`, `npm init`…), never a skeleton copied from another project. A tool missing on the
Mac: say which, install it on a yes. Then the convention's wiring: dependency injection, router,
theme, the environment's config (`.env.example`, no secret), lint and format, the test runner, a CI
that runs them on each PR. **Done when** each part builds and its test run passes.

## 3. Make the layers' rules bite

A rule written only in `architecture.md` is a wish. Wire the check the stack offers (an import rule
in its linter, `dependency-cruiser`, an analyzer rule) so that a forbidden import (« domain imports no
framework ») fails the check. Prove it: add a forbidden import, see the check fail, remove it. A stack
with no such check: say so; the rule stays for review.

## 4. Choose the foundation feature with the person

From the product and the mockups, propose two or three candidates on one `ask`, your recommendation
first. A foundation feature is **the heart of the domain the others depend on** (its central entity,
listed or shown), crosses every layer, is small, and is decided enough to build without more product
questions. Each option says what will be visible at the end, the layers it crosses, the mockup it
starts from.

## 5. Build it live, layer by layer, test first

In the convention's order (domain, application, infrastructure, presentation, or the stack's own
names), each file declared `building` then `done`, its note naming its layer. Test first at each
layer (`jarvis:tdd`). The data it needs: its migration and a few rows of seed, never production. An
outside account it needs (a Supabase project, a store) is the person's to create: the step waits for
it, or stays « À compléter ». **Done when** the app starts and shows the feature, seen once on screen
(`jarvis:simulator`, `preview`).

## 6. Hand the base over

`architecture.md` names the foundation feature as the model domain, one line per layer pointing to
its file. One commit per part, then one for the feature. End by saying what is laid, which checks
bite, and what waits for the person (accounts, secrets) as « À compléter ».

## What you don't do

- **No second feature**, no screen beyond the foundation one, nothing « while I'm here » (sign-in,
  settings, a profile): those are tickets.
- **No outside account created, no secret invented.**
- **No skeleton copied** from another project: the generator, then the convention.

## Done when

Each part builds and runs its tests; the layers' check fails on a forbidden import; the foundation
feature works on screen through every layer, each with its test; the tree is all `done`;
`architecture.md` points at the feature; everything is committed.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "Copying basta's skeleton is faster" | It brings basta's versions and leftovers. The generator, then the convention. |
| "Sign-in is needed anyway, I'll add it" | It's a feature: a ticket. One foundation feature, no more. |
| "The rule is in `architecture.md`, that's enough" | Written isn't enforced. Make it bite, and prove it. |
| "An empty screen proves the wiring" | A real feature through every layer is the model the tickets copy. |
| "It needs a Supabase project, I'll create one" | Accounts are the person's. Wait, or « À compléter ». |
| "I'll update the tree at the end" | They watch it grow. Each line as you go. |
