---
name: design-benchmark
description: Use when a project needs its benchmark — the products it competes with or learns from, seen on their real screens and compared on the job and on their design — asked alone (« fais-moi un benchmark », « regarde les concurrents ») or as a step of `design`; also whenever the category's reference screens are wanted.
metadata:
  kind: step
---

# Make the benchmark

Real products compared on what was seen: the job, their design, the key moments side by side.

Before anything: [common.md](../design/common.md), and [sources.md](../design/sources.md) for real screens.

## Your bounds

- **One run, to the validation.** Every choice of the person's is an `ask` card, answered in the same turn.
  Your turn ends on step 6's card, never on a progress report, a plan or a call for sources.
- **Seen, or « non vu ».** Every fact stands on a screen, page or analysis.
- **A store frame is a promise, not a screen** (a caption, a mockup, a collage). Moments and design readings stand
  on real screens, `sources.md`'s ways tried; else the frame cropped to its screen, labelled « annoncé ». Every board
  is drawn.
- **The phone is the person's.** An app analysis walks an app on their iPhone, taking their time: only on their
  yes (REQUIRED: `app-analysis`, then back here).
- **Compare, never design the product**: no direction, token or screen.

## 1. Choose the products

Read `.jarvis/` and `.jarvis/design/`, search, then one `ask` with two sets, each product with
why, room left for theirs:

- **For the job**, 3 to 5: theirs, the direct ones, the indirect one that owns the moment before.
- **For the bar**, 1 to 3 best-in-class products from other categories, chosen for how they design the moment the
  product turns on (a calendar's today, a bank's paywall).

Done when answered.

## 2. The evidence, best source first

For each product, in this order:

1. **The project's own analyses**: `.jarvis/apps/<app>/`, `.jarvis/design/apps/<app>/`.
2. **The studio's catalogue**: `catalogue_search` with `q` its name, then `catalogue_analysis`; screens downloaded at
   once (links last an hour). A tool in error: say it, go on.
3. **A key product missing** whose onboarding, paywall or core flow the comparison turns on: propose its app analysis
   in an `ask` (what it would show, that it needs the phone and time). No: public sources.
4. **What is public**, as `sources.md` says: real screens first; the store for icon, rating, prices.

Every image downloaded into `.jarvis/design/benchmark/images/`, opened at full size. `sources.md`, a line per
product: what was seen, where, when, screen or promise, the ways tried. Done when every product has its line.

## 3. The landscape

Copy `templates/board.html` into `benchmark/board.html`, its slots filled as their comments say: 6 to 9 questions
about the job, the product's column last, never a score; the verdict names its evidence. Done when every cell has a mark and every fact a source.

## 4. The design they ship

Copy `templates/system.html` into `benchmark/system.html`: one row per product read from its real screens, the same
fields for all (colours with hex, type, density, containers, navigation, signature), then the category's
default, each trait with its products' letters. Done when every field is filled or « non vu ».

## 5. The moments

For each moment the job turns on (1 to 3: the core task's decisive screen; the onboarding or paywall if it charges),
copy `templates/moment.html` into `benchmark/<moment>.html`: the same moment in 4 to 8 products of both sets (fewer
reached: more products that show it), side by side at the template's width, ordered so the board argues, each claim
pinned beside the pixels that prove it, the source under each screen. Done when every
claim is pinned on a screen.

Declare the boards in `canvas.json`, `"deliverable": "benchmark"`, landscape first. Answer on each render yes or no: every screen's text readable, no pin over the words it points to, nothing cut at the frame's edge. Done when the canvas script
prints ✓ and every answer is yes.

## 6. Validate

One `ask`: the boards, the default, the bar, the opportunity, what is « non vu » and what would show it. Done when
validated; what to take and leave, and the opportunity, in `design.md`; committed, `design: benchmark`.

## Handing back

Products, default, bar, opportunity, what stayed « non vu »: three lines.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "I can build the board from what is public, or wait for the analysis: tell me which" | That's step 2's `ask`, answered now. Then the boards. |
| "The phone isn't plugged in this session, so I didn't propose the analysis" | Plugged in or not, it's theirs to say. |
| "One site blocks my browser: tell me if I go on" / "Only store visuals, no board drawn" / "Push the public sources, or you send captures? I need your choice" | `sources.md`'s ways, then the boards drawn now with what you have, labelled; the card says what would show the rest. |
| "The landscape is done, two decisions for you before the moments" | A card, then on. |
