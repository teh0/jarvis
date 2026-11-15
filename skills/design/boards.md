# The boards

Part of `design`: read before the first page you show. Everything the person sees is an HTML page or an image in
`.jarvis/design/`, drawn on the project's canvas in Jarvis; what they are shown is itself designed — a board that
reads as documentation (cards with paragraphs, grey boxes, badges) tells them nothing of a world. Drawn from
designers' boards on Behance and studio case studies (veille of 2026-11-07).

## Contents

- The pages · `canvas.json` · Made with care · The moodboard · The screens of its kind · The structure map · A
  direction

## The pages

- **A folder per part you show**, named after it (`moodboard/`, `directions/<name>/`…); one HTML file per frame.
- **Its size in its head**: `<meta name="viewport" content="width=390">` — a phone screen 390, a tablet 834, a
  desktop screen or a board 1440; add `height=` when the frame must be exact. The page lays out at that width.
- **The tokens linked, never copied**: once `tokens.json` exists, every page links `tokens.css` by a relative path
  (`<link rel="stylesheet" href="../tokens.css">`) and takes every colour, type size, space and radius from it as
  `var(--…)`. A direction's pages link its own (`directions/<name>/tokens.css`). Dark mode: `data-mode="dark"` on
  any element — a page's `<html>` (a frame of its own) or a block beside its light twin.
- **Images are files beside the page** (`images/`), downloaded from where you found them, resized to about twice
  the size they show at; never a web address, which can vanish with the page's look. Fonts: the real faces, from
  Google Fonts or the brand's files beside the page. Icons: one set (Lucide, Phosphor…) as inline SVG.

## `canvas.json`

What shows and in which order: sections in reading order, named in the person's language after what they hold;
each frame titled by what it is, a `note` for one line of context. The sections are yours — one per part shown, a
new one when the work needs it (a comparison, a flow, a before/after) — and the same file may sit in two.

```json
{
  "sections": [
    { "title": "Moodboard", "frames": [{ "file": "moodboard/board.html", "title": "Le monde du produit" }] },
    { "title": "Réserver", "width": 390, "height": 844, "frames": ["screens/booking.html", "screens/booking-dark.html"] },
    { "title": "Fondations", "frames": [{ "file": "tokens.json", "title": "Tokens" }] }
  ]
}
```

A section's `width`/`height` size its frames that give none; leave `x`/`y` out and frames flow in a row, sections
stack. Each `tokens.json` draws as its own token sheet. After every change in the folder, run
`node <this skill's folder>/canvas.mjs <project>`: it writes `tokens.css` beside each `tokens.json` and lists every
frame missing or outside the folder, every link of a page that leads nowhere, every image taken from the web. Done
when it prints ✓.

## Made with care

What the person judges is the page, at its real size: build it as a designer would.

- **The product's real content**, in the person's language: its names, prices, hours, places, people. Never lorem
  ipsum, « Titre », « John Doe ».
- **Type set, not typed**: a real face for its role, a scale with clear steps, line heights and measure (45–75
  characters) set, weights doing the hierarchy before colour does.
- **Real images**: photographs found in the research that belong to the world; where none fits, a composition of
  type and colour. Never an empty or grey box, an emoji, an icon standing in for a photo, a stock gradient.
- **States drawn as they look**: pressed, focus ring, disabled, error, empty, loading in the page's own colours.
- **Its render looked at** before it's shown: the page opened at its frame's size (`browser_navigate` to its
  `file://` path, then `browser_take_screenshot`; else a headless browser's screenshot) and read: images and fonts
  loaded, nothing cut, overflowing or overlapping, every text readable. Done when it shows what you meant.

## The moodboard: the world

The product's universe, never its screens. One page, 1440 wide, sized to hold it all.

- **8 to 12 images, of the world**: 2–3 places, 2 materials or textures, 2–3 objects, 1–2 people seen
  in their gesture, 1 found piece of print or type. No app screen; the references of screens have
  their own section.
- **One light, one temperature**: an image that breaks it goes.
- **One composition**: a tight grid (8–12 px gutters) or an edge-to-edge mosaic in a margin; one
  hero image on a quarter to a third of the board, two or three medium, the rest small; portrait,
  landscape and square mixed, every edge on the grid (`object-fit: cover`).
- **Beside it, at most a fifth of the width**: 3 to 5 flat swatches drawn from the images, each with
  its hex; at most 2 type specimens (« Aa 012 » and the name).
- **Words**: the feel's adjectives, a few, set large in the specimen's type; a short title. No
  paragraph, no caption, no label on an image; sources stay in `moodboard.md`.
- Ground: off-white, cream or the palette's darkest. Straight edges, no card, border or shadow.
- Done when images fill at least 85 % of it and it reads as one place, not a gallery.

## The screens of its kind

The references of how the category works (store pages, real screens): each screenshot an image frame in a section
of its own, at one size, its `note` the source and the one thing it teaches. It feeds the structure and the frame,
never the mood.

## The structure map

- **A node is a screen**, drawn as a small grey wireframe of its real layout (bars, list, button),
  at the device's ratio; its name above, short and bold, a number badge in the one accent colour.
- **One axis**: the main path on one line, left to right; branches below; sections labelled in
  small type above their screens, not boxed.
- **Links** (inline SVG): thin, grey, square with rounded elbows, an arrowhead; solid for the path, dashed for
  the optional, a two-line legend if both appear. A decision is a diamond.
- Grey and white with one accent; notes beside a node, two lines at most, never inside.
- Done when no line crosses another and no box holds a list of its content.

## A direction

- **Its key screen**, a page at the device's width with the direction's tokens, light and dark, each a frame.
- **Its board, one template filled once per direction**: no slot moves between them. Its name, big, and its
  number; a strip of 4–8 mood images; 4–5 swatches with hex; the type (title, subtitle, two lines of body, names in
  small grey); a primary and a secondary button; its adjectives in its own type; what it risks, one or two lines in
  a corner, apart from the visuals.
- A section per direction holding both; then one section with the key screens side by side, each titled by its
  direction.
- Done when the directions differ in palette, type and imagery, never in layout, and each can be
  named at a glance.
