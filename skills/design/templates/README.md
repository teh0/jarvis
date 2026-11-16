# Board templates

The structure's pages for the design canvas (`docs/design/canvas.md`): copy one into `.jarvis/design/`, fill its
slots, keep the rest, as the design's common rules say of every template. The other deliverables' templates are in their own
skills (`design-moodboard`, `design-directions`, `design-logo`, `design-tokens`, `design-system`).

## Contents

- The structure kit: sitemap, flows, wireframes · What the pros do

| File | Size | When |
|---|---|---|
| `sitemap/sitemap.html` | 1600 × 1100 | The information architecture: every screen as a small grey wireframe at its number, by depth from launch, the sections on the tab bar's spine. Before any flow. |
| `flows/<task>.html` | 1600 × 1000 | One task's path, entries to ends: screens, states, decisions, the system's steps. One page per flow; `reserver.html` and `modifier-annuler.html` are two fills of the same file. |
| `wireframes/<n>-<name>.html` + `wireframe.css` | 390 × 844 | One screen in greys, no brand, the real words. One page per screen of a flow. |
| `wireframes/board.html` | 1600 × 1000 | A flow's wireframes in order, what is touched to go on, numbered notes under each screen. |

## The structure kit: sitemap, flows, wireframes

One chain, one numbering: a screen's number in the sitemap (`1.4`, section then screen) is its number in every
flow and the name of its wireframe file (`1-4-nuit.html`). Change a screen in one, change it in all three.

- **Sitemap and flows draw themselves from lists** in their `<script>` slot (`SCREENS`, `NODES` / `EDGES`):
  change the lists, never the drawing code. Place by `col` / `row` (sitemap) or centres in px (flows); the
  happy path on one line, branches below, detours above, no line crossing another — if one does, move a node
  or give the edge `via` points. A screen whose layout matches no wireframe symbol gets a new symbol.
- **Flows**: one task per page; every decision has all its answers drawn; every error or empty state leads
  somewhere (a retry, a way back, an end); labels on links are verbs or « oui / non ».
- **Wireframes**: greys from `wireframe.css` only — no token, no photo, no icon set; an image is a grey field
  that says what goes there. The platform's frame at its real sizes (`jarvis:ui`), the product's real words.
  The board shows each page in an iframe: never copy a screen into it.
- Render: sitemap 1600 × 1100, flows and board 1600 × 1000, screens 390 × 844. No label overflowing its box.

## What the pros do

Veille of 2026-11-16 — what was taken into the templates.

- **Sitemap**: a top-down or left-to-right tree, levels aligned, orthogonal connectors from a common bus,
  the global navigation shown once, utility pages apart, a legend when dashed links appear (Eleken's case
  studies; Garrett's visual vocabulary). Taken: the tree by depth, the spine, dashed « only if » links,
  thumbnails at the device's ratio instead of labelled boxes. eleken.co/blog-posts/sitemap-ux
- **Flows**: pill for start / end, rectangle for a screen or action, diamond for a decision with labelled
  « yes / no » exits, left to right, one notation kept everywhere; fidelity matched to the stage (Figma's
  user-flow guide, Overflow). Taken: all of it, plus states and system steps as their own shapes.
  figma.com/resource-library/user-flow · overflow.io/blog/design-fidelity-in-user-flow-diagrams
- **Wireframes and wireflows**: an arrow from the exact element tapped to the screen it opens (NN/g); notes
  numbered on the element, their text at the side or bottom, in a colour the screens don't use, short
  (Balsamiq). Taken: the touched element ringed, notes outside the screen, one accent.
  nngroup.com/articles/wireflows · balsamiq.com/learn/ui-control-guidelines/annotations
