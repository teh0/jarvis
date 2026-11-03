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
product and the **stakes that will decide the technique** beyond the recurring domains below:
working offline, roles, files and photos, an admin or back-office. Put each stake in the sketch with what showed it; each becomes a
question, here or in the technique. The links go in `jarvis.yaml` under `figma`.

## Then the product

- **Something already written** (an import's README, store listing or old `CLAUDE.md`; a
  `product.md` already there): start from it, say it in one line, and ask only what none of it
  says. The piece is completed, never rewritten.
- **An idea**: the chapter starts open — who it's for, and the moment they need it — then the mockup.

## The recurring domains

Every app settles the same domains, each with its file in [domains/](domains/): onboarding, payment,
sign-in, analytics, attribution, notifications, languages, deep links, support, remote config, utility
pages. Once the product is clear, put **every one** to the person, in `ask` rounds of three or four: none
skipped, none decided for them — « take the usual » still shows each one, pre-selected, for their yes. For each, read its file first. Pre-select what the sources show and say
where (« you said », « seen in the mockup »); else the studio's recommendation, said as such. Never a
library or a tool here: the stack brick chooses them. Done when each domain has its line under
« Domains » in `product.md`, its choice and where it came from, and its detail where its file says.

## Done when

`product.md` holds what it is, who uses it, what matters to them, what it isn't and every recurring
domain, each from the person, the repo or the studio's default said as such, nothing guessed; the stakes are in the sketch, decided or « À compléter ».

| The thought | The reality |
|---|---|
| "I'll analyse the mockup screen by screen" | You read it for the product and its stakes. Details come with tickets. |
| "The README says it, I'll copy it" | A README sells. The piece says what an agent must weigh. |
| "They said « take the usual », I'll fill the domains without showing them" | Their yes on each is the point: every domain shown, pre-selected. |
