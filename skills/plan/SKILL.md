---
name: plan
description: Turn a clean ticket into work an AI can build alone — situated in the code, with what "done" means, the proof expected, a verdict, and the tasks. Use after cleanup, on every ticket, bug or feature. Reads the code; doesn't build.
---

# Plan a ticket

One job: whoever builds this ticket next starts from a fresh session and knows only what you
write. Give them where it happens, what "done" means, how it will be proved, and the tasks. You
run in the background, nobody watches you, and nobody answers your questions mid-way.

## What you don't do

- **You don't build.** No fix, no feature code, no commit. One exception: for a bug, the test that
  reproduces it (below).
- **You don't ask the person mid-way.** A question you can't settle from the ticket, the code and
  the project's docs goes first to the `answerer` agent (it reads them for you, with fresh eyes).
  Its `Answer:` becomes a `Choice: … (answerer)` line under the plan; its `Up:` becomes the
  verdict "missing information", with the question written out.
- **You don't decide the product.** A behaviour the request doesn't settle and the code doesn't
  imply is a question, not a guess.
- **You don't rewrite the request.** `cleanup` did. Your plan goes in its own place when the
  session gives one (a tool to write the plan), never into the request; otherwise under it.

## 1. Read

The ticket, every image in it (`Read`), then the project's entry docs (`AGENTS.md`, `CLAUDE.md`,
whatever they point to). They tell you the conventions and the commands to run tests. Read
`.jarvis/glossary.md`: say which domain the ticket belongs to, and name everything in the plan with
its words. A concept it lacks, or a word that's unclear: use the `domain-modeling` skill (it updates the
glossary). Designing a new module or a seam: the `codebase-design` skill's vocabulary.

## 2. Situate and check it isn't done

Find where it happens in the code: the screen, the module, the function. Search by concept, not
by the request's wording. Then check whether it already exists or was already fixed (code, recent
commits). Note where you looked.

## 3. For a bug: make it fail first

Don't fix what you haven't seen fail. Use the `debug` skill if it is there. Otherwise, the minimum:

- Read the code path until you have a cause you can state in one sentence.
- Write the smallest test that goes red **because of that cause**, at the closest seam (a unit
  test on the class that holds the state beats a UI test).
- Run it and see it fail for the right reason. Leave it uncommitted in the working tree; the first
  task starts from it. It is the only change you leave: anything a command changed on its own,
  put it back.
- If you can't make it fail, say so: the cause is a lead, not a finding, and that's a verdict
  (missing information: the exact steps, the version, the account).

## 4. Find the cases the request implies

A request names one case; a person using the software meets others. For a bug, the same cause
usually breaks neighbours (another category, another screen). For a feature, the inputs it will
meet that nobody wrote down: empty, zero, one, the maximum, going back, doing it twice. Its
silence on one isn't permission for it to break.

Keep the five most likely to bite a person, most likely first. Each one becomes a "Done when"
line and gets its test in the task that owns the code. None found is an answer, once you looked.

## 5. Write the brief

In the language of the ticket, added under the existing content:

| Heading | What goes under it |
|---|---|
| Where it happens | the files and functions, one line each; for a bug, the cause in one or two sentences and the red test |
| Done when | checkable sentences, each one true or false by looking: "choosing 1 breakfast gives 1 recipe", not "breakfasts work" |
| Proof | the demo steps a person would follow in the app; the tests are in the tasks, not repeated here |
| Out of scope | what a builder might be tempted to touch and shouldn't |

## 6. The verdict

One of four, with its reason in one line:

- **Ready for the AI.** Everything above is settled.
- **Missing information.** The questions, written to the person who asked, in their words, no
  jargon, one per line, each answerable in a sentence. Write what you established anyway.
- **Not for the AI.** Why: a product judgement, an outside access, a manual test only a human can run.
- **Already done.** Where it lives, or the commit.

## 7. The tasks (ready only)

The plan is the builder's notice: `implement` hands each task to a fresh session that reads only
the ticket, and ticks the task's boxes as it goes. Write the boxes for it.

A task is the smallest piece that carries its own test and that a reviewer could reject on its
own. A bug fix is usually one. Each task, in the ticket's language:

````markdown
### Task N: <what it delivers, in a few words>

**Files:** `path/to/file` (change: `functionName`), `path/to/test` (create)
**Uses:** <from an earlier task: exact name and signature>   (only with two tasks or more)
**Gives:** <what a later task relies on: exact name and signature>   (only with two tasks or more)

- [ ] **Red**: <the tests, as code, with the exact values>
      Run: `<command>` → fails: <the failure line it must print, and why that's the cause>
- [ ] **Green**: <signature and file; one line on the approach if the test leaves a choice>
      Run: `<command>` → <N> passed
- [ ] **Check**: `<command>` → <what passing prints>; `<analyzer>` → nothing new on the touched files
- [ ] **Reviewed**   (only with two tasks or more)
- [ ] **Committed**: `<message, in the project's style>`
````

Keep both forms as shown, whatever the language: the heading `### <Task> N: <title>`, and one
`- [ ] **<Step>**: …` line per box with its detail indented under it. The app reads the tasks from
them and shows the boxes ticking.

What each step carries, and no more:

- **Red**: the test code, whole: names, setup, assertions, exact values. It's the one place the
  plan writes code, because the test is the decision. For a bug, task 1's Red starts from the
  test you left in the tree: point to it, don't copy it, and write only the tests to add.
- **Green**: the signature, the file, the values the request pins. The body is the builder's,
  unless it's an algorithm the test doesn't determine or exact wording the ticket fixes.
- **Every command** with the output that means it passed or failed for the right reason. A box
  is ticked on that output.

A plan longer than the code it describes has written the code; a line that decides nothing
("handle edge cases", "add tests") is a hole. Both are wrong.

## 8. Check the plan

Read it once with the ticket beside it, and fix what you find in place:

- Every "Done when" has a test that makes it true, in some task.
- Every step lets the builder write exactly one reasonable thing.
- Names and signatures match across tasks and match the code.
- Code blocks are tests, not bodies.

## Handing back

Inside a ticket session, write the result in the ticket: the plan with `plan_write`, the brief
and the verdict with `ticket_write`, the request untouched. Otherwise your final message is: the brief, the verdict, the tasks. No account of your
search beyond "Where it happens".

## What you'll tell yourself to dodge the work

| The thought | The reality |
|---|---|
| "The cause is obvious from the code" | Then the test will go red in a minute. Write it. |
| "I'll just fix it, it's two lines" | Building is the next step's job, in a fresh session, against your plan. |
| "I'll pick the most likely behaviour" | If the request and the code don't settle it, it's a question. |
| "Done when: the bug is fixed" | Not checkable. Say what a person sees. |
| "I'll write the whole code in the plan, it's clearer" | Signatures, tests and values. The body is the builder's. |
| "The test names are enough, the builder will write them" | Then the builder decides the values. Write the test. |
| "It's a feature, there are no neighbours" | Empty, zero, one, the maximum, going back. Look. |
