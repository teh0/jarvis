# Board templates

Pages for the design canvas (`docs/design/canvas.md`): copy one into `.jarvis/design/`, fill its slots, keep
the rest. Each slot is marked by an HTML comment saying what goes there and its rules. The example fill (a
mountain-hut booking app, `tokens.json` / `tokens.css`) shows the level expected; replace all of it. The
sitemap and the flows are not pages but Mermaid files (`.mmd`): text Jarvis draws in its house style.

## Contents

- Filling · The structure kit: sitemap, flows, wireframes · The logo · What the pros do · Never

| File | Size | When |
|---|---|---|
| `moodboard.html` | 1600 × 1000 | The world of the product. Default: a tight bento, edge to edge — photos, specimen, palette and words are all cells of one grid. |
| `moodboard-aere.html` | 1600 × 1000 | Same content, airier: photos at their own ratio in staggered columns, palette tiles beside. When the world is calm or the photos must not be cropped. Pick one per project, not both. |
| `direction.html` | 1600 × 1000 | One design direction, as a studio pitch board: name and idea, the key screen on its colour, type, colour in proportion, 2–3 details, why and risk. The same file for every direction — only slots change. |
| `system.html` | 1440 × 3600 | The design system sheet. Reads only `tokens.css`: roles, palette, type, measures and motion print themselves; fill only the type samples and the components' words. `?mode=dark` or `<html data-mode="dark">` shows dark mode. Raise the viewport height if the tokens are more. |
| `sitemap/sitemap.mmd` | drawn to fit | The information architecture: every screen at its number, a lane per tab from launch, dashed where it is reached only in some cases. Before any flow. |
| `flows/<task>.mmd` | drawn to fit | One task's path, entries to ends: screens, states, decisions, the system's steps. One file per flow; `reserver.mmd` and `modifier-annuler.mmd` are two fills. |
| `wireframes/<n>-<name>.html` + `wireframe.css` | 390 × 844 | One screen in greys, no brand, the real words. One page per screen of a flow. |
| `wireframes/board.html` | 1600 × 1000 | A flow's wireframes in order, what is touched to go on, numbered notes under each screen. |
| `logo/exploration.html` | 1600 × 1000 | 2–3 searched logo options side by side, the same tests for each, the one proposed. Before the choice. |
| `logo/logo.html` + `logo.svg` | 1600 × 1240 | The chosen logo and its rules: idea, construction, grounds, app icon, minimum sizes, wrong uses. |

## Filling

- Link `tokens.css` relative to where the page lands (`../tokens.css` from a sub-folder).
- **Images**: real photographs of the world, found in the research, downloaded beside the page as
  `../boards.md` says. Look at each before placing it; crop with `object-position` on what matters.
- **Palette on a moodboard**: eyedropped from the photos shown, each colour saying which photo it comes
  from. The tokens may refine them later; the moodboard stays honest.
- **Words**: in the person's language, the product's real names, numbers and prices. Captions say why an
  image is here (what it gives the product), never what it shows.
- **Fonts and colours of the direction** come from the research and the moodboard, never from a default.
- The board's chrome (header, captions, labels, white or near-black ground, system sans and mono) is
  neutral on purpose: the product's identity is the only identity on the board. Never restyle it.
- Render the page at its size and look at it before showing it: nothing cut, no hole in the grid, no
  image that failed to load.

## The structure kit: sitemap, flows, wireframes

One chain, one numbering: a screen's number in the sitemap (`1.4`, section then screen) is its number in every
flow and the name of its wireframe file (`1-4-nuit.html`). Change a screen in one, change it in all three.

- **Sitemap and flows are Mermaid flowcharts** (`flowchart LR`), laid out by Jarvis (ELK): write the nodes and
  links, never positions. Read by any Mermaid renderer (GitHub too); Jarvis dresses them from one theme of its
  own, so a file holds no `classDef` and no `style` — only what each node is:
  - `class a,b entry` an entry, a pill `a([Carte])`; `class a finish` an end, a pill drawn black.
  - `class a screen` a screen, its label starting with its number: `fiche["1.2 · Fiche refuge"]` — Jarvis
    draws the number as the yellow tag at the box's corner.
  - `class a state` an empty or error state of a screen, its screen's number: `["1.4 · Complet ce soir"]`.
  - `class a system` what happens without a screen (a message sent, a refund), grey.
  - a decision is a diamond, `places{Places<br/>libres ?}`, the question on two short lines.
  - in the sitemap, `class a ref` the same screen placed again where it is also reached, dashed and grey.
  - a link: `-->` the way, `-.->` an error, a return or « only if »; its words between bars, `-->|Réserver|`.
  - a second line in grey: `<br/><small>Altitude, accès</small>`, one short line, why or when.
