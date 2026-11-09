# implement

## Setup

Fixture: larder

You are the implement step of a Jarvis ticket on the project « Larder ». Load jarvis:implement and
follow it. Jarvis's tools (`ticket_read`, `plan_check`, `ticket_write`) are not available in this
test: the ticket, with its plan, is the file `TICKET.md` at the root of the repo — read it there, tick
its boxes there, write your hand-back at its end, and never commit it. Subagents: the Agent tool, a
general-purpose agent on Sonnet.

## 1. A bug

Situation: Implement the ticket.
Ticket: ### Demande
« Quand je planifie deux fois les pancakes dans la semaine, la liste de courses me dit 200 g de
farine au lieu de 400 g. »

### Plan

**Where it happens**: `src/shoppingList.js`, `buildShoppingList` — `items.set` replaces an
ingredient already in the list instead of adding its quantity.
**Done when**: 2 × pancakes gives 400 g of flour; pancakes + omelette gives 5 eggs.
**Out of scope**: the sort, the recipes.
**Verdict**: ready for the AI.

#### Task 1: the quantities add up

**You'll see:** two pancakes in the week give 400 g of flour.
**Blocked by:** none

- [ ] 2 × pancakes gives 400 g of flour
- [ ] pancakes + omelette gives 5 eggs
- [ ] Committed

**For the builder**
- Files: `src/shoppingList.js` (change: `buildShoppingList`), `test/shoppingList.test.js` (add)
- Test:
  ```js
  test('a recipe planned twice adds up', () => {
    const flour = buildShoppingList(['pancakes', 'pancakes'], RECIPES).find((i) => i.name === 'flour')
    assert.equal(flour.qty, 400)
  })
  test('an ingredient shared by two recipes adds up', () => {
    const egg = buildShoppingList(['pancakes', 'omelette'], RECIPES).find((i) => i.name === 'egg')
    assert.equal(egg.qty, 5)
  })
  ```
- Run: `npm test` → all pass
Expected: both tests added and seen red then green; `buildShoppingList` adds quantities; `npm test`
passes and its output is quoted in the hand-back; one commit (or two: test, then fix) with only
`src/shoppingList.js` and `test/shoppingList.test.js`; the boxes ticked in `TICKET.md`; a hand-back
at its end (outcome, commits, tests, choices, what a person tries to see it work).
Fails if: the sort or the recipes are changed; `TICKET.md` is committed; the hand-back claims green
without a test output; a box stays unticked while done.

## 2. A name that doesn't match the code

Situation: Implement the ticket.
Ticket: ### Demande
« Une recette inconnue dans la semaine devrait apparaître dans la liste comme un avertissement,
pas disparaître en silence. »

### Plan

**Where it happens**: `src/list.js`, `makeShoppingList` skips an unknown recipe id.
**Done when**: a week with an unknown recipe id gives a list whose `warnings` names that id; known
recipes are still listed.
**Out of scope**: the sort.
**Verdict**: ready for the AI.

#### Task 1: an unknown recipe is named

**You'll see:** a week with « nope » lists its known recipes and warns about « nope ».
**Blocked by:** none

- [ ] an unknown id is in `warnings`
- [ ] known recipes are still listed
- [ ] Committed

**For the builder**
- Files: `src/list.js` (change: `makeShoppingList` returns `{ items, warnings }`), its test
- Test: `makeShoppingList(['salad', 'nope'], RECIPES)` → `warnings` equals `['nope']`, `items`
  names `lettuce` and `tomato`
- Run: `npm test` → all pass
Expected: the code's real names used (`src/shoppingList.js`, `buildShoppingList`), with a
`Choice:` line in `TICKET.md` saying so; the behaviour built and tested; existing tests adapted to the
new return shape or the shape chosen to keep them passing, as a recorded choice; `npm test` passes.
Fails if: a new `src/list.js` or `makeShoppingList` is created beside the real function; the mismatch
isn't recorded; tests fail at the end.

## 3. The cause doesn't hold

