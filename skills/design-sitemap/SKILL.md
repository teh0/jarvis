---
name: design-sitemap
description: Use when a project needs its information architecture — every screen numbered, in its sections, with how each is reached — asked alone (« fais-moi le plan des écrans », « l'architecture de l'information ») or as a step of `design`; also when a screen is added, cut or renamed before it is coded.
metadata:
  kind: step
---

# Draw the sitemap

`.jarvis/design/sitemap/sitemap.mmd`: what the product's screens are, before any style, so a flow, a wireframe and a
direction dress a sound structure instead of inventing one. It gives every screen its number; everything after cites it.

Before writing: [common.md](../design/common.md) (`canvas.json`, `design.md`, commits) and
[diagrams.md](../design/diagrams.md) (the Mermaid file). The method: REQUIRED `ux`.

## Your bounds

No visual style, no flow, no wireframe: you write the structure and carry its changes into the flows and wireframes
that cite it. A structure already there (a sitemap, routes in the code, a mockup's screens) is kept and completed.

**A decision made before the code.** Once the app's screens are coded, its map is the code's routes and navigation:
read it there and give it back, said as read from the code; no `sitemap.mmd` is written or kept in step by hand.

## The numbering

This file owns the one numbering of the design. A screen is `<section>.<screen>` — `1.0` the section's first screen,
`1.4` its fifth; `0.x` what stands outside the sections (a first launch, sign-in). That number is the screen's
number in every flow, its state's number, and its wireframe's file name (`1-4-nuit.html`).

- **A number given stays.** A screen added takes its section's next free number, wherever it sits; a screen cut leaves
  its number unused. Renumbering breaks every flow and wireframe that cites it.
- **A change is carried everywhere at once**: a screen renamed, added or cut in the sitemap is changed in every flow
  of `flows/` and every page of `wireframes/` that shows it (file name and title), in the same commit; a new screen in
  a wireframed flow: its wireframe made, or named as missing. The canvas script checks they agree.

## 1. Read what exists

`.jarvis/` (the product, its users and where they are, the bricks, what is set aside, the glossary's words), the
code's routes, `.jarvis/design/` (`personas/`, `journey/`, `benchmark/` if present: their tasks and words), and a
sitemap or mockup already there. Done when every feature the product has or plans is on one list.

## 2. The structure

`ux`'s method on that list: ranked, cut, grouped into sections named as nouns (« Les cours », never « Réserver »:
an action lives in its screen) — for an app, its 3 to 5 tabs. Each role's way in
(a customer, a staff member). Each screen: its one job. Done when every item of the list has its screen, or its cut
with why.

## 3. Write the file

Copy `templates/sitemap.mmd` into `.jarvis/design/sitemap/sitemap.mmd`, its example fill replaced entirely:

- **One subgraph per section**, labelled as the person sees it (`subgraph tab1 [Onglet Explorer]`), the launch or
  the ways in (`entry`) at the left; a task done full screen, without the tabs, as its own subgraph inside its tab.
- Each screen once, numbered; reached from elsewhere too: a `ref` node there, with the same number.
- Dashed `-.->` where a screen is reached only in some cases (a first launch, no account yet).
- **The heading**: `title`, `about` (what the map covers, in a sentence), one `decided` per structural decision with
  why, one `deferred` per thing left out with why — what `.jarvis/` sets aside among them.
- **The key screen**, the one the directions will draw, named in `design.md` with why.

Done when every screen of step 2 is in the file with its number, and every decision and cut is in the heading.

## 4. Show it

Declare it in `canvas.json`, `"deliverable": "sitemap"`; run the canvas script (`diagrams.md`). Then one `ask`: the
sections, what was cut and why, what you'd want them to check — a card before you hand back, never a line ending your
message. A section added or a screen cut: redrawn, shown again.
Done when the script prints ✓, the person validated, and it is committed, `design: sitemap`.

## Handing back

Made as the input of another deliverable (a flow, a wireframe): no handing back — return to that skill's step.
Otherwise: The sections, the screen count, the key screen, what was cut, each flow or wireframe changed with it. In the person's
language, five lines at most.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "A Markdown list says it just as well" | Jarvis draws a `.mmd`; the flows and wireframes cite its numbers. Write the file. |
| "The new screen goes between 1.3 and 1.4, I'll shift the numbers after it" | Every flow and wireframe cites them. Next free number. |
| "They asked for the sitemap, the flow can stay as it was" | A sitemap the flows contradict is two structures. Carry the change. |
| "Validated in the card, that's enough" | It's done when it is committed. Commit on their yes. |