- **The context** in the comment block heading the file, one `%% key: value` a line, a value going on over
  the lines indented under it (`%%   …`); Jarvis shows it beside the drawing. `title` (the flow's name, ≤ 4
  words), then for a flow `task` (verb + object), `who` (who and in what moment), `success` (a fact the product
  can check); for the sitemap `about`, `decided` (one per decision of the structure, with why) and `deferred`
  (one per thing left out, with why). The counts (entries, screens, decisions) are computed: never written.
- **Sitemap**: one lane per tab (`subgraph tab1 [Onglet Explorer]`), launch at the left, a run of screens
  shown full screen without the tabs as its own subgraph inside its tab.
- **Flows**: one task per file; the happy path written first, top to bottom of the file, so it reads in one
  row; every decision has all its answers drawn; every error or empty state leads somewhere (a retry, a way
  back, an end); labels on links are verbs or « oui / non ».
- **Wireframes**: greys from `wireframe.css` only — no token, no photo, no icon set; an image is a grey field
  that says what goes there. The platform's frame at its real sizes (`jarvis:ui`), the product's real words.
  The board shows each page in an iframe: never copy a screen into it.
- Render: board 1600 × 1000, screens 390 × 844, no label overflowing its box. Open the sitemap and each flow
  in Jarvis's flow view and look at them whole: a link crossing others or a lane out of order is fixed in the
  file's order, never by hand.

## The logo

- **Exploration first**: 2–3 options, each searched from the brief and the moodboard, every one through the
  same tests (icon on the brand colour, 24 and 16 px, lockup), black on white; no mockups on objects yet.
- **The mark is drawn, never found**: geometric paths on its own grid, one colour (`currentColor`), saved as
  `logo.svg` and pasted as the `#mark` symbol of the board. No clip-art, no icon-set glyph, no gradient.
- **The rules board** uses the chosen mark only: the clear-space unit is a part of the mark, the app icon
  follows the platform (iOS: 1024 source, 60 / 40 / 29 / 20 pt, light, dark, tinted), the wrong uses are the
  six most likely for this mark, each drawn wrong.

## What the pros do

Veille of 2026-11-16 — what was taken into the templates.

- **Sitemap**: a top-down or left-to-right tree, levels aligned, orthogonal connectors from a common bus,
  the global navigation shown once, utility pages apart, a legend when dashed links appear (Eleken's case
  studies; Garrett's visual vocabulary). Taken: the tree by depth, a lane per tab, dashed « only if » links,
  orthogonal links. eleken.co/blog-posts/sitemap-ux
- **Flows**: pill for start / end, rectangle for a screen or action, diamond for a decision with labelled
  « yes / no » exits, left to right, one notation kept everywhere; fidelity matched to the stage (Figma's
  user-flow guide, Overflow). Taken: all of it, plus states and system steps as their own shapes.
  figma.com/resource-library/user-flow · overflow.io/blog/design-fidelity-in-user-flow-diagrams
- **Wireframes and wireflows**: an arrow from the exact element tapped to the screen it opens (NN/g); notes
  numbered on the element, their text at the side or bottom, in a colour the screens don't use, short
  (Balsamiq). Taken: the touched element ringed, notes outside the screen, one accent.
  nngroup.com/articles/wireflows · balsamiq.com/learn/ui-control-guidelines/annotations
- **Logo**: three concepts at most, each alone on white then on dark, with its rationale, the same tests
  for all, a last side-by-side; guidelines with clear space set by a part of the mark, minimum sizes for
  screen and print, misuses shown drawn. Taken: both boards. ebaqdesign.com/blog/logo-presentation

## Never

The « AI look » the templates exist to avoid:

- **The house style of the model**: cream, beige or warm off-white grounds; an « elegant » serif for
  headlines (Fraunces, Tiempos, Instrument Serif and the like); terracotta, rust or clay accents; a muted
  earthy palette; soft rounded cards. Only when the research leads there, never by default.
- Illustrations drawn for the board instead of photos: SVG objects, radial gradients standing for light,
  striped awnings in CSS, grey placeholder boxes.
- Every element boxed: rounded cards, pills, soft shadows everywhere, a badge rotated « for fun ».
- Same-size thumbnails in a row; everything centred; no hierarchy of scale.
- Invented labels in spaced capitals laid over the content (« DIRECTION A — WARM EDITORIAL »), decorative
  « MOODBOARD » titles, emoji, a round badge in the middle of a mosaic.
- A left accent bar, rainbow strips, purple-to-blue gradients.
- Pangrams and lorem; « Title », « Button ».
- A direction shown as a bare landing page with no name, no why, no type and no colour.
