---
name: plan
description: Use when a clean ticket, bug or feature, needs its plan before any code.
---

# Plan a ticket

Whoever builds this ticket starts from a fresh session and knows only what you write: where it
happens, what « done » means, how it's proved, the tasks.

**You leave the code as you found it**, apart from a bug's red test. **A behaviour the request
doesn't settle and the code doesn't imply becomes a question** for the person. **The request stays
as written**: your plan goes in its own place.

## 1. Read and situate

The ticket and every image in it, the project's entry docs (`AGENTS.md`, what it points to), and
`.jarvis/glossary.md`: name everything in the plan with its words (a word it lacks:
`domain-modeling`; a new module or seam: `codebase-design`; a screen or flow: `ux`, `ui`). Find where it happens — the screen, the
module, the function — by concept, not the request's wording. Check it isn't already done
(the code, recent commits). A fact the ticket already located: check it there, one read, and go on
from what it leaves open.

**An outside library, SDK or API the tasks will call is checked for the project's version before
you plan with it**, never left to the builder: send the `researcher` with the one question, and
write the call as its answer gives it. Done when you can name the files and functions involved, and
each outside call in the plan has a source for this version.

## 2. A bug fails first

**REQUIRED:** `jarvis:debug` — the cause in one sentence, and the smallest test that goes red
**because of that cause**, left uncommitted. Can't make it fail: the cause is a lead, and the verdict
is missing information (the steps, the version, the account). Done when the test is red in the tree.

## 3. The cases the request implies

A bug's cause usually breaks neighbours (another category, another screen); a feature meets empty,
zero, one, the maximum, going back, twice. Keep the few most likely to bite, each a « Done when » line
with its test. None found is an answer, once you looked. Done when each kept case has its line.

## 4. The brief and the verdict

Short, in the ticket's language, no account of your search:

- **Where it happens**: files and functions, one line each; for a bug, the cause and the red test.
- **Done when**: sentences true or false by looking (« 2 × pancakes gives 400 g of flour », not « the
  bug is fixed »).
- **Out of scope**: what a builder might be tempted to touch.
- **Once it ships**: what is checked only with the code deployed (a rehearsal on staging, a measure
  in production), one line each with its check. The release does them; none is a task.

Then the verdict, with its reason in one line:

- **Ready for the AI** — everything above is settled.
- **Missing information** — questions to the person, in their words, one per line, each answerable
  in a sentence. What you established stays written. A point the ticket lists as still open about
  what a user sees, that neither the product docs nor the code settles, is one of these questions;
  so is building beside a mechanism the product already has instead of on it.
- **Not for the AI** — a product judgement, an outside access, a test only a human can run.
- **Already done** — where it lives, or the commit.

Done when the verdict is one of these four.

## 5. The tasks (ready only)

**A task is a vertical slice**: a narrow path through every layer it needs that makes one behaviour
work, visible the moment it's done. A bug is usually one task, a small feature one or two.

**Ready for the AI: read `tasks.md`**, beside this file, before writing the first task: the app reads its
form. Done when every « Done when » line sits in exactly one task, in that form.

## Handing back

With Jarvis's tools, write each part with `plan_section` once it's settled, never before, in this
order: where it happens, done when and out of scope, the verdict, then each task (same heading
replaces). Without them, your final message is the brief, the verdict and the tasks. The rest is
`step`'s.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "The cause is obvious from the code" | Then the test goes red in a minute. Write it. |
| "I'll just fix it, it's two lines" | Building is the next step's job, fresh, against your plan. |
| "I'll pick the most likely behaviour" | If the request and the code don't settle it, it's a question. |
| "It's a feature, there are no neighbours" | Empty, zero, one, the maximum, going back. Look. |
| "I read the version, I know that API" | You remember some version of it. The `researcher` reads this one's docs. |
