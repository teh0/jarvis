---
name: design-journey
description: Use when a project needs a user journey map — one persona through one scenario, what they do, think and feel at each phase, inside and outside the product — asked alone (« fais-moi le parcours utilisateur ») or as a step of `design`.
metadata:
  kind: step
---

# Map a journey

One persona, one scenario, from the first wish to after, on one board: where it hurts and what the product can do
there, tied to its screens.

Before anything: [common.md](../design/common.md) (pages, `canvas.json`, `design.md`, commits).

## Your bounds

- **One point of view per map**: one persona and one scenario; every row is theirs, other people only touchpoints
  (their pains go on their own map). Several users or tasks asked: one map each, the most useful first.
- **What is known, said as such.** The map stands on the persona's basis or on interviews; without either, its
  footer says it is built on assumptions and what to check. Never a quote or a figure presented as heard.
- You read the personas and the sitemap; you never change them.

## 1. Gather what you stand on

Read `.jarvis/` and `.jarvis/design/`: the personas (`personas/`) and the sitemap's numbers (`sitemap/`), if present;
the research material they rest on. No persona: say it, then either make it first (`design-persona`) or, if the
person wants only the map, base it on stated assumptions. Choose the scenario with the person when it isn't given:
a task with a start and an end (« réserver un cours pour samedi »). Done when the persona, the scenario and the basis
are named.

## 2. The phases

Name the phases by what the person does (« Choix », « Veille », « Sur la plage »), each with its moment, and run
them past the product's edges: before it is opened, the moment it serves, after. Done when the first phase starts
before the product and the last ends after it.

## 3. The board

Copy `templates/lea-reserver.html` into `.jarvis/design/journey/<persona>-<task>.html` and fill its slots:

- **The persona's photo linked** from `../personas/images/`, never copied; without a persona page, the lead holds
  the role in words.
- **Rows in this order**: what they do; touchpoints (the product's screens as their sitemap number in the tag, the
  rest — another app, a call, a place — in grey words); what they think, in their words; the feeling; what goes
  wrong; the opportunities.
- **The feeling is data only**: `data-feel` from -2 to 2 on each phase (several values when a phase turns,
  comma-separated) and `data-word`; the board's script draws the line. Never a face or a hand-drawn curve.
- **Each opportunity on a screen**: its sitemap number, or « nouvel écran ».
- **The basis in the footer**: the persona and its hypotheses, or the interviews.

Declare it in `canvas.json`, `"deliverable": "journey"`. Done when the canvas script prints ✓ and the render is
looked at.

## 4. Validate

One `ask`: the map, its three sharpest pains, the opportunities. Done when validated; the opportunities in
`design.md`; committed, `design: journey`.

## Handing back

The scenario mapped, its sharpest pains, the opportunities with their screens, the maps still to make. In the
person's language, three lines.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "They'll validate in their next message, I'll commit then" | A validation is an `ask`, answered in this turn; then the commit. |
