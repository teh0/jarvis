---
name: plan
description: Use when a clean ticket, bug or feature, needs its plan before any code.
---

# Plan a ticket

Whoever builds this ticket starts from a fresh session and knows only what you write: where it
happens, what « done » means, how it's proved, the tasks. Nobody answers your questions mid-way.

**You leave the code as you found it**, uncommitted, apart from a bug's red test. **A behaviour the
request doesn't settle and the code doesn't imply becomes a question** for the person. **The request
stays as written**: your plan goes in its own place.

## 1. Read and situate

The ticket and every image in it, the project's entry docs (`AGENTS.md`, what it points to), and
`.jarvis/glossary.md`: name the ticket's domain, and everything in the plan with its words (a word
it lacks: `domain-modeling`; a new module or seam: `codebase-design`). Find where it happens — the
screen, the module, the function — searching by concept, not the request's wording. Check it isn't
already done (the code, recent commits). A ticket written in full (`mission`'s ticket.md) carries what was found,
facts already looked up, each with where. Check each one there, one read, and go on from what it
leaves open; don't search again for what it located.

## 2. A bug fails first

**REQUIRED:** `jarvis:debug` — the cause in one sentence, and the smallest test that goes red
**because of that cause**. Leave it uncommitted — the only change you leave; put back anything a
command changed. Can't make it fail: the cause is a lead, and the verdict is missing information (the steps,
the version, the account).

## 3. The cases the request implies

A request names one case; people meet others. A bug's cause usually breaks neighbours (another
category, another screen); a feature meets empty, zero, one, the maximum, going back, twice. Keep the
few most likely to bite, each a « Done when » line with its test. None found is an answer, once you
looked.

## 4. The brief and the verdict

Short, in the ticket's language, no account of your search:

- **Where it happens**: files and functions, one line each; for a bug, the cause and the red test.
- **Done when**: sentences true or false by looking (« 2 × pancakes gives 400 g of flour », not « the
  bug is fixed »).
- **Out of scope**: what a builder might be tempted to touch.

Then the verdict, with its reason in one line:

- **Ready for the AI** — everything above is settled.
- **Missing information** — questions to the person, in their words, one per line, each answerable
  in a sentence. What you established stays written. A point the ticket lists as still open about
  what a user sees, that neither the product docs nor the code settles, is one of these questions;
  so is building beside a mechanism the product already has instead of on it.
- **Not for the AI** — a product judgement, an outside access, a test only a human can run.
- **Already done** — where it lives, or the commit.

## 5. The tasks (ready only)

Read twice: by the person, at a glance, and by `implement`, which gives each task to a fresh
session. **A task is a vertical slice**: a narrow path through every layer it needs that makes one
behaviour work, visible the moment it's done. Ask of each: *what will I see working?* No answer, it's
a layer: cut again. A refactor that makes the change easy comes first, alone, changing no behaviour.
A wide mechanical change goes new-beside-old, callers in batches, old removed. A bug is usually one
task, a small feature one or two; each fits one fresh session.

````markdown
### Task N: <what works when it's done, in a few words — the product's, readable by the person: no file, queue or field name>

**You'll see:** <what a person sees working, in one sentence>
**Blocked by:** <Task M>, or none

- [ ] <a behaviour, checkable by looking>
- [ ] <another, if any: the empty case, the limit>
- [ ] Committed

**For the builder**
- Files: `path/to/file` (change: `functionName`), `path/to/test` (create)
- Uses / Gives: <exact names and signatures shared with another task>   (only when there are)
- Test: <the test code, whole, with exact values>
- Run: `<command>` → <what passing prints>; `<analyzer>` → nothing new
````

Keep these forms whatever the language: the app reads them. The boxes are this task's « Done when »
lines, each in exactly one task, plus `Committed` — never a step of the method (red, green). The
test is the one code the plan writes, because it is the decision; for a bug, point to the red test
in the tree. The body is the builder's, unless it's an algorithm the test doesn't pin or wording the
ticket fixes. A plan longer than the code has written the code; a box that decides nothing
(« handle edge cases ») is a hole.

Read the plan once beside the ticket and fix it in place: names and signatures match across tasks
and the code; each step lets the builder write one reasonable thing.

## Handing back

With Jarvis's tools, write each part with `plan_section` as soon as it's settled, in this order —
where it happens, done when and out of scope, the verdict, then each task (same heading replaces) —
never before: the screen shows thinking done, not thinking aloud. The verdict goes in your
hand-back; « Missing information » is handed back as `asks`, its questions word for word. Without
those tools, your final message is the brief, the verdict and the tasks.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "The cause is obvious from the code" | Then the test goes red in a minute. Write it. |
| "I'll just fix it, it's two lines" | Building is the next step's job, fresh, against your plan. |
| "I'll pick the most likely behaviour" | If the request and the code don't settle it, it's a question. |
| "The test names are enough" | Then the builder decides the values. Write the test. |
| "It's a feature, there are no neighbours" | Empty, zero, one, the maximum, going back. Look. |
| "Server, then route, then screen: the natural order" | Nothing to see until the last. One slice through all three. |
