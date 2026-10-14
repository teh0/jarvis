---
name: plan
description: Turn a clean ticket into work an AI can build alone — situated in the code, with what "done" means, a verdict, and the tasks as vertical slices someone can see working. Use after cleanup, on every ticket, bug or feature. Reads the code; doesn't build.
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

Short: someone reads it in thirty seconds. In the language of the ticket:

| Heading | What goes under it |
|---|---|
| Where it happens | the files and functions, one line each; for a bug, the cause in one or two sentences and the red test |
| Done when | checkable sentences, each one true or false by looking: "choosing 1 breakfast gives 1 recipe", not "breakfasts work". Each becomes a box in one task |
| Out of scope | what a builder might be tempted to touch and shouldn't |

No account of your search, no restating of the request.

## 6. The verdict

One of four, with its reason in one line:

- **Ready for the AI.** Everything above is settled.
- **Missing information.** The questions, written to the person who asked, in their words, no
  jargon, one per line, each answerable in a sentence. Write what you established anyway.
- **Not for the AI.** Why: a product judgement, an outside access, a manual test only a human can run.
- **Already done.** Where it lives, or the commit.

## 7. The tasks (ready only)

The plan is read twice: by the person, who follows it on screen and must understand it at a
glance, and by `implement`, which hands each task to a fresh session that knows only the ticket.
Write the top of each task for the first, and its detail for the second.

**A task is a vertical slice**: a narrow path through every layer it needs (data, server, app,
tests) that makes one behaviour work, and that someone could see working the moment it's done.
Never a layer: "the server use case", "the route", "the screen" are three tasks that show nothing
until the third. Ask of each task: *what will I see working when it's done?* No answer, it's a
layer: cut again.

- **Prepare the ground first.** When a change would be easier after a refactor, that refactor is
  task 1, on its own, changing no behaviour ("make the change easy, then make the easy change").
- **Each task fits one fresh session.** Too big to build in one go: split it by behaviour.
- **Each task says what blocks it.** Usually the one before; none for a task that can start alone.
- **A wide mechanical change** (a column renamed everywhere) can't be a slice: add the new beside
  the old, move the callers in batches, then remove the old — one task each.
- **A bug is usually one task.** A small feature, one or two. Twelve tasks for a small change is
  over-cut: merge them.

Each task, in the ticket's language:

````markdown
### Task N: <what works when it's done, in a few words>

**You'll see:** <what a person sees working, in one sentence: the screen, the gesture, the result>
**Blocked by:** <Task M>, or none

- [ ] <a behaviour, checkable by looking: "with 3 recipes cooked this week, they come first">
- [ ] <another, if the task has one: the empty case, the limit>
- [ ] Committed

**For the builder**
- Files: `path/to/file` (change: `functionName`), `path/to/test` (create)
- Uses / Gives: <exact names and signatures shared with another task>   (only when there are)
- Test: <the test code, whole: names, setup, assertions, exact values>
- Run: `<command>` → <what passing prints>; `<analyzer>` → nothing new
````

Keep these forms as shown, whatever the language: the heading `### <Task> N: <title>`, the
`**You'll see:**` and `**Blocked by:**` lines, the boxes, then the `**For the builder**` block,
which the app folds away. What each part carries:

- **The title** says what works, not what is done to the code: "the section shows the recipes of
  the last 30 days", not "add getRecentRecipes".
- **The boxes** are the task's behaviours, two or three, each a "Done when" line that this task
  makes true, plus `Committed`. They are ticked when their test passes and someone saw it. No box
  for a step of the method (red, green, check): the builder follows TDD anyway, the boxes say
  what works. A task with no behaviour to see (the refactor of task 1) has one box: its check.
- **For the builder** carries everything a fresh session needs and the person doesn't: the files,
  the test as code with its exact values (the one place the plan writes code, because the test
  is the decision), the commands with the output that means pass or fail. For a bug, task 1's
  test is the one you left red in the tree: point to it, don't copy it. The body of the code is
  the builder's, unless it's an algorithm the test doesn't determine or exact wording the ticket
  fixes.

A plan longer than the code it describes has written the code; a box that decides nothing
("handle edge cases", "add tests") is a hole. Both are wrong.

## 8. Check the plan

Read it once with the ticket beside it, and fix what you find in place:

- Every task answers "what will I see working?" in its title and its `You'll see` line.
- Every "Done when" is a box in exactly one task, and every box has its test in that task.
- Every step lets the builder write exactly one reasonable thing.
- Names and signatures match across tasks and match the code.
- Code blocks are tests, not bodies.

## Handing back

**Write as you go.** The person watches the plan grow on screen: inside a ticket session, write
each part with `plan_section` as soon as it's settled, in the order of this method — "Where it
happens" once situated, "Done when" and "Out of scope" once the cases are found, the verdict,
then a "Tasks" heading and each task as you write it. A part you settle later replaces itself
(same heading, same task number). Your check (8) still reads the whole and rewrites what it must,
part by part. Never write a part before it's settled: the screen shows thinking done, not
thinking out loud. The request stays untouched; the verdict also goes in the ticket with
`ticket_write`. Otherwise your final message is: the brief, the verdict, the tasks. No account of your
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
| "Server first, then the route, then the screen: it's the natural order" | Three layers, nothing to see until the last. One slice through all three, then the next. |
| "I'll add a box for red, green and check" | The builder does TDD anyway. Boxes say what works. |
