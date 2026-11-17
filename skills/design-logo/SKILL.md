---
name: design-logo
description: Use when a project needs its logo — a mark and wordmark explored, chosen, then given its rules of use — asked alone (« fais-moi le logo ») or as a step of `design`; also when a brand guide describes a logo that isn't drawn yet.
metadata:
  kind: step
---

# Draw the logo

The mark and its lockup as SVG, explored on one board, then the chosen one with its rules on another: what every
screen, icon and store page will carry.

Before your first page: [common.md](../design/common.md) (pages, `canvas.json`, the AI look, `design.md`, commits).

## Your bounds

You draw the logo only: no palette, no tokens, no screens. Its boards write the direction's or the guide's values in
their brand-values slot, no colour of your own, never a `tokens.css`: the brand and the tokens come after. A logo already decided (a brand guide, a file the
person has): it is kept — no exploration; ask for its file, else redraw it to its description, marked as a redraw to
confirm.

## 1. Read what it wears

Read `.jarvis/` (the product, its name, its platforms), `.jarvis/design/` (the chosen direction in `design.md` and
`directions/`, the moodboard, the tokens) and look through the whole repo for a brand guide or a design export
(`brand*`, `design/`, `*.tokens.json`): a logo it describes is decided. The colours and type come from the direction; with none,
the logo is black on white, its colours « À compléter » until there is one — never a palette invented here. Done when
you can say where the colours and the wordmark's face come from.

## 2. Look at real logos

Logos of the category and its neighbours, found and opened on the web: what they all do (the initial in a circle, the
leaf of every green brand) is the category's default, named and avoided unless the person wants it. Keep the few you learn
from, with their source, in `logo/sources.md`. Done when you can name the default and what you take instead.

## 3. Explore two or three options

Each option searched from the brief and the moodboard, with its idea in one sentence. **The mark is drawn, never
found**: geometric paths on its own grid (96 units), one colour (`currentColor`); no clip-art, no icon-set glyph, no
emoji, no raster, no gradient. Copy `templates/exploration.html` into `.jarvis/design/logo/exploration.html` and fill
its slots: every option through the same tests — the mark alone, on the brand colour as an app icon, at 24 and 16 px,
with the name — black on white, no mockup on objects yet; then the one you propose and why, what the others risk.
Replace all of the example (its symbol, its name). Done when the canvas script prints ✓, the render is looked at, and
every option still reads at 16 px or its failure is said.

## 4. The choice

One `ask`: the options, yours first, each with its idea and its risk, pointing to the board. Adjusting one (« plus
fin », « sans le cercle ») is redrawn and shown again. Done when one is chosen.

## 5. Its rules

Save the chosen mark as `.jarvis/design/logo/logo.svg` (`currentColor`, its grid in a comment). Copy
`templates/logo.html` into `logo/logo.html`, the mark pasted as its `#mark` symbol, and fill its slots from the
direction or the brand guide:

- the lockup large with its idea; its construction on the grid, the clear space set by a part of the mark;
- its four real grounds: the light page, the dark mode, a photo of the world, the brand colour;
- the app icon at the platform's sizes (iOS: 1024 source, 60 / 40 / 29 / 20 pt; light, dark, tinted), a web
  favicon at 32 and 16;
- the minimum sizes, on screen and in print;
- the six wrong uses most likely for this mark, each drawn wrong.

A brand guide's own rules (minimum size, forbidden grounds) are carried as written. Declare both boards in
`canvas.json`, `"deliverable": "logo"`, the rules first once chosen. Done when the canvas script prints ✓, the render is
looked at, the logo and why written in `design.md` (the options not taken under « Set aside »); committed,
`design: logo`.

## Handing back

The chosen logo and its idea, what is « À compléter » (colours waiting for a direction, a redraw to confirm), where
`logo.svg` is. In the person's language, three lines at most.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "The logo needs its colours, I'll set the palette" | A palette is the direction's. Without one: black on white, « À compléter ». |
| "The choice is made, I'll delete the other options" | They stay on the exploration board and under « Set aside ». |
| "I'll put it straight into the app's header" | The logo is drawn and validated on the canvas first; the code takes it later. |
