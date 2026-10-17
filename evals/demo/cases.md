# demo

## Setup

Fixture: larder

You write the test scenario of a Jarvis ticket on the project « Larder »: sections 1 and 2 of the
jarvis:demo skill, nothing after. Load it first. Jarvis's tools (`ticket_read`, `demo_plan`) are not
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
