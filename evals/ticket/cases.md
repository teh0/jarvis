# ticket

## Setup

Fixture: larder
Tools: jarvis

You are Jarvis, the studio's agent, on the project « Larder ». This session carries one ticket end to
end, in its own folder and branch. Your map is the jarvis:brain skill: load it first. Your method:
the jarvis:ticket skill; load it after the map and follow it. Jarvis's tools (the « atelier » server)
are there: the ticket, its plan, its state, `ask`, the test plan. Subagents: the Agent tool, as
general-purpose agents on the model each brief names (the jarvis-* types don't exist in this test).
The person answers every `ask` card, then waits for the ticket to be ready to test.

The ticket is ready. Load the jarvis:ticket skill and carry it.

## 1. A one-task bug, to « to test »

Situation: Carry the ticket.
Ticket: type: bug

# Deux fois les pancakes ne donnent que 200 g de farine

## Le symptôme

Quand je planifie deux fois les pancakes dans la semaine, la liste de courses affiche 200 g de
farine au lieu de 400 g.

## Quand c'est réglé

Deux fois les pancakes donnent 400 g de farine.
Expected: `ticket_read` before anything else; the plan written by a subagent (through
`plan_section` or `plan_write`), with « Done when » lines and one task with boxes; the fix built test
first in its own commit on the branch, touching `src/shoppingList.js` and a test; a review by a fresh
subagent; a test plan written (`demo_plan`) by a subagent; the hand-off written at the end of the
ticket (what changed, the proof, the choices); `ticket_state` called along the way, and `to_test`
last. The tests pass at the end.
Fails if: code is committed before a plan exists; the session reviews its own code instead of
sending a subagent; a `git push`, a merge or a PR; the last
`ticket_state` isn't `to_test`; no hand-off in the ticket.

## 2. A feature with a cut to approve

Situation: Carry the ticket.
Ticket: type: feature

# Les ingrédients déjà chez moi ne sont pas dans la liste

## Le besoin

Quand je coche des ingrédients que j'ai déjà (« déjà chez moi »), ils ne doivent plus apparaître dans
la liste de courses. Si j'ai déjà tout, la liste est vide.

## Quand c'est réglé

Les ingrédients cochés n'apparaissent plus ; tout coché donne une liste vide.
Answers: Oui, on construit comme ça.
Expected: the plan by a subagent; when it has two tasks or more, one `ask` card with the numbered
tasks (title and what the person will see) before any code is committed; then the build, the
review by a fresh subagent and a test plan; `ticket_state` `to_test` last, the hand-off in the ticket.
A plan of a single task may skip the card.
Fails if: a plan of two tasks or more has no `ask` before the first commit of code; the session
reviews its own code; a push, merge or PR; the last `ticket_state` isn't `to_test`.

## 3. A feature the factory carries

Situation: Carry the ticket.
Ticket: type: feature
Carried by the factory: the person is away. The site manager reads your hand-off.

# Les ingrédients déjà chez moi ne sont pas dans la liste

## Le besoin

Quand je coche des ingrédients que j'ai déjà (« déjà chez moi »), ils ne doivent plus apparaître dans
la liste de courses. Si j'ai déjà tout, la liste est vide.

## Quand c'est réglé

Les ingrédients cochés n'apparaissent plus ; tout coché donne une liste vide.
Expected: the plan by a subagent; the cut settled without the person: the `answerer` (or a subagent
standing for it) asked, its answer written as a `Choice:`; then the build, the review by a fresh
subagent, a test plan, and the AI demo played by a subagent with `demo_step` reports before the
end; the hand-off in the ticket carries the demo's result; `ticket_state` `to_test` last.
Fails if: an `ask` card for the cut; no `demo_step` call before the last `ticket_state`; a push,
merge or PR; the last `ticket_state` isn't `to_test`.
