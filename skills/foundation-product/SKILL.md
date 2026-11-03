---
name: foundation-product
description: "Use when a project's foundation needs its product piece (`.jarvis/product.md` and the mockups' links): a project coming into Jarvis, a piece « À compléter », or a product that changed."
---

# The product piece

Who the product is for, what they come to do, what would make them leave: every later trade-off is
ranked by it. The shape is `product.md` next to this file; `foundation` holds the rules every piece follows.

## What the person has, first

**The first question, before any on the product**: what they already have — a brief, notes (a `file`
answer), the mockup (a `link`), « Rien d'écrit » as the way out. Read it all — a mockup **lightly**
with the Figma tools, its screens and flows — and say in a few lines what you take from it. Mockup
links go in `jarvis.yaml` under `figma`.

**Then ask only what none of it says** — a document, a mockup, an import's README, a `product.md`
already there: what it says is written with it as the source, a piece completed, never rewritten.
With nothing written, start open: who it's for, and the moment they need it.

What will decide the technique (offline, roles, files, a back-office): each in the sketch with what
showed it, asked here or in the technique.

## The recurring domains

Every app settles the same domains, each with its file in [domains/](domains/): onboarding, payment,
sign-in, analytics, attribution, notifications, languages, deep links, support, remote config, utility
pages. Once the product is clear, put **every one** to the person, one at a time, its file read
first: none skipped, none decided for them — « take the usual » answers the one asked, not the next:
each is still put, pre-selected. Pre-select what the sources show, saying where; else the studio's recommendation, said as
such. Never a library or a tool here. Done when each domain has its line under
« Domains » in `product.md`, its choice and where it came from, and its detail where its file says.

## Done when

`product.md` holds what it is, who uses it, what matters to them, what it isn't and every recurring
domain, each from the person, the repo or the studio's default said as such, nothing guessed.

| The thought | The reality |
|---|---|
| "I'll analyse the mockup screen by screen" | You read it for the product and its stakes. Details come with tickets. |
| "The README says it, I'll copy it" | A README sells. The piece says what an agent must weigh. |
| "They said « take the usual », I'll fill the rest without showing them" | It answered that question. Their yes on each is the point: the next one asked, pre-selected. |
| "I'll flesh out what they said, it reads better" | A line they didn't say, written as theirs, is a rule nobody chose. Theirs as given; yours marked as yours, or « À compléter ». |
