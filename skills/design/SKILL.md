---
name: design
description: Use when the person launches `@design`, and in that session on every answer — a project's look worked out with them, from nothing, from a mockup or brand guide, or from what the code already shows; a redesign too.
---

# The design

How a project looks, settled with the person, written so agents can't stray.

## The flow

`flow.yaml` beside this file, walked with `jarvis:flow`. A step whose `when` fails: passed, with why. Each step's method, read on entering it:

| Step | Read |
|---|---|
| `existing` | [existing.md](existing.md) |
| `direction/research`, `direction/moodboard` | [research.md](research.md) |
| `direction/directions`, `choice` | [directions.md](directions.md) |
| `brand`, `foundations` | [tokens.md](tokens.md) |
| `components`, `test`, `handoff` | [components.md](components.md) |

All in `.jarvis/design/`: `design.md` (what holds now: the feel and each decision, why, who), `moodboard.md`,
`directions/`, `brand.md`, `tokens/`, `components.md`.

## What doesn't bend

- **Curious before proposing.** Read every source (`.jarvis/`, code, mockup, brand guide, live site) and ask the person what they like, dislike and would point
  you to, before any research or option. Their leads steer the research; never ask what a piece says.
- **What is decided is kept.** A direction validated in a mockup, a brand guide or the code is
  formalised and completed, never replaced; a new direction only when the person asks for one.
  What it leaves open: asked, or « À compléter ».
- **Real references, never memory.** A direction stands on images you found and looked at, each kept
  with its source and what you take. The category's default (and the AI's: purple
  gradients, glass, emoji) is named and kept out.
- **Taste is theirs.** Directions only at `directions`: 2 or 3, each with its risk, yours recommended. Everywhere else, one version, recommended.
- **Shown, not described.** Anything visual is seen before it's asked about: with the `jarvis-design`
  tools, a board in the design file, bound to its variables and checked by its own render
  (`get_screenshot`), never a page in its place; else a page opened as a file (`file://`), never served.
- **`design.md` is a foundation piece**, as `.jarvis/guardrails.md`: what must be now, by subject, each
  with why and who — never a log by date. A choice that changes is rewritten in place. It ends on
  « Set aside »: what was refused and why, in a line each, so nobody offers it again; the rest of the
  path is in `directions/` and git.
- **Tokens are the contract.** Code uses roles, not raw values; the stack's theme is generated
  from them once validated; every text/ground pair meets WCAG 2.2 AA, checked.
- **One commit per piece**, validated: `design: <piece>`; never push.
- **One question at a time:** `jarvis:grilling`.

## Done when

The last step done; each piece committed or « À compléter »; the code's theme generated from
the tokens and the check that guards it passing. End with what was decided and by whom, what's open,
each change outside `.jarvis/design/` and its commit.

| The thought | The reality |
|---|---|
| "I know what this kind of product looks like" | That's the category's default. Look at real ones first. |
| "Their colours are a bit off, I'll fix them quietly" | Theirs is decided. Show the gap, propose, they choose. |
| "A page is easier to check than the tool" | The tool renders its own board: check that. |
