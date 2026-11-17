---
name: design-brand
description: Use when a project needs its brand guide (charte graphique) — its colours, faces and voice set from the chosen direction and the logo, as the pages anyone making something for the brand opens — asked alone (« fais-moi la charte ») or as a step of `design`; also a client's brand guide put on the canvas.
metadata:
  kind: step
---

# Make the brand guide

The brand, from the identity chosen (direction, logo, moodboard, personas, benchmark): its primitives in
`.jarvis/design/tokens.json`, then the pages of `.jarvis/design/brand/` anyone opens before making something for it.

Before your first page: [common.md](../design/common.md).

## Your bounds

- **You set the brand's primitives, never the system.** Palette, font families and signature come from the chosen
  direction (`directions/<name>/tokens.json`), the logo or a client's guide, never chosen here. Roles, scales, modes:
  `design-tokens`, after you.
- **A client's brand guide is the source.** Found anywhere in the repo (`brand*`, `charte*`, `docs/`, a PDF), it is
  formalised and completed, never re-invented: its idea, signature, words, colours, rules and forbidden uses carried
  as written, every line you write checked against its rules. What it leaves open you complete as a proposal marked
  on the page « Ajouté par le studio — à confirmer », never as theirs. Its files are never edited.

## 1. Read what is decided

Read `.jarvis/` (the product, its users, where it lives), all of `.jarvis/design/` and the whole
repo for a brand guide. The guide needs the logo and a direction (or a client's guide): one missing, say so before
any page and ask in one `ask` — make it first (REQUIRED: `design-logo`, `design-directions`), or a minimal guide:
the same pages, shown and validated the same way, the logo and colours « À compléter » where they go, black on
white, the voice still written in full. Done when you can say where each page's content comes from.

## 2. Write the primitives

`tokens.json`'s first tier, shaped as `design-tokens`' `templates/tokens.json`: `palette`, each colour at its
source's exact value (its ramp as the direction has it), its use in `$description`; `font`, the families. Nothing else:
no roles, `text`, `space`, `radius`. Values there kept, a change asked. Run the canvas script (`tokens.css`).
Done when every colour and face the pages show is a token of this tier, its source named.

## 3. Choose the pages

The template's nine pages (`templates/`, 1600 × 1000, sharing `brand.css`; each slot says what it holds; why:
[sources.md](sources.md)). The applications are only where this product meets people, read in `.jarvis/` (an app:
home screen and widget, store page, notifications; then what it sends; print if it prints); one it doesn't meet is
dropped, the rest renumbered. The pages before them are every brand's, always made, photographs researched when nothing upstream chose
them. Done when each page kept has its sources.

## 4. Fill them

Copy `templates/` into `.jarvis/design/brand/`: each page links `../tokens.css`, the logo's iframe `../logo/logo.html`,
the mark's `<symbol>` the paths of `logo/logo.svg`; images go in `brand/images/`; `brand.css`'s usage block names the
palette token each use takes. Every slot filled, the template's example replaced entirely: names, places, photographs, icons.

- **The voice is written from the product**, never from the category: its idea and traits from `.jarvis/`,
  `design.md` and the personas; each « on écrit » a line this product really shows (a screen, a notification, the
  paywall, an empty state), each « on n'écrit pas » the category's habit for that moment, with why it is wrong.
- **Shown, not described**: values and contrasts printed by the page's script from `tokens.css`, a failing pair the
  brand uses said; photographs found and downloaded, the « non » this category's clichés; the OS's chrome drawn as
  the OS draws it.

Done when the canvas script prints ✓, every page's render is looked at, and a search for the example's names finds
nothing in `brand/`.

## 5. Show it

Declare the pages in `canvas.json`, in order, `"deliverable": "brand"`. Then one `ask`: the guide, where each part
comes from, what is « À compléter » or added to confirm. Done when the person answered it and, validated, `design.md`
holds the brand's idea and voice in two lines pointing to `brand/`, committed with `tokens.json`, `design: brand`.

## Handing back

The idea, what came from where, what is « À compléter » or to confirm and by whom. In the person's language, four
lines at most.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "The direction and logo are chosen: the guide already exists" | They are its inputs. The guide sets the brand and shows how to use it. |
| "A `brand.md` says it all, faster" | Nobody judges a brand in Markdown. The pages, on the template. |
| "Their guide says « à venir », everything goes through the agency: I'll invent nothing" / "No moodboard: no photography page" | Completed as a proposal marked « à confirmer »: never missing, never theirs. |
| "Minimal: two pages, validated later" / "A big job: I'll stop and ask whether to go on" | Minimal is its values, not its pages or steps: every page, the `ask`, the commit. |
