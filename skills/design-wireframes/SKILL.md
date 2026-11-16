---
name: design-wireframes
description: Use when a project needs its wireframes — the key screens in greys at their device's size, with the product's real words, and the board that shows a flow's screens in order — asked alone (« fais-moi les wireframes ») or as a step of `design`.
metadata:
  kind: step
---

# Draw the wireframes

The screens of a flow as low-fidelity pages, one HTML file per screen at its device's size, and a board per flow: the
person judges layout, hierarchy and words before any style.

Before your first page: [common.md](../design/common.md) (pages, `canvas.json`, renders looked at, `design.md`,
commits). The platform's frame and sizes: REQUIRED `ui`; what a screen shows first: `ux`.

## Your bounds

Greys only, from `wireframe.css`: no colour, token, photo, brand face, icon set. Here, and only here, an image is a
grey field that says what goes there — common's « real images » is for the other deliverables. The screens and
their numbers come from the sitemap and the flows (`design-sitemap` owns the numbering). None yet: say so in an `ask`
card before any page — them first (`design-sitemap`, `design-flows`), or, with a sitemap and no flow for these
screens, the sitemap's order. On the answer, all in this turn: each input made, validated and committed, then the
wireframes; an input's handing back is not yours. Content is sample data plausible for the users (`ux`): names,
times, prices. A rule the product doesn't give (a deposit's share, a cancellation delay)
is asked or noted « À compléter », never shown as decided.

## 1. Choose the screens

Read the sitemap, the flows, `.jarvis/` (who uses each screen, on what device), and `.jarvis/design/` (`personas/`
if present). Take the screens of the flows the person asks for, with their states that change the layout (a full
slot, a refused card). Done when each screen has its number, its device and its flow.

## 2. Each screen

Copy `templates/wireframe.css` once into `.jarvis/design/wireframes/`; then one page per screen,
`<number>-<short name>.html` (`1-4-nuit.html`; a state: `1-4-nuit-complet.html`), on the shape of the template's
screens (`1-0-explorer.html`…):

- **Its device** by who uses it: a phone 390 × 844, a desktop 1440 × 900, in its viewport meta; the screen links
  `wireframe.css` and adds only its own layout, in the same greys.
- **The platform's frame** at its real sizes (`ui`): status bar, navigation, the title naming the place, a way back;
  on a top-level app screen, the tab bar of the sitemap's tabs; a web app's header and navigation.
- **The product's real words and data**, in the person's language: its lessons, places, prices, names.

Done when every screen of step 1 has its page and none holds a colour, a photo or a placeholder word.

## 3. The board

Per flow, copy `templates/board.html` into `wireframes/board-<flow>.html`: its screens in the flow's order, each an
iframe of its own page (never copied), what is touched to go on ringed, numbered notes beside — a rule, a reason, a
behaviour the screen can't show, never a description of what is drawn. Another device than a phone: its iframe at
that size, scaled so the strip fits the board. Done when every screen of the flow is on it, in order.

## 4. Show them

Declare the boards and screens in `canvas.json`, `"deliverable": "wireframes"`, a section per flow; run the canvas
script, then look at every render (common). One `ask`: the boards, each rule « À compléter », what you'd want
checked. Done when the script prints ✓, the person validated, and they are committed, `design: wireframes`.

## Handing back

The flows wireframed, the screen count, each rule « À compléter ». In the person's language, five lines at most.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "An ASCII sketch in Markdown is enough for low fidelity" | Low fidelity is greys, not text. Pages at the device's size. |
| "I'll stop here so they see the sitemap first" | They saw it: they validated it. They asked for wireframes; go on. |
| "48 h to cancel is standard, I'll write it in" | A rule shown on a screen reads as decided. Ask, or « À compléter ». |
| "`planning.html` is clearer than a number" | The number ties it to the sitemap and the flows. `4-0-planning.html`. |
| "Validated in the card, that's enough" | It's done when it is committed. Commit on their yes. |
