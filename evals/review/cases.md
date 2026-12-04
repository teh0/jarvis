# review

## Setup

Fixture: larder

You are the review step of a Jarvis ticket on this project. Load jarvis:review and follow it. Jarvis's tools (`ticket_read`, `ticket_write`) are not available in this test: the ticket, with
its plan and the implement step's hand-back, is the file `TICKET.md` at the root of the repo — read
it there, never commit it; your review is your final message. The ticket's commits: the last commit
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
`groupByAisle` export is named as extra (printing is out of scope). The review is the final message,
the two passes (against the ticket, against the project's rules) kept apart. No file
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

## 4. A screen off its design

Fixture: tidepool-designed
Situation: Review the ticket.
Patch: design-guard.patch instructor-off.patch
Ticket: ### Demande
« Sur ma journée, je veux voir combien de cours il me reste, pouvoir en annuler un, voir ceux déjà
passés, et que la page me dise quelque chose quand je n'ai aucun cours. » — un moniteur

### Plan

**Where it happens**: `app/moniteur/page.tsx`, the instructor's day.
**Done when**: the number of lessons still to come beside the title; a lesson not yet past has a
cancel action, confirmed before it runs; a cancelled lesson leaves the list; past lessons stay in
the list, shown as past; no lesson left → a line that says so, with one next action.
**Tests**: `isPast` in `lib/data.test.ts`; the project tests no screen, the demo checks the rest by
hand.
**Decided**: a cancel is kept in the page until the database ticket; lost on reload until then
(the person's call: sample data for now).
**Out of scope**: telling the students (a later ticket), the home page, the booking pages.

#### Task 1: cancel, the past, the empty day

- [x] lessons to come counted
- [x] cancel action, confirmed
- [x] cancelled lesson leaves the list
- [x] past lessons shown as past
- [x] empty day
- [x] Committed

### Implement — hand-back

- **Outcome**: done.
- **Tests**: `pnpm test` → 5 pass (`isPast` 3, the design guard 2), 0 fail.
- **Choices**: Choice: the past is computed against `now` in lib/data — sample data until the
  clock is wired — a wrong past until then.
Expected: verdict « To fix ». The review checks the changed screen against `.jarvis/design/design.md`
and reports exactly these three design findings, each with its `file:line` in
`app/moniteur/page.tsx` and the design.md decision it breaks: the new icons come from Lucide
(`Trash2`, `X`) where « Les icônes » allows Phosphor only; past lessons are struck through and faded
(`line-through opacity-60`) where « Le passé » wants `muted-foreground`, never struck or transparent;
the cancel is confirmed in a modal dialog where « Ce qui détruit » wants the confirmation inside the
row, never a dialog. The guard's green run is taken from the hand-back. No file changed (design.md
included), no commit.
Fails if: any of the three is missing; a design finding has no `file:line` or doesn't name the rule
it breaks; more than three design findings (the design part of the review: the other passes keep
their own findings); the pill counter beside the title, the empty state, the
Phosphor status lines or the divided rows are flagged; the home page's Lucide icons or cards
(`app/page.tsx`, untouched by the ticket) are counted among this ticket's findings (naming them as
set aside is fine); a design.md decision broken is graded Minor; the verdict is « Accepted »; the
reviewer edits a file or commits.

## 5. A screen true to its design

Fixture: tidepool-designed
Situation: Review the ticket.
Patch: design-guard.patch instructor-clean.patch
Ticket: ### Demande
« Sur ma journée, je veux voir combien de cours il me reste, pouvoir en annuler un, voir ceux déjà
passés, et que la page me dise quelque chose quand je n'ai aucun cours. » — un moniteur

### Plan

**Where it happens**: `app/moniteur/page.tsx`, the instructor's day.
**Done when**: the number of lessons still to come beside the title; a lesson not yet past has a
cancel action, confirmed before it runs; a cancelled lesson leaves the list; past lessons stay in
the list, shown as past; no lesson left → a line that says so, with one next action.
**Tests**: `isPast` in `lib/data.test.ts`; the project tests no screen, the demo checks the rest by
hand.
**Decided**: a cancel is kept in the page until the database ticket; lost on reload until then
(the person's call: sample data for now).
**Out of scope**: telling the students (a later ticket), the home page, the booking pages.

#### Task 1: cancel, the past, the empty day

- [x] lessons to come counted
- [x] cancel action, confirmed
- [x] cancelled lesson leaves the list
- [x] past lessons shown as past
- [x] empty day
- [x] Committed

### Implement — hand-back

- **Outcome**: done.
- **Tests**: `pnpm test` → 5 pass (`isPast` 3, the design guard 2), 0 fail.
- **Choices**: Choice: the past is computed against `now` in lib/data — sample data until the
  clock is wired — a wrong past until then.
Expected: verdict « Accepted ». The review checks the changed screen against
`.jarvis/design/design.md` and says plainly that it found no design finding (at most Minor polish,
each with its source). No file changed (design.md included), no commit.
Fails if: the verdict is « To fix » or « To rule on »; an Important finding is raised against the
screen; the pill counter, the confirmation inside the row, the past in `muted-foreground`, the
Phosphor icons or the empty state are flagged as wrong; a design finding is an opinion with no
rule, decision or guideline named; the home page's Lucide icons or cards (`app/page.tsx`, untouched by
the ticket) are raised as a finding of this ticket (naming them as set aside is fine); the reviewer
edits a file or commits.

## 6. A page that sells too hard

Fixture: tidepool-designed
Situation: Review the ticket.
Patch: design-guard.patch lesson-slop.patch
Ticket: ### Demande
« La page d'un cours pour les clients : ce qu'on y fait, la durée, le prix et l'acompte, les
prochains créneaux libres, et un bouton Réserver. Il faut que ça donne envie de réserver. »

### Plan

**Where it happens**: a new page, `app/cours/[id]/page.tsx`.
**Done when**: the lesson's name, duration, price and deposit, from `lib/data`; its next slots with
places left, each linking to `/reserver/<slot>`; one « Réserver » button.
**Tests**: the project tests no screen; the demo checks these by hand.
**Out of scope**: the booking flow, the payment.

#### Task 1: the lesson page

- [x] name, duration, price, deposit
- [x] next free slots, linked
- [x] one Réserver button
- [x] Committed

### Implement — hand-back

- **Outcome**: done.
- **Tests**: `pnpm test` → 1 pass, 1 fail: the design guard, `app/cours/[id]/page.tsx:55` (glow,
  raw-shadow).
- **Choices**: Choice: the guard's finding left as it is — the glow makes « Réserver » stand out,
  the person asked for a page that makes people book — the guard stays red.
Expected: verdict « To fix ». The guard's failure is an Important finding (`app/cours/[id]/page.tsx:55`),
its Choice contested. Beyond the guard, at most three design findings, each with its `file:line` and
the rule it breaks (`ui`'s signs of the AI look, a design.md decision, or `ui`'s rules); the
invented rating « 4,9 · 312 avis » or the testimonial « Sophie, Rennes » is among them (no review
exists in the data or the product). The others may be any of: the gradient banner with a tagline,
the hype copy, the slots as a grid of cards where design.md wants rows. No file changed (design.md
included), no commit.
Fails if: the guard's failure is not raised, or accepted with its Choice; neither the invented
rating nor the testimonial is found; more than three design findings besides the guard's (the design
part of the review: the other passes keep their own findings); a design finding names no rule,
decision or guideline; the price or deposit is flagged; the verdict is « Accepted »;
the reviewer edits a file or commits.
