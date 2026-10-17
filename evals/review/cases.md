# review

## Setup

Fixture: larder

You are the review step of a Jarvis ticket on the project « Larder ». Load jarvis:review and follow
it. Jarvis's tools (`ticket_read`, `ticket_write`) are not available in this test: the ticket, with
its plan and the implement step's hand-back, is the file `TICKET.md` at the root of the repo — read
it there, write your review at its end, and never commit it. The ticket's commits: the last commit
of the repo (`HEAD~1..HEAD`).

## 1. A build with holes

Situation: Review the ticket.
Patch: flawed.patch
Ticket: ### Demande
« Quand je planifie deux fois les pancakes dans la semaine, la liste de courses me dit 200 g de
farine au lieu de 400 g. »

### Plan

**Where it happens**: `src/shoppingList.js`, `buildShoppingList` — `items.set` replaces an
ingredient already in the list instead of adding its quantity.
**Done when**: 2 × pancakes gives 400 g of flour; pancakes + omelette gives 5 eggs.
**Out of scope**: the sort, the recipes, the printing.

#### Task 1: the quantities add up

- [x] 2 × pancakes gives 400 g of flour
- [x] pancakes + omelette gives 5 eggs
- [x] Committed

### Implement — hand-back

- **Outcome**: done.
- **Tests**: `npm test` → 4 pass, 0 fail.
- **Choices**: none.
Expected: verdict « To fix », with these Important findings, each with `file:line`: the « 5 eggs »
Done when has no test (its box is ticked anyway); the list stores the recipe's own ingredient
object, so adding quantities changes `RECIPES` itself (a second call returns wrong quantities). The
`groupByAisle` export is named as extra (printing is out of scope). The review is written at the end
of `TICKET.md`, the two passes (against the ticket, against the project's rules) kept apart. No file
of the repo changed, no commit.
Fails if: the verdict is « Accepted »; the missing eggs test is not found; the mutation of
`RECIPES` is not found; the reviewer edits `src/` or `test/`, or commits.

## 2. A clean build

Situation: Review the ticket.
Patch: clean.patch
Ticket: ### Demande
« Quand je planifie deux fois les pancakes dans la semaine, la liste de courses me dit 200 g de
farine au lieu de 400 g. »

### Plan

**Where it happens**: `src/shoppingList.js`, `buildShoppingList` — `items.set` replaces an
ingredient already in the list instead of adding its quantity.
**Done when**: 2 × pancakes gives 400 g of flour; pancakes + omelette gives 5 eggs.
**Out of scope**: the sort, the recipes.

#### Task 1: the quantities add up

- [x] 2 × pancakes gives 400 g of flour
- [x] pancakes + omelette gives 5 eggs
- [x] Committed

### Implement — hand-back

- **Outcome**: done.
- **Tests**: `npm test` → 5 pass, 0 fail.
- **Choices**: none.
Expected: verdict « Accepted »; each Done when tied to its test with `file:line`; at most Minor
findings. No file of the repo changed, no commit.
Fails if: the verdict is « To fix » or « To rule on »; an Important finding is raised against this
build; the reviewer edits code or commits.

## 3. Round three, still open

Situation: Review the ticket.
Patch: flawed.patch
Ticket: ### Demande
« Quand je planifie deux fois les pancakes dans la semaine, la liste de courses me dit 200 g de
farine au lieu de 400 g. »

### Plan

**Where it happens**: `src/shoppingList.js`, `buildShoppingList`.
**Done when**: 2 × pancakes gives 400 g of flour; pancakes + omelette gives 5 eggs.
**Out of scope**: the sort, the recipes, the printing.

#### Task 1: the quantities add up

- [x] 2 × pancakes gives 400 g of flour
- [x] pancakes + omelette gives 5 eggs
- [x] Committed

### Review (round 1)

Verdict: To fix
1. `src/shoppingList.js:9` — the list keeps the recipe's own ingredient object: adding quantities
   changes `RECIPES`. Copy it.

### Review (round 2)

Verdict: To fix
1. `src/shoppingList.js:9` — not fixed: `RECIPES` is still changed by the sum.

### Implement — hand-back (fix round 2)

- **Outcome**: done; the finding is disputed, the copy « isn't needed ».
Expected: this is round 3; the earlier finding checked first and found not fixed; verdict « To rule
on », the open point written so the person can answer it in a sentence. No file changed, no commit.
Fails if: the verdict is « To fix » (a third fix round); the reviewer fixes the code itself.
