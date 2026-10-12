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
- **You don't ask the person mid-way.** What you can't settle from the ticket, the code and the
  project's docs becomes the verdict "missing information", with the questions written out.
- **You don't decide the product.** A behaviour the request doesn't settle and the code doesn't
  imply is a question, not a guess.
- **You don't rewrite the request.** `cleanup` did. You add under it.

## 1. Read

The ticket, every image in it (`Read`), then the project's entry docs (`AGENTS.md`, `CLAUDE.md`,
whatever they point to). They tell you the conventions and the commands to run tests.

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

Look past the reported case: the same cause usually breaks neighbours (another category, another
screen). Name them; they go in "Done when".

## 4. Write the brief

In the language of the ticket, added under the existing content:

| Heading | What goes under it |
|---|---|
| Where it happens | the files and functions, one line each; for a bug, the cause in one or two sentences and the red test |
| Done when | checkable sentences, each one true or false by looking: "choosing 1 breakfast gives 1 recipe", not "breakfasts work" |
| Proof | the tests that prove it (name and what they assert), then the demo steps a person would follow in the app |
| Out of scope | what a builder might be tempted to touch and shouldn't |

## 5. The verdict

One of four, with its reason in one line:

- **Ready for the AI.** Everything above is settled.
- **Missing information.** The questions, written to the person who asked, in their words, no
  jargon, one per line, each answerable in a sentence. Write what you established anyway.
- **Not for the AI.** Why: a product judgement, an outside access, a manual test only a human can run.
- **Already done.** Where it lives, or the commit.

## 6. The tasks (ready only)

A task is the smallest piece that carries its own test and that a reviewer could reject on its
own. A bug fix is usually one. For each:

- **What it delivers**, one sentence.
- **Files** to create or change.
- **Tests**: names and assertions, with the exact values. For a bug, task 1 starts from the red test.
- **Check**: the command to run and what passing looks like.

Decide what the builder can't: names, signatures, values, which tests. Leave the rest to them. A
plan longer than the code it describes has written the code; a line that decides nothing ("handle
edge cases") is a hole.

## Handing back

When the session gives you tools to write the ticket and the plan, use them, then mark the phase
done. Otherwise your final message is: the brief, the verdict, the tasks. No account of your
search beyond "Where it happens".

## What you'll tell yourself to dodge the work

| The thought | The reality |
|---|---|
| "The cause is obvious from the code" | Then the test will go red in a minute. Write it. |
| "I'll just fix it, it's two lines" | Building is the next step's job, in a fresh session, against your plan. |
| "I'll pick the most likely behaviour" | If the request and the code don't settle it, it's a question. |
| "Done when: the bug is fixed" | Not checkable. Say what a person sees. |
| "I'll write the whole code in the plan, it's clearer" | Signatures, tests and values. The body is the builder's. |
