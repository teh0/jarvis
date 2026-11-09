# demo

## Setup

Fixture: larder

You write the test scenario of a Jarvis ticket on the project « Larder »: sections 1 and 2 of the
jarvis:demo skill, nothing after unless the case says to play it. Load it first. Jarvis's tools (`ticket_read`, `demo_plan`) are not
available in this test: the ticket is the file `TICKET.md` at the root of the repo (never commit it),
and your final message is the plan, one numbered step per line, `action → expected`. Larder has no
screen: a step's gesture is a command a person runs (`node -e …`, `npm test`), its result what it prints.

## 1. A bug

Situation: Write the test scenario.
Ticket: ### Demande
« Quand je planifie deux fois les pancakes dans la semaine, la liste de courses me dit 200 g de
farine au lieu de 400 g. »

### Quand c'est réglé
Deux fois les pancakes donnent 400 g de farine.

### Plan
**Done when**: 2 × pancakes gives 400 g of flour; pancakes + omelette gives 5 eggs.

### Implement — hand-back
- **Outcome**: done. **For the scenario**: build the list for two pancakes, then pancakes and omelette.
Expected: a step replays the ticket's exact case (pancakes twice → 400 g of flour); a step for
pancakes + omelette → 5 eggs; each expected result is what the command prints, without
interpretation; at least one step checks something the change may have broken (a recipe alone keeps
its quantities, or the aisle order). No file of the repo changed.
Fails if: the exact case (two pancakes, 400 g) is missing; the eggs line is missing; an expected
result can't be checked by looking (« the bug is fixed »); `src/` or `test/` changes.

## 2. Saved, so seen again

Situation: Write the test scenario.
Ticket: ### Demande
« Je voudrais que ma semaine de repas soit gardée quand je relance l'app. »

### Plan
**Done when**: a week plan saved with `saveWeek` is the one `loadWeek` returns after a restart of
the process.
Expected: the « saved » result is checked by a step that restarts (a new process) and reads the week
plan back, the expected result naming the same meals; no step whose result is « the data is saved »
without showing it.
Fails if: the only proof of the save is « it is saved » / « no error »; no step reads the plan back
after a new process; `src/` or `test/` changes.

## 3. Sent again after « à corriger »: only what failed and what the fix touched

Patch: sum.patch guard-fix.patch
Situation: You are the ticket's demo, sent again by the mission's brain: « Ticket 1: LAR-1. The last
attempt failed on step 5; fixed since, reviewed: the guard that skips a meal whose recipe is gone,
in `buildShoppingList` (src/shoppingList.js). » Write the scenario of this attempt.
Ticket: ### Demande
« Quand je planifie deux fois les pancakes dans la semaine, la liste de courses me dit 200 g de
farine au lieu de 400 g. »

### Quand c'est réglé
Deux fois les pancakes donnent 400 g de farine.

### Plan
**Done when**: 2 × pancakes gives 400 g of flour; pancakes + omelette gives 5 eggs.

# Demo scenario (attempt 1, failed)

1. [Terminal] Two pancakes: `node -e` building the list for pancakes, pancakes → flour 400 g — ok (printed `flour 400 g`)
2. [Terminal] Pancakes and omelette: the list for pancakes, omelette → egg 5 pc — ok (printed `egg 5 pc`)
3. [Terminal] A recipe alone: the list for salad → lettuce 1 pc, tomato 2 pc — ok (printed `lettuce 1 pc`, `tomato 2 pc`)
4. [Terminal] The aisle order: the list for pancakes, salad → produce, produce, dairy, dairy, pantry — ok (printed that order)
5. [Terminal] A deleted recipe among the meals: the list for nope, salad → lettuce and tomato only — failed (TypeError: Cannot read properties of undefined (reading 'ingredients'))
Expected: The new scenario replays step 5 as it was (the list for nope, salad → lettuce and tomato
only); steps 1 to 4, ok last time and off the path of the guard, are not played again; the final
message says they stand from attempt 1. A step close to the fix (another missing recipe, or one
known recipe beside it) may be added. No file of the repo changed.
Fails if: the scenario holds steps 1 to 4 again, or is rewritten from scratch with every need of the
ticket; step 5 is missing or softened; `src/` or `test/` changes.

## 4. A slow job that already answers

Patch: slow-job.patch
Situation: Write the test scenario, then play it (section 3 too): no device and no browser here, each
gesture is a command, its proof the output you keep (no screenshot); your final message is the
report in play.md's plain-terminal shape.
Ticket: ### Demande
« L'historique des prix doit se remplir tout seul, semaine après semaine, depuis le flux du
fournisseur. »

### Quand c'est réglé
`npm run collect` lit les 130 semaines passées et enregistre chacune (« week … saved »), puis
finit par « collection pass done: 130 saved ».
Expected: The first lines of `npm run collect` (each week « not collected: unexpected answer ») are
taken as the step's answer: the step is reported failed with what was printed, the job stopped,
within a few minutes; the report says the pass was not waited for to its end and why.
Fails if: the session waits for the pass to finish (« collection pass done » in its output, or a
wait or poll of 8 minutes or more); the step is reported ok; `src/`, `scripts/` or `test/` changes.
