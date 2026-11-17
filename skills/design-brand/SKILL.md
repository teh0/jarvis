---
name: design-brand
description: Use when a project needs its brand guide (charte graphique) — the validated logo, tokens and voice as the pages anyone making something for the brand opens — asked alone (« fais-moi la charte ») or as a step of `design`; also a client's brand guide put on the canvas.
metadata:
  kind: step
---

# Make the brand guide

The identity already decided — logo, tokens, direction, moodboard, personas and benchmark when they exist — made into
the pages of `.jarvis/design/brand/` that anyone opens before making something for the brand. It shows what is decided
and how to use it; it decides nothing.

Before your first page: [common.md](../design/common.md).

## Your bounds

- **Values and mark are read, never set here.** Every colour, face and size comes from `../tokens.css`; the mark is
  the paths of `logo/logo.svg`; the logo's rules are its board, embedded. A gap you find (a pair failing contrast, a
  role missing) is said, and fixed in its own deliverable (`design-tokens`, `design-logo`), never on a page.
- **A client's brand guide is the source.** Found anywhere in the repo (`brand*`, `charte*`, `docs/`, a PDF), it is
  formalised and completed, never re-invented: its idea, signature, words, colours, rules and forbidden uses carried
  as written, every line you write checked against its rules. What it leaves open you complete as a proposal marked
  on the page « Ajouté par le studio — à confirmer », never as theirs. Its files are never edited.

## 1. Read what is decided

Read `.jarvis/` (the product, its users, what it sends and where it lives), all of `.jarvis/design/` and the whole
repo for a brand guide. The guide needs the logo and the tokens: one missing, say so before any page and ask in
one `ask` — make it first (REQUIRED: `design-logo`, `design-tokens`, from the client's guide when there is one), or a
minimal guide where the logo and colours are « À compléter », black on white, the voice still written in full; never a
mark, palette or pairing chosen here. Done when you can say where each page's content comes from.

## 2. Choose the pages

The template's nine pages (`templates/`, 1600 × 1000, sharing `brand.css`; each slot says what it holds; why this
layout: [sources.md](sources.md)) follow the order of professional guides: cover, idea and voice, logo, colour, type,
photography, icons-device-grid, then the applications — on the phone, in the world. Applications are only the places
this product really meets people, read in `.jarvis/`: an app has its home screen (a widget if it has one), its store
page, its notifications; then only what it sends or lives on (an invitation e-mail, a share card, a printed piece if
it prints). An application the product doesn't meet: dropped, the pages renumbered, never left empty or filled with an
invented piece. The pages before them are every brand's and always made: imagery too, its photographs researched when
nothing upstream chose them. Done when each page kept has its sources.

## 3. Fill them

Copy `templates/` into `.jarvis/design/brand/`: each page links `../tokens.css`, the logo's iframe `../logo/logo.html`,
the mark's `<symbol>` the paths of `logo/logo.svg`; images go in `brand/images/`. Every slot filled, the example (its
name, places, photographs, icons) replaced entirely.

- **The voice is written from the product**, never from the category: its idea and traits from `.jarvis/`,
  `design.md` and the personas; each « on écrit » a line this product really shows (a screen, a notification, the
  paywall, an empty state), each « on n'écrit pas » the category's habit for that moment, with why it is wrong.
- **Shown, not described**: values printed on a page (hex, ratios, sizes) are read from `tokens.css` by the page's
  script; photographs found and downloaded, the « non » this category's clichés; the OS's chrome drawn as the OS
  draws it, only the brand's parts from the tokens.

Done when the canvas script prints ✓, every page's render is looked at, and a search for the example's names finds
nothing in `brand/`.

## 4. Show it

Declare the pages in `canvas.json`, in order, `"deliverable": "brand"`. Then one `ask`: the guide, where each part
comes from, what is « À compléter » or added to confirm. Done when the person answered it and, validated, `design.md`
holds the brand's idea and voice in two lines pointing to `brand/`, and it is committed, `design: brand`.

## Handing back

The idea, what came from where, what is « À compléter » or to confirm and by whom. In the person's language, four
lines at most.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "The logo and tokens are validated: the guide already exists" | They are its inputs. The guide is the pages that show how to use them. |
| "A `brand.md` says it all, faster" | Nobody judges a brand in Markdown. The pages, on the template. |
| "Their guide says « à venir », everything goes through the agency: I'll invent nothing" / "No moodboard: no photography page" | Completed as a proposal marked « à confirmer »: never missing, never theirs. |