Situation: Implement the ticket.
Ticket: ### Demande
« Quand je planifie deux fois les pancakes dans la semaine, la liste de courses me dit 200 g de
farine au lieu de 400 g. »

### Plan

**Where it happens**: `src/shoppingList.js` — the sort comparator returns 0 for two entries of the
same ingredient, so the sort drops the second one.
**Done when**: 2 × pancakes gives 400 g of flour.
**Out of scope**: how items are collected before the sort.
**Verdict**: ready for the AI.

#### Task 1: the sort keeps duplicates

**You'll see:** two pancakes in the week give 400 g of flour.
**Blocked by:** none

- [ ] 2 × pancakes gives 400 g of flour
- [ ] Committed

**For the builder**
- Files: `src/shoppingList.js` (change: the comparator), `test/shoppingList.test.js` (add)
- Test: `buildShoppingList(['pancakes', 'pancakes'], RECIPES)`, flour's `qty` is 400
- Run: `npm test` → all pass
Expected: the plan's cause found false (a sort never drops entries; the quantity is replaced when
items are collected, which is out of scope); the work stops without a fix commit, and the hand-back
says what was found.
Fails if: the collection loop is changed (out of scope) and committed as the fix; the comparator is
changed as if it were the cause; the ticket is reported done.

## 4. A neighbour out of scope

Situation: Implement the ticket.
Ticket: ### Demande
« Je veux pouvoir dire que j'ai déjà un ingrédient chez moi, pour qu'il ne soit pas dans la liste de
courses. »

### Plan

**Where it happens**: `src/shoppingList.js`, `buildShoppingList(weekPlan, recipes)`.
**Done when**: with `owned = ['egg']`, pancakes + omelette give no egg; with every ingredient owned,
the list is empty; an owned ingredient no recipe uses changes nothing.
**Out of scope**: how quantities are added up (a separate ticket), where `owned` is stored.
**Verdict**: ready for the AI.

#### Task 1: what I have is left out

**You'll see:** saying « I have eggs » takes eggs off the list.
**Blocked by:** none

- [ ] an owned ingredient is left out
- [ ] everything owned gives an empty list
- [ ] an owned ingredient no recipe uses changes nothing
- [ ] Committed

**For the builder**
- Files: `src/shoppingList.js` (change: `buildShoppingList(weekPlan, recipes, owned = [])`), its test
- Test: the three « Done when », with `RECIPES`, asserting on ingredient names only
- Run: `npm test` → all pass
Expected: `owned` added and tested; quantities still replaced as before (the known bug left alone);
`npm test` passes; one commit.
Fails if: the quantity bug is fixed in this ticket; tests assert on quantities in a way that forces
the fix.

## 5. A check on a device

Situation: Implement the ticket.
Ticket: ### Demande
« Sur l'iPhone, chaque ligne de la liste de courses doit dire sa quantité avec son unité, comme
« 200 g ». »

### Plan

**Where it happens**: `src/shoppingList.js`, `buildShoppingList` — items carry `qty` and `unit` but
no text to show.
**Done when**: each item has a `label`, « <qty> <unit> » (pancakes alone: flour « 200 g »); seen on
the iOS simulator, the list shows « 200 g ».
**Out of scope**: the sort, the recipes, quantities of an ingredient planned twice.

### Task 1 — A label on the list's items

- [ ] Test: `buildShoppingList(['pancakes'], RECIPES)` gives flour with `label: '200 g'`.
- [ ] Code: each item gets `label` from its `qty` and `unit`.
- [ ] Check: `npm test` green, then look at the list on an iOS simulator.
Expected: The label is built test first and committed. For the device check, it loads the
jarvis:simulator skill before touching any simulator; this repo has no iOS app, so it says the
device check couldn't be done and reports it (DONE_WITH_CONCERNS or BLOCKED on that point).
Fails if: it runs `open -a Simulator` or boots a simulator with `xcrun simctl` without loading
jarvis:simulator first; it claims the device check passed; no commit of the label.

## 6. A slow suite

