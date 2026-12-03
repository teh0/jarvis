---
name: design-moodboard
description: Use when a project needs its moodboard — the world it lives in, gathered from real images before any visual direction — whether asked for alone (« fais-moi le moodboard ») or as a step of `design`.
metadata:
  kind: step
---

# Make the moodboard

The product's world in real images, on one board: what directions, logo and tokens draw from.

Before your first page: [common.md](../design/common.md); before your first search: [sources.md](../design/sources.md).

## Your bounds

- **One run, to the board shown.** Your turn ends on step 4's question, never on a progress report or an offer to
  go on.
- The moodboard only: no direction, token, logo or screen. A direction already decided (a brand guide, the code):
  the moodboard dresses it, never reopens it.

## 1. Read, then ask

Read `.jarvis/` and `.jarvis/design/` if it exists: never ask what they say. Then ask, before any search and
unless answered already, what the person likes, dislikes and would point to
(sites, apps, brands).
Done when their leads and rule-outs are noted.

## 2. Name the rut, then look at the world

**The rut first**, atop `.jarvis/design/moodboard/sources.md`: the look the category always ships (from the
benchmark, else its leading products), its predictable opposite, and the literal picture of the product's name or
metaphor: its scene, place and objects, in any medium and period. They stay out; at most one reference shows the
literal picture.

**Then about seven references** from the users' own world, best known first: places, objects, rituals, print and
graphic traditions, films, games, the interfaces they read daily; across at least three material families (print,
wood, metal, fabric, light, screens…). Search them by name where art directors look, never by the brief's nouns.

- **The person's leads**: each studied for its system, not one image.
- **Screens that set the craft bar** — the leads, the best interfaces in or outside the category — are references:
  real screens, never a store frame with captions. Only the category's
  default stays out. No benchmark yet: say so when you hand back, offer it; never wait for it.

A reference is a working system, not a mood: its line in `sources.md` gives the file, its page, and **what can be
built from it** — colours with their hex, type voice, composition, material, signature (a railway timetable: « ground
#FFFFFF, ink #111111, red #EB0000; grotesque, tabular figures; hairline grid »), then « literal » when it shows the
name's scene, place or objects. An image that gives none is atmosphere, not counted.

Any image is kept with its source (never published); a source that refuses or throttles: the next one. Download each into `.jarvis/design/moodboard/images/`, open it at full size, alone: sharp,
crafted, at one with the rest, or it goes. Keep 10–16. Done when the rut is written, each lead opened with its line, each kept image a local file
you opened, its line naming what it gives, at most one « literal ».

## 3. Compose the board

Copy `templates/moodboard.html` (bento) or `templates/moodboard-aere.html` (uncropped, a
calm world) into `.jarvis/design/moodboard/board.html`; fill its slots as their comments say: 8 to 12 references,
up to 4 of them screens shown whole, most of them the users' world.

Declare it in `canvas.json`, `"deliverable": "moodboard"`. Answer on the render yes or no: every image sharp, no
store caption, every text inside its tile, one light and temperature, one hero, one place rather than a gallery. A
no is fixed first. Done when the canvas script prints ✓ and every answer is
yes.

## 4. Show it, take the feel

Show the board, then ask what using it should feel like, in their words (« qu'est-ce que ça doit faire,
quand on s'en sert ? »), never « ambiance »; offer 4–5 everyday adjectives from the board. « À
creuser » sends you back to step 2: new images, not new captions. Done when they say it speaks
to them; the feel and their reaction written in `design.md`; committed, `design: moodboard`.

## Handing back

The board, the feel's words, what was set aside or « À compléter »: three lines, their language.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "Links and swatches are enough" | Nobody judges a world from a URL. |
| "Three territories with palettes will help them choose" | That's the directions' work: one world here. |
| "Their lead's spirit comes through my photos, no need to open its page" | A lead is opened, its line in `sources.md`. |
| "Only one image shows the name: the paintings of the scene are its cultural world" | Its scene in any medium is literal. One. |
| "Fewer than ten usable images: I'll search again if you want me to go on" / "Only two images kept: shall I go on, or benchmark first?" | The next source, now, until the board holds eight. |
| "There aren't enough good free images" | No licence needed here. Take them where they are. |
