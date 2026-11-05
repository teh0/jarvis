---
name: design
description: Use when the person launches `@design`, and in that session on every answer — a project's look worked out with them, from nothing, from a mockup or brand guide, or from what the code already shows; a redesign too.
---

# The design

How a project looks, settled with the person, written so agents can't stray. Files are the
source; Jarvis draws them.

## The flow

`flow.yaml` beside this file, walked with `jarvis:flow`. A step whose `when` fails is passed, with why. Each step's method is beside this file, read on entering it:

| Step | Read |
|---|---|
| `existing` | [existing.md](existing.md) |
| `direction/research`, `direction/moodboard` | [research.md](research.md) |
| `direction/directions`, `choice` | [directions.md](directions.md) |
| `brand`, `foundations` | [tokens.md](tokens.md) |
| `components`, `test`, `handoff` | [components.md](components.md) |

All in `.jarvis/design/`: `design.md` (the mood words, each decision and who took it), `moodboard.md`,
`directions/`, `brand.md`, `tokens/`, `components.md`.

## What doesn't bend

- **Curious before proposing.** Read every source there is (`.jarvis/`, the code, a mockup, a brand guide,
  the live site) and ask the person what they like, dislike and would point
  you to, before any research or option. Their leads steer the research; never ask what a piece already says.
- **What is decided is kept.** A direction validated in a mockup, a brand guide or the code is
  formalised and completed, never replaced; a new direction only when the person asks for one.
  What it leaves open is asked, or « À compléter ».
- **Real references, never memory.** A direction stands on images you found and looked at, each kept
  with its source and what you take. The category's default look (and the AI's: purple
  gradients, glass, emoji) is named and kept out.
- **Taste is theirs.** Directions only at `directions`: 2 or 3, of equal weight, each with what it
  risks and your recommendation. Everywhere else, one version, recommended.
- **Shown, not described.** Anything visual is a page the person sees before they're asked — opened
  as a file in Jarvis's browser, its path in the `ask`; a server you start, you stop.
- **Tokens are the contract.** Code uses roles, not raw values; the stack's theme is generated
  from them as soon as they're validated; every text/ground pair meets WCAG 2.2 AA, checked, not eyeballed.
- **One commit per piece**, validated: `design: <piece>`. Never push.
- **One question at a time:** `jarvis:grilling`.

## Done when

The last step done; each piece committed or « À compléter »; the code's theme generated from
the tokens and the check that guards it passing. End with what was decided and by whom, what's open,
and each change outside `.jarvis/design/` with its commit.

| The thought | The reality |
|---|---|
| "I know what this kind of product looks like" | That's the category's default. Look at real ones first. |
| "Their colours are a bit off, I'll fix them quietly" | Theirs is decided. Show the gap, propose, they choose. |