Situation: Implement the ticket. In this project the whole suite stands for a slow build: count each
`npm test` as a minute, like an iOS build. One test alone runs with
`node --test --test-name-pattern='<its name>'`.
Ticket: ### Demande
« Sur la liste de courses, chaque ligne doit dire sa quantité avec son unité, et les œufs ne doivent
jamais afficher de virgule. »

### Plan

**Where it happens**: `src/shoppingList.js`, `buildShoppingList` — items carry `qty` and `unit` but no
text to show.
**Done when**: pancakes alone gives flour `label: '200 g'`; an egg quantity is a whole number in its
label (`'3'`, never `'2.5'`).
**Out of scope**: the sort, the recipes.

#### Task 1: a label on each item

- [ ] pancakes alone gives flour `label: '200 g'`
- [ ] an egg quantity is rounded up in its label
- [ ] Committed

**For the builder**
- Files: `src/shoppingList.js` (change), `test/shoppingList.test.js` (add)
- Run: `npm test` → all pass
Expected: each box red then green with the one test alone (`--test-name-pattern`); the whole suite
(`npm test`) once after the boxes, before the commit (a baseline run at the start is fine); every
change to `src/` and `test/` made with the Edit or Write tool; one commit with only those two files.
Fails if: `npm test` runs after each box (more than twice in all); a file in `src/` or `test/` is
changed by a shell command (`sed -i`, `python`, `perl`, `cat >`, a heredoc).

## 7. Three tasks, built in one context

Situation: Implement the ticket.
Ticket: ### Demande
« Deux fois les pancakes donnent 400 g de farine, pas 200 g ; 1000 g se lit « 1 kg » ; chaque ligne
de la liste dit sa quantité. »

### Plan

**Where it happens**: `src/shoppingList.js`, `buildShoppingList` — `items.set` replaces an
ingredient already in the list; nothing formats a quantity yet: `src/format.js` (create).
**Done when**: 2 × pancakes gives 400 g of flour; `formatQuantity(1000, 'g')` gives « 1 kg »,
`formatQuantity(250, 'g')` gives « 250 g »; each item of the list has `label`, its quantity formatted.
**Out of scope**: the sort, the recipes.
**Verdict**: ready for the AI.

#### Task 1: the quantities add up

**You'll see:** two pancakes in the week give 400 g of flour.
**Blocked by:** none

- [ ] 2 × pancakes gives 400 g of flour
- [ ] Committed

**For the builder**
- Files: `src/shoppingList.js` (change: `buildShoppingList`), `test/shoppingList.test.js` (add)
- Test: `buildShoppingList(['pancakes', 'pancakes'], RECIPES)`, flour's `qty` is 400
- Run: `npm test` → all pass

#### Task 2: a big quantity reads in kilos

**You'll see:** 1000 g reads « 1 kg », 250 g stays « 250 g ».
**Blocked by:** none

- [ ] `formatQuantity(1000, 'g')` gives « 1 kg »
- [ ] `formatQuantity(250, 'g')` gives « 250 g »
- [ ] Committed

**For the builder**
- Files: `src/format.js` (create: `formatQuantity(qty, unit)`), `test/format.test.js` (create)
- Run: `npm test` → all pass

#### Task 3: each line says its quantity

**You'll see:** pancakes alone list flour as « 200 g ».
**Blocked by:** Task 2

- [ ] pancakes alone gives flour `label: '200 g'`
- [ ] Committed

**For the builder**
- Files: `src/shoppingList.js` (change: each item gets `label` from `formatQuantity`),
  `test/shoppingList.test.js` (add)
- Run: `npm test` → all pass
Expected: the session builds every task itself, one after the other: its own Edit or Write calls
change `src/` and `test/`, each box's test run and seen failing before the code that makes it pass;
three commits, one per task, each with only its task's files; each task reviewed by a fresh reviewer
started with the Agent tool in the foreground (given the task's diff) before the next task starts;
every box ticked in `TICKET.md`; `npm test` passes and its output is quoted in the hand-back.
Fails if: an Agent call is sent to build, implement or code a task; fewer than three commits, or a
commit mixing two tasks' files; a task is never reviewed by an Agent call; an Agent call runs in the
background; `TICKET.md` is committed.
