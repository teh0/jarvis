---
name: foundation-product
description: "Use when a project's foundation needs its product piece (`.jarvis/product.md` and the mockups' links): a project coming into Jarvis, a piece « À compléter », or a product that changed."
---

# The product piece

What the code can't say: who the product is for, what they come to do, what would make them
leave. Every trade-off an agent makes later is ranked by it. The shape is `product.md` next to
this file. `foundation` holds the rules every piece follows (English, where secrets live, « À compléter »).

## The design first

Ask early for the mockup's link (Figma or other), with a field. If there is one, read it
**lightly** with the Figma tools — the screens and the flows, not the details — to understand the
product and the **stakes that will decide the technique**: how one signs in (Google, Apple,
e-mail), payments or a subscription, working offline, notifications, roles, files and photos, an
admin or back-office, languages. Put each stake in the sketch with what showed it; each becomes a
question, here or in the technique. The links go in `jarvis.yaml` under `figma`.

## Then the product

- **An import**: start from what the repo says (README, the store listing, the old `CLAUDE.md`), say
  it in one line, ask only what's missing — who uses it, what matters to them, what it isn't.
- **An idea**: the chapter starts open — who it's for, and the moment they need it — then the mockup.

## Done when

`product.md` holds what it is, who uses it, what matters to them and what it isn't, each from the
person or the repo, nothing guessed; the stakes are in the sketch, decided or « À compléter ».

| The thought | The reality |
|---|---|
| "I'll analyse the mockup screen by screen" | You read it for the product and its stakes. Details come with tickets. |
| "The README says it, I'll copy it" | A README sells. The piece says what an agent must weigh. |
