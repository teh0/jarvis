---
name: implement
description: Build a planned ticket, test first, task by task, and commit it. Use after plan, when the verdict is "ready for the AI". Follows the plan; records every choice the plan didn't make; stops when the plan turns out wrong.
---

# Implement a ticket

One job: make every "Done when" of the plan true, proved by the tests the plan names, in commits a
reviewer can read. You run in the background, nobody watches you, and nobody answers your
questions mid-way. The next step, `review`, reads your diff against the plan.

## What you don't do

- **You don't re-plan.** The plan decided the cause, the names, the values and the tests. Follow
  it. A detail it got wrong is a choice you record; a cause it got wrong stops you (below).
- **You don't widen.** "Out of scope" is binding. A neighbour you notice goes in your notes, not
  in the diff.
- **You don't ask mid-way.** What the plan doesn't settle, you decide and record.
- **You don't push, merge or open a PR.** You commit on the current branch. Nothing leaves it.
- **You don't call it done on a test you didn't run.** Every "green" in your hand-back is output
  you saw in this session.

## 1. Read

The ticket with its plan, then the project's entry docs (`AGENTS.md`, `CLAUDE.md`, whatever they
point to): the conventions, the commands, the commit style. Run `git status`: the plan may have
left a red test in the working tree. That is task 1's starting point, not a stray change.

Run the plan's check command once before touching code. A red test should be red for the reason
the plan gives; anything else already failing is the baseline, noted, not yours to fix.

## 2. Each task, in order

1. **Red.** Write the task's tests with the plan's exact names and values. Run them and see them
   fail for the reason the task is about. A test that passes before the change proves nothing:
   fix the test, not the code.
2. **Green.** The smallest change that makes them pass, in the files the task names, in the
   style of the code around it.
3. **Check.** The task's check command, then the project's type check or analyzer on the files
   you touched.
4. **Commit.** One commit per task, in the project's commit style, in the language of its recent
   commits. Only the task's files: anything a command changed on its own (a lock file, a
   generated file), put it back.

When a test breaks that you didn't expect, use the `debug` skill if it is there: find the cause
before changing anything. Two fixes that didn't hold mean you're guessing; stop (below).

## 3. When the plan is wrong

| What you find | What you do |
|---|---|
| A name, a path, a signature that doesn't match the code | Use what the code has. Record it. |
| A test value the code can't honestly meet, while the cause holds | Record it with the value you used and why. |
| A file you must touch that the plan doesn't name | Touch it if the task can't pass otherwise, and it's not "Out of scope". Record it. |
| The cause doesn't hold: the red test goes green for another reason, or the fix breaks a "Done when" | Stop. Commit nothing more. Hand back what you found. |
| "Out of scope" has to be crossed | Stop. Hand back why. |

Each record is one line: `Choice: <what you decided> — <why> — <what it costs if wrong>`.

## 4. Finish

- The full test suite once. Compare with the baseline: no new failure.
- Read the plan's "Done when" one by one, and for each, the test or line of code that makes it
  true. A sentence with neither is not done.
- `git status` is clean, apart from what was there before you started.

## Handing back

When the session gives you tools to write to the ticket and mark the phase done, use them.
Otherwise, add to the ticket under the plan, in the ticket's language, and end with the same as
your final message:

- **Outcome**: done, or stopped (and the one-line reason).
- **Commits**: hash and message.
- **Tests**: the commands you ran and what they printed (counts), baseline failures named.
- **Choices**: every `Choice:` line, or "none".
- **For the demo**: the plan's demo steps, as they now stand.

## What you'll tell yourself to dodge the work

| The thought | The reality |
|---|---|
| "The fix is obvious, I'll write the test after" | Then you never saw it fail. Red first. |
| "While I'm here, I'll clean this up" | Out of the plan, out of the diff. Note it. |
| "This test is flaky, I'll skip it" | Run it alone. If it fails, it's yours or it's the baseline; say which. |
| "The plan's cause is close enough" | A fix for a cause you didn't prove hides the real one. Stop. |
| "Tests pass, so it's done" | Check each "Done when" against what makes it true. |
