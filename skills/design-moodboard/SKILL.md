---
name: design-moodboard
description: Use when a project needs its moodboard — the world it lives in, gathered from real images before any visual direction — whether asked for alone (« fais-moi le moodboard ») or as a step of `design`.
metadata:
  kind: step
---

# Make the moodboard

The product's world in real photographs, on one board: what the directions, the logo and the tokens draw from.

Before your first page: [common.md](../design/common.md), the rules every design deliverable holds to (pages,
`canvas.json`, the AI look, `design.md`, commits).

## Your bounds

The moodboard only: no direction, token, logo or screen. A direction already decided (a brand guide, a validated
design, the code): the moodboard dresses it, never reopens it.

## 1. Read, then ask

Read `.jarvis/` (who uses the product, where, on what) and `.jarvis/design/` if it exists: never ask what they say.
Then ask, before any search and unless they answered it already, what the person likes, dislikes and would point to
(sites, apps, brands, places).
Done when their leads and rule-outs are noted, or they said they have none.

## 2. Look at the world

Search where the people the product serves already look:

- **The person's leads**: every site, app or brand they gave, opened.
- **The category**: 4–6 real competitors or neighbours, their screens captured and kept (store pages, sites,
  galleries): what they all do is the category's default, named and kept out. A product people use daily keeps the codes of its kind of
  interface: real screens of apps of its kind come first, the world lends palette, type or one signature move.
- **The world of the users**, outside screens: places, materials, objects, people in their gesture, print and signage.
  This is where the board gets its voice.

The moodboard is an internal reference, never published: any image found on the web is kept, with its source. A
source that refuses or throttles (403, a rate limit): take another (the brands' own pages, store pages, a photo
library), never stop the step for it. Download every image you keep into `.jarvis/design/moodboard/images/`
and look at it. Keep 12–20. Write `.jarvis/design/moodboard/sources.md`, one line each: the file, the page it comes
from, **what you take from it** (« the faded sand grounds »), never what it shows. Done when each kept image is a local file you have looked at, with
its line.

## 3. Compose the board

Copy `templates/moodboard.html` (a tight bento, the default) or `templates/moodboard-aere.html` (photos uncropped, for
a calm world: one per project) into `.jarvis/design/moodboard/board.html` and fill its slots:

- **8 to 12 images of the world**: 2–3 places, 2 materials or textures, 2–3 objects, 1–2 people, 1 piece of print or
  type. No app screen.
- **One light, one temperature**: an image that breaks it goes.
- **Scale does the hierarchy**: one hero on a quarter to a third of the board, two or three medium, the rest small;
  portrait, landscape and square mixed; crop with `object-position` on what matters.
- **Palette eyedropped from the photos shown**, 3 to 5 swatches with their hex, each saying which photo it comes from;
  at most 2 type specimens; a few words for the feel, set large. A caption says why the image is here.

The category's screens go apart, in a section of their own: each an image frame in `moodboard/kind/`, at one size,
its `note` the source and the one thing it teaches. Declare both in `canvas.json`, `"deliverable": "moodboard"`, the
world first. Done when the canvas script prints ✓, the render is looked at, images fill most of the board and it
reads as one place, not a gallery, and the category's screens are in their section.

## 4. Show it, take the feel

Show the board, then ask what the product should feel like to use, in their words (« qu'est-ce que ça doit faire,
quand on s'en sert ? »), never « ambiance » or « mood »; offer 4–5 everyday adjectives drawn from the board. « À
creuser » sends you back to step 2 with what to look for: new images, not new captions. Done when they say it speaks
to them; the feel and their reaction written in `design.md`; committed, `design: moodboard`.

## Handing back

The board, the feel's words, what was set aside or left « À compléter ». In the person's language, three lines.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "Links and swatches are enough, no need to copy images" | A link can vanish and nobody judges a world from a URL. Download, look, place. |
| "Three territories with palettes will help them choose" | That's the directions' work. The moodboard is one world in photographs. |
| "There aren't enough good free images" | No licence is needed for an internal reference. Take them where they are, source kept. |
| "The site is blocked, the category's screens are « À compléter »" | Store pages and galleries show the same screens. Take them there. |
