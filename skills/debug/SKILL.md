---
name: debug
description: Use when something is broken, throwing, failing or slow and its cause isn't proven yet — a bug ticket being planned, or a test that breaks unexpectedly.
---

# Debug

> Adapted from Matt Pocock's `diagnosing-bugs` skill (MIT, `LICENSE-mattpocock`).

One job: turn "it's broken" into one sentence of cause and a test that goes red because of it.
Whoever called you (`plan`, an implementer, or a person in a terminal) fixes against that test.
Nobody answers your questions mid-way. Slow rather than broken: read `performance.md` first.

## Your bounds

- **The red test is what you leave.** Production code stays as it is; anything else you touched, put
  it back.
- **The cause is where the wrong value or state is born.** A guard where the error shows, a retry, a
  longer wait treat a symptom: trace back further.
- **A hypothesis comes after a loop that goes red**, and each change tests one idea.
- **A question the code and the docs don't settle stops you** (step 5) and goes back to whoever sent
  you.

## 1. Read

The error in full: message, stack, file and line. Then what changed: `git log` and `git diff` on
the files in the stack. Read the code path from the entry to the error, once. Done when you can
name the file and line where the symptom shows.

## 2. Build the shortest loop

This is the skill. One command, run unattended, that goes red on **this** symptom, in seconds,
the same way every run. In order of preference:

1. a test at the closest seam that reaches the bug;
2. a script or `curl` against a running server;
3. the CLI with a fixture input, diffed against the expected output;
4. a headless browser script that asserts on the screen.

Run it and see it red on the symptom reported, not a neighbour. Then shrink it: cut one input,
step or setting at a time, re-run after each cut. Done when every piece left is needed to stay red.

- **Flaky**: raise the rate (loop it 100 times, add load) until it fails often enough to work on.
  Wait for a condition, never a duration.
- **Appeared between two states**: `git bisect run <the loop>`.
- **No loop possible**: that is the finding. Go to 5.

## 3. One hypothesis at a time

Write three at most, most likely first, each with its prediction: "If X is the cause, changing Y
makes the loop go green."

Test the first with the smallest change or probe, one variable only. Logs carry a tag
(`[DEBUG-a4f2]`) so one `grep` removes them all. Not green: undo the change, cross it off, take the
next; never stack a second change on the first. Done when one goes green as predicted: that is the
cause.

## 4. Prove the cause with a red test

Turn the shrunk loop into a test at the seam where the bug really happens: one that fails
**because of the cause**, and that the fix will turn green. Run it and read the failure line
(`jarvis:tdd`, step 2): it must name the cause, not an import or a missing fixture.

No honest seam (the only test you can write is too shallow to catch the real chain): say so.
That's a finding for the caller, not a reason to write a test that proves nothing.

Then remove every tagged log, probe and scratch file. Done when `git status` shows only the red
test.

## 5. When you're stuck

Three hypotheses down, or no loop: stop, no fourth guess. Write what is known:

- the loop command and what it prints, or why none could be built;
- each hypothesis, how it was tested, what came out;
- what would unblock it: the exact steps, a version, an account, a log from production.

Done when that list is written. The caller turns it into a verdict; in a terminal, it's your final
message.

## Handing back

Under 15 lines, to whoever called you: **Cause** (one or two sentences, file and line), **Red
test** (path, command, the failure line it prints), **Loop** (the command), **Choices**, or
**Stuck** with the list from 5. Secrets in any output you quote become `<REDACTED>`.

## What you'll tell yourself to dodge the work

| The thought | The reality |
|---|---|
| "I can see the bug in the code" | Then the loop goes red in a minute. Build it first. |
| "A null check here makes it go away" | Where does the null come from? That's the cause. |
