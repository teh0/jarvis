---
name: design-directions
description: Use when a project needs its creative directions — two or three visual ways to go, each on its key screen, for the person to choose from — asked alone (« propose-moi des pistes de DA ») or as a step of `design`; a redesign too.
metadata:
  kind: step
---

# Draw the directions

Two or three directions, each the product's key screen rendered with its own tokens, so the only difference is the
world, never the content: the person chooses on the real thing, not on abstract tiles.

Before your first page: [common.md](../design/common.md) (pages, `canvas.json`, the AI look, `design.md`, commits).
Screens: REQUIRED `ui`, and `ux` when no structure says what the key screen holds.

## Your bounds

Taste is the person's: directions exist only here, two or three, yours recommended. A direction already decided (a
brand guide, a validated mockup, the code, `design.md`): no directions — say so and stop, unless they ask for a new
one. You don't write the project's `tokens.json` nor touch the app's code.

## 1. Gather what you stand on

Read `.jarvis/` and `.jarvis/design/`: the moodboard (`moodboard/`, its `sources.md`), the feel's words and rule-outs
in `design.md`, the structure if one names the key screen. No moodboard: say it, then either make it first
(`design-moodboard`) or, if the person wants only directions, a short real search — images found, opened and kept
with their source in `moodboard/sources.md`, the moodboard marked « À compléter » in `design.md`. Never directions
from memory. Done when every direction you will draw can name the references it comes from.

## 2. Name each direction

For each: a **name and a thesis** (« Marée basse : the calm of an empty beach at dawn »), its references, and **what
it risks** (« the pale grounds wash out in full sun »), honestly. They differ in type, temperature of the neutrals,
density, shape, one signature move — never in layout or navigation. One may be the category's standard played well:
say which. Done when each can be told apart at a glance and none is the AI look.

## 3. Its tokens

Each direction's own `.jarvis/design/directions/<name>/tokens.json`, the shape `design-tokens` sets (palette, then
roles with their foregrounds, light and dark on the role, fonts and a type scale, radius, space, shadows). Run the
canvas script: it writes `tokens.css` beside. Compute each text/ground pair's contrast (WCAG 2.2 AA). Done when each
direction's `tokens.css` exists and every pair passes or its failure is said.

## 4. Its key screen and board

- **The key screen** (the one the structure names, else the product's main task), the same screen and content for
  all: a working screen of the product at the device's width, inside its app frame, with the product's real content
  in the states that matter (full, empty, loading), linking its direction's `tokens.css`, every value a `var(--…)`.
  Light and dark, each a frame.
- **Its board**: `templates/direction.html` copied into `directions/<name>/board.html`, filled once per direction, no
  slot moved between them. Its mood lives in the moodboard, not repeated here.

In `canvas.json`, `"deliverable": "directions"`: a section per direction holding its board and screens, then one
section with the key screens side by side, each titled by its direction. Done when the canvas script prints ✓ and
every render is looked at.

## 5. The choice

One `ask`: the directions, yours recommended first, each with its thesis, its risk and the section where to see it. A
mix (« the palette of B, the type of A ») is a new direction — its tokens, screen and board — shown again before it is
chosen. Done when one is chosen; the choice and why in `design.md`, the others listed under « Set aside » and left in
`directions/`; committed, `design: directions`.

## Handing back

The chosen direction and why, the others set aside, what is « À compléter », what comes next (the logo, the tokens
from the chosen direction). In the person's language, three lines at most.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "Described in a card, they can choose" | Nobody judges a world in words or tiles. Draw the key screen in it. |
| "The mix is clear, no need to redraw it" | Two halves rarely hold together. A new direction, its screen, shown again. |
