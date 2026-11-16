---
name: design-flows
description: Use when a project needs its user flows — each key task drawn from where people come in to every way it ends, through screens, choices, errors and what the system does — asked alone (« fais-moi les user flows », « le parcours de réservation ») or as a step of `design`.
metadata:
  kind: step
---

# Draw the user flows

One Mermaid file per key task in `.jarvis/design/flows/`: every way in, every choice with all its answers, every
error with its way out, so a wireframe, a ticket or a test knows what happens next without guessing.

Before writing: [common.md](../design/common.md) (`canvas.json`, `design.md`, commits) and
[diagrams.md](../design/diagrams.md) (the Mermaid file). States, words, what can fail: REQUIRED `ux`.

## Your bounds

A screen's number and name are the sitemap's (`design-sitemap`, which owns the numbering). No sitemap yet: say so in an
`ask` card before any flow — the sitemap first (`design-sitemap`), or the flow's screens numbered in a minimal sitemap
marked « À compléter » in `design.md`. The sitemap committed, its handing back is not yours: come back here and
draw the flow in the same turn. A screen the flow needs and the sitemap lacks: added to the sitemap first, by
its rules. What the product leaves open (a refund rule, a limit, a delay) is asked or drawn « À compléter », never
invented.

## 1. Choose the tasks

Read `.jarvis/` (what matters, who uses it and when), the sitemap, and `.jarvis/design/` (`personas/`, `journey/`
if present: their tasks). The key tasks: the product's reason to exist first, then what each role does most, then
what costs money or trust (paying, cancelling). Offer them in one `ask`, `answer: many`, each with one line on why.
Done when the person has chosen.

## 2. Draw each flow

For each task, copy a template of `templates/` (`reserver.mmd` a booking, `modifier-annuler.mmd` a change or
cancellation: two fills of the same rules) into `flows/<task>.mmd`, its example fill replaced entirely:

- **The heading**: `title`, `task` (verb + object), `who` (who and in what moment), `success` (a fact the product
  can check: « the booking is in the list, the e-mail sent »).
- **Every way in** as an `entry`: a tab, a link in an e-mail, a notification.
- **The happy path first**, top of the file, so it reads in one row; then the detours, then the errors.
- **Every decision a diamond with all its answers drawn**; labels on links are verbs or « oui / non ».
- **Every error or empty state** a `state` with its screen's number, leading somewhere: a retry, a way back, an end.
- What happens without a screen (an e-mail, a refund, a reminder) a `system` node; each end a `finish`.

Done when every decision has all its answers, every state leads somewhere, every screen is the sitemap's.

## 3. Show them

Declare them in `canvas.json`, `"deliverable": "flows"`, one frame per flow titled by its `title`; run the canvas
script (`diagrams.md`). Then one `ask`: the flows, each rule you were given or left « À compléter », what you'd want
checked. Done when the script prints ✓, the person validated, and they are committed, `design: flows`.

## Handing back

Made as the input of another deliverable (a wireframe): no handing back — return to that skill's step. Otherwise: The flows drawn, each rule asked or « À compléter », any screen added to the sitemap. In the person's language, five
lines at most.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "One file with every task is easier to read" | One task per file: each has its own entries, success and ends. |
| "The refund rule is obvious, 48 h is standard" | It's theirs to say. Ask, or « À compléter ». |
| "This flow needs a screen 2.2, I'll add it here" | The sitemap gives numbers. Add it there first. |
| "The sitemap is done, I'll ask whether to go on" | They asked for the flow; the sitemap was its input. Go on. |
| "No sitemap, I'll number them as I go" | Numbers no sitemap holds are wrong in every wireframe after. Say it, ask. |
| "Validated in the card, that's enough" | It's done when it is committed. Commit on their yes. |
