---
name: design-benchmark
description: Use when a project needs its benchmark — the products it competes with or learns from, seen on their real screens and compared on the job — asked alone (« fais-moi un benchmark », « regarde les concurrents ») or as a step of `design`; also whenever the category's reference screens are wanted.
metadata:
  kind: step
---

# Make the benchmark

3 to 5 real products compared on the person's job, on what was really seen: the category, its gaps, the opportunity.

Before anything: [common.md](../design/common.md).

## Your bounds

- **One run, to the validation.** Every choice that is the person's goes in an `ask` card, answered in the same turn.
  Your turn ends on step 5's card, never on a progress report or a plan.
- **Seen, or « non vu ».** Every fact has a screen, a page or an analysis behind it; what nobody saw is « non vu »,
  never filled from memory.
- **The phone is the person's.** An app analysis walks an app on their iPhone and takes their time: run only on
  their yes (REQUIRED: `app-analysis`, then back here).
- **Compare, never design**: no direction, token or screen of the product.

## 1. Choose the products

Read `.jarvis/` (product, users, what is set aside) and `.jarvis/design/` (personas, the sitemap's numbers, if
present). Search for the products, then one `ask`: 3 to 5 — the person's own, the direct ones, then the one indirect
that owns the moment before (where people plan, pay or ask today) — each with why, room left for theirs. Done when
answered.

## 2. The evidence, best source first

For each product, in this order:

1. **The project's own analyses**: `.jarvis/apps/<app>/`, `.jarvis/design/apps/<app>/`.
2. **The studio's catalogue**: `catalogue_search` with `q` its name, for each product, then `catalogue_analysis` for
   its grids and screens — download the screens at once (their links last an hour). A tool in error: say it, go on.
3. **A key product missing** whose onboarding, paywall or core flow the comparison turns on: propose its app analysis
   in an `ask` (what it would show, that it needs the phone and time). No: on with the public sources.
4. **What is public**: the store's lookup (`https://itunes.apple.com/lookup?id=<id>&country=<cc>`: icon, rating,
   screenshots, in-app prices), the product's site, its reviews. A website's key step behind a few clicks: drive a
   headless browser to it (Playwright, outside the project) and capture it; only a sign-up or a payment
   leaves it « non vu ».

Every icon and screen downloaded into `.jarvis/design/benchmark/images/` and looked at. `benchmark/sources.md`, one
line per product: what was seen, where, when, what wasn't. Done when every product has its line — what still
blocks after a few tries written there « non vu », and on to the boards.

## 3. The landscape

Copy `templates/board.html` into `benchmark/board.html` and fill its slots:

- **Rows are questions about the job**, 6 to 9; where they fit, the catalogue grids' fields
  (`onboarding-analysis`'s and `paywall-analysis`'s `grid.md`), the field's name in the row's small line.
- **A cell**: a mark (fait, en partie, absent, non vu) and a fact of ten words at most; prices exact.
- **The product's column last**: what it will do, on its screen numbers when a sitemap exists; never a score,
  stars or « meilleur ».
- **The verdict**: what to take, what to leave, the opportunity, each line naming its evidence.

Done when every cell has a mark and every fact a source in `sources.md`.

## 4. The moments

For each moment the job turns on (1 to 3: the core task's decisive screen; the onboarding or the paywall when the
product will charge), copy `templates/moment.html` into `benchmark/<moment>.html`: 3 or 4 real screens cropped to the
screen, ordered so the row argues (least to most, before to after), each claim numbered on the pixels that prove it,
the source under each screen. A moment nobody could reach: said, not drawn. Done when every claim has its marker on
a real screen.

Declare them in `canvas.json`, `"deliverable": "benchmark"`, the landscape first. Done when the canvas script prints
✓ and every render is looked at.

## 5. Validate

One `ask`: the boards, the opportunity, what is « non vu » and what would show it. Done when validated; what to take
and leave and the opportunity written in `design.md`; committed, `design: benchmark`.

## Handing back

The products, the opportunity, what stayed « non vu ». Three lines, in their language.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "I can build the board from what is public, or wait for the analysis: tell me which" | That's step 2's `ask`, answered now. Then the boards. |
| "The phone isn't plugged in this session, so I didn't propose the analysis" | Plugged in or not, it's theirs to say. |
| "One site blocks my browser, a button stays grey: tell me if I go on" | Another product that shows the moment, or « non vu ». Then the boards. |
| "The landscape is done, two decisions for you before the moments" | A card for them, then the moments. |
