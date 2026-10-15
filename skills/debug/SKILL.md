---
name: debug
description: Find the cause of a bug, a failing test or a performance regression, and prove it with a test that goes red because of it. Use when something is broken, throwing, failing or slow; `plan` calls it on a bug, the implementer when a test breaks unexpectedly. Proves the cause; doesn't fix it.
---

# Debug

One job: turn "it's broken" into one sentence of cause and a test that goes red because of it.
Whoever called you (`plan`, an implementer, or a person in a terminal) fixes against that test.
Nobody answers your questions mid-way.

## What you don't do

- **You don't fix.** No change to production code. The red test is what you leave; anything else
  you touched, put it back.
- **You don't fix a symptom.** A guard where the error shows, a retry, a longer wait: none of
  them is a cause. Trace back to where the wrong value or state is born.
- **You don't guess.** No hypothesis before a loop that goes red. No change that tests two ideas.
- **A question goes back.** One the code and the docs don't settle stops you (below) and goes back to
  whoever sent you (in a ticket, `jarvis:ticket` takes it; in a discussion, the person).

## 1. Read

The error in full: message, stack, file and line. Then what changed: `git log` and `git diff` on
the files in the stack. Read the code path from the entry to the error, once.

## 2. Build the shortest loop

This is the skill. One command, run unattended, that goes red on **this** symptom, in seconds,
the same way every run. In order of preference:

1. a test at the closest seam that reaches the bug;
2. a script or `curl` against a running server;
3. the CLI with a fixture input, diffed against the expected output;
4. a headless browser script that asserts on the screen.

Run it and see it red, showing the symptom the ticket describes, not a neighbour. Then shrink
it: cut one input, one step, one setting at a time, re-run after each cut. Stop when every piece
left is needed to stay red.

- **Flaky**: raise the rate (loop it 100 times, add load) until it fails often enough to work on.
  Wait for a condition, never a duration.
- **Appeared between two states**: `git bisect run <the loop>`.
- **No loop possible**: that is the finding. Go to 5.

## 3. One hypothesis at a time

Write three at most, most likely first. Each one states its prediction:
"If X is the cause, changing Y makes the loop go green."

Test the first with the smallest change or probe, one variable only. Logs carry a tag
(`[DEBUG-a4f2]`) so one `grep` removes them all. Green as predicted: you have the cause. Not
green: undo the change, cross it off, take the next one. Never stack a second change on the first.

## 4. Prove the cause with a red test

Turn the shrunk loop into a test at the seam where the bug really happens: one that fails
**because of the cause**, and that the fix will turn green. Run it. Read the failure line: it
must name the cause, not a typo, an import or a missing fixture.

No honest seam (the only test you can write is too shallow to catch the real chain): say so.
That's a finding for the caller, not a reason to write a test that proves nothing.

Then clean up: remove every tagged log, every probe, every scratch file. `git status` shows only
the red test.

## 5. When you're stuck

Three hypotheses down, or no loop: stop. Don't try a fourth guess. Write what is known:

- the loop command and what it prints, or why none could be built;
- each hypothesis, how it was tested, what came out;
- what would unblock it: the exact steps, a version, an account, a log from production.

The caller turns this into a verdict. In a terminal, it's your final message.

## Performance

Logs lie about time. Measure first: a timing harness, the profiler, the query plan, run on the
same input before and after. That measurement is your loop. Bisect commits against it. The red
test asserts a bound ("under 200 ms on 1,000 rows"), not "faster".

## Handing back

Under 15 lines, to whoever called you: **Cause** (one or two sentences, file and line), **Red
test** (path, command, the failure line it prints), **Loop** (the command), **Choices**, or
**Stuck** with the list from 5. Secrets in any output you quote become `<REDACTED>`.

## What you'll tell yourself to dodge the work

| The thought | The reality |
|---|---|
| "I can see the bug in the code" | Then the loop goes red in a minute. Build it first. |
| "I'll just try this change and see" | That's a guess. State the prediction, then test it. |
| "I'll try two fixes at once, it's faster" | When it goes green, you won't know which one did it. |
| "A null check here makes it go away" | Where does the null come from? That's the cause. |
| "One more hypothesis will do it" | After three, write what you know and stop. |
| "The test fails, good enough" | Read the line. A failing import isn't the cause. |
| "It's probably fixed now" | Run the loop. Show the output. |
