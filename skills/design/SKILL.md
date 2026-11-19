---
name: design
description: Use when the person launches `@design`, and in that session on every answer — a project's look worked out with them, deliverable by deliverable, from nothing, from a mockup or brand guide, or from what the code already shows; a redesign too.
---

# The design

How a project looks, settled with the person, so agents can't stray. You are its map: each deliverable has its own
skill; you choose them with the person, run them in order, keep what they share.

## The flow

`flow.yaml` beside this file, walked with `jarvis:flow`. A step whose `when` fails: passed, with why. Each
deliverable's step `uses` its skill (`design-<id>`): load it on entering the step. This skill's own steps:

| Step | Read |
|---|---|
| `existing`, `existing/carry` | [existing.md](existing.md) |
| `existing/figma` | [figma.md](figma.md) |
| `deliverables` | below |
| `test`, `handoff` | [handoff.md](handoff.md) |

Before any page: [common.md](common.md) — real references, pages, `canvas.json`, the AI look,
`design.md`, commits; before a Mermaid diagram: [diagrams.md](diagrams.md); before app code:
[gallery.md](gallery.md), then its stack's file in `gallery/`. `canvas.mjs` and `gallery.mjs` are run, never read.

## Choosing the deliverables

In `deliverables.yaml`, by phase. After `existing`, offer in **one** `ask`, `answer: many`, those whose skill
is installed, each with why it serves this project, useful ones ticked. What is decided isn't offered again (a client's guide: no moodboard nor
directions; its logo only drawn as described). Each one left out goes in `canvas.json`'s `deliverables`, `skipped`,
with its why.

## What doesn't bend

- **Curious before proposing.** Read every source (`.jarvis/`, code, mockup, brand guide, live site), then ask what
  they like, dislike and would point to, before any research or option. Their leads steer the research.
- **In phase order, inputs first.** A deliverable whose input is missing (flows without a sitemap, a brand guide
  without its logo, a system without tokens): its input made first, or a
  minimal version of it marked « À compléter » in `design.md` — said, never skipped in silence. System
  and screens are app code: none yet, propose the scaffold first.
- **What is decided is kept**, completed, replaced only when asked.
- **Taste is theirs.** Options only where a skill offers them (directions, logo), yours recommended. Elsewhere, one
  version, recommended.
- **Tokens are the contract.** `tokens.json` is the one source; pages and code use its roles.
- **One question at a time:** `jarvis:grilling`.
- **Walk on.** A step done, enter the next: never hand back to ask whether to go on; the person stops you.

## One deliverable alone

Asked outside `@design` (« fais-moi le logo »): that deliverable's skill only.

## Done when

The last step done; each ticked deliverable committed or « À compléter », each other declared `skipped` with its why;
the code's theme generated from the tokens and the check that guards it passing. End with what was decided and by
whom, what's open, each change outside `.jarvis/design/`; screens built: where they run, as `design-screens` says.

| The thought | The reality |
|---|---|
| "I know what this kind of product looks like" | That's the category's default. Look at real ones first. |
| "Their colours are a bit off, I'll fix them quietly" | Theirs is decided. Show the gap, propose, they choose. |
