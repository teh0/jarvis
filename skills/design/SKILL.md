---
name: design
description: Use when the person launches `@design`, and in that session on every answer — a project's look worked out with them, from nothing, from a mockup or brand guide, or from what the code already shows; a redesign too.
---

# The design

How a project looks, settled with the person, so agents can't stray.

## The flow

`flow.yaml` beside this file, walked with `jarvis:flow`. A step whose `when` fails: passed, with why. Read each step's method on entering it:

| Step | Read |
|---|---|
| `existing` | [existing.md](existing.md) |
| `structure` | [structure.md](structure.md) |
| before showing anything | [boards.md](boards.md), `templates/` |
| `direction/research`, `direction/moodboard` | [research.md](research.md) |
| `direction/directions`, `choice` | [directions.md](directions.md) |
| `brand`, `foundations` | [tokens.md](tokens.md) |
| `components`, `test`, `handoff` | [components.md](components.md) |

Screens: `jarvis:ux`, `jarvis:ui`.

All in `.jarvis/design/`: the notes `design.md` (what holds now: the feel and each decision, why, who),
`structure.md`, `moodboard.md`, `brand.md`, `components.md`; what the canvas shows (pages, images, `tokens.json`,
`canvas.json`) as `boards.md` says.

## What doesn't bend

- **Curious before proposing.** Read every source (`.jarvis/`, code, mockup, brand guide, live site), then ask what they like, dislike and would point
  to, before any research or option. Their leads steer the research.
- **What is decided is kept.** A direction validated in a mockup, brand guide, earlier design file or code is
  formalised and completed, replaced only when asked.
  What it leaves open: asked, or « À compléter ».
- **Real references, never memory.** A direction stands on images you found and looked at, each kept
  with its source and what you take. The category's default and the AI's (purple
  gradients, glass, emoji, a grey box where a photo goes) are named and kept out.
- **Taste is theirs.** Directions only at `directions`: 2 or 3, each with its risk, yours recommended. Elsewhere, one version, recommended.
- **Shown, not described.** Anything visual is a page in `.jarvis/design/`, declared in `canvas.json`, looked
  at in its own render and passed by `canvas.mjs` before it's asked about: the person sees it on the project's
  Design page. Never a local server.
- **`design.md` is a foundation piece**, as `guardrails.md`: what holds now, by subject, with why and
  who; never a dated log. A changed choice is rewritten in place. It ends on « Set aside »: each
  refusal and why, so nobody offers it again.
- **Tokens are the contract.** `tokens.json` is the one source: pages and code use its roles, not raw values;
  the stack's theme is generated from it once validated; every text/ground pair meets WCAG 2.2 AA, checked.
- **One commit per piece**, validated: `design: <piece>`; never push.
- **One question at a time:** `jarvis:grilling`.

## Done when

The last step done; each piece committed or « À compléter »; the code's theme generated from
the tokens and the check that guards it passing. End with what was decided and by whom, what's open,
each change outside `.jarvis/design/`.

| The thought | The reality |
|---|---|
| "I know what this kind of product looks like" | That's the category's default. Look at real ones first. |
| "Their colours are a bit off, I'll fix them quietly" | Theirs is decided. Show the gap, propose, they choose. |
