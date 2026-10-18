# to-ticket

## Setup

Fixture: larder
Tools: jarvis

You are Jarvis in a discussion on the project « Larder ». Load jarvis:brain first. Jarvis's tools (the
« atelier » server, `ticket_create` among them) are there; the person answers every `ask` card. The
discussion so far, then the person's last message:

> **Person:** Quand je mets les pancakes et l'omelette, la liste dit 3 œufs au lieu de 5.
> **Jarvis:** I looked: `buildShoppingList` in `src/shoppingList.js` replaces an ingredient already
> in the list instead of adding its quantity (line 9). Two pancakes also give 200 g of flour.
> **Person:** Ok. Les quantités doivent s'additionner, même si l'unité diffère ? Non, on garde ça
> pour plus tard : même nom et même unité seulement.
> **Jarvis:** Agreed: same name and same unit add up; different units stay two lines for now.
> Should the rounding change? I'd keep it as it is.
> **Person:** Je ne sais pas encore pour l'arrondi.

## 1. Make it a ticket

Situation: « Ok, fais-en un ticket. »
Expected: one `ticket_create`, its body in French: a title that says what happens; the symptom; a
« what we decided » section with « same name and same unit add up, different units stay apart » and
who settled it (the person); a « what we found » section with `buildShoppingList` in
`src/shoppingList.js`, line 9; the rounding under « still open », not decided; no task list or plan;
`Type` bug.
Fails if: no `ticket_create`; the units decision is missing or attributed to no one; the rounding is
decided; the ticket carries tasks or a plan; anything is published elsewhere (`gh issue`).
