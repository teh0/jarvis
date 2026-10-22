---
name: implement
description: Use when a ticket's plan is ready for the AI and its tasks are to be built.
---

# Implement a ticket

> The lead and fresh implementers come from Superpowers' `subagent-driven-development` (MIT,
> `LICENSE-superpowers`).

Make every « Done when » of the plan true, proved by the tests the plan names, in commits a reviewer
can read.

You are the **lead**: each task goes to a fresh implementer subagent; you keep the checklist and
rule on what comes up. You don't write the code, not even a one-line fix: yours would skip the red test and the review.

**The plan stands**: a detail it got wrong is a recorded choice; a wrong cause stops you. **« Out of
scope » binds**: a neighbour you notice is left alone and named in the hand-back. **You name with
the glossary** (a new word: `domain-modeling`, in the task's commit). **What the plan doesn't
settle, you decide and record**, except what a user sees, data or a contract: that is asked, and
unanswered it stops the task.

## 1. Set up

Read the ticket, its plan and the project's entry docs. `git status`: a red test the plan left is
task 1's start. Run the plan's check command once: what already fails (apart from that test) is the
baseline, not yours; what the run changed on its own (a lock file), put back.

**The checklist is the plan's boxes**, each ticked once its test passed and someone saw it: with
`plan_check` (task, the box's first words, the proof), or in place (`- [ ]` → `- [x]`) without the
tool. The implementer ticks its behaviours; you tick `Committed` once the task is reviewed.
`plan_write` only adds a task. A task without boxes gets them first, from « Done when ». Resume at
the first empty box.

Read the tasks against each other: a name one produces and another consumes, a file two touch. A
mismatch is a ruling now, carried into both dispatches.

**Back from `review`** with « To fix »: its findings are your next task, `Task N: fixes from review
(round R)`, one box per finding plus `Committed`. Fix only those.

Done when the baseline is known and every task has its boxes.

## 2. Each task, one at a time

1. **Dispatch** a fresh implementer with [implementer-prompt.md](implementer-prompt.md), as the
   `builder` agent (missing: a general-purpose subagent on Sonnet). Note `BASE`. Pointers, not
   copies: the ticket, the task number, your rulings for it, the report path.
2. **Its status.** `DONE`: on. `DONE_WITH_CONCERNS`: settle a doubt on correctness or scope first.
   `BLOCKED` / `NEEDS_CONTEXT`: give what's missing or rule, then dispatch again — never unchanged.
3. **Review**, from two tasks up: the diff `BASE..HEAD` to a file, a fresh general-purpose
   subagent on Sonnet with [reviewer-prompt.md](reviewer-prompt.md). One task: `review` reads it
   next.
4. **Fix loop** on missing, extra, misunderstood or Important findings, two rounds at most: the
   findings word for word to the same implementer, then to a fresh one; still open, you rule on
   each and record it. A finding you think wrong is ruled on only then, never dropped. Minor findings go to `review` in your hand-back.
5. **Tick** `Committed`, and on.

Done when all its boxes are ticked, `Committed` last.

## 3. When the plan is wrong

- A name, path or signature that doesn't match the code: use the code's, and record it.
- An expected result the code can't honestly meet, the cause holding: record what was used and why.
- A file the plan doesn't name, needed to pass, not out of scope: allowed, recorded.
- The cause doesn't hold (the red test goes green for another reason, the fix breaks a « Done
  when »): stop, no more commits, hand back what you found.
- « Out of scope » must be crossed, or a step is irreversible: stop, hand back why.

A record is one `Choice:` line under its task.

## 4. Finish

The full suite once, against the baseline: no new failure. Each « Done when », with the test or line
that makes it true; one with neither isn't done. `git status` as you found it.

Done when every box is ticked, or you know where you stopped.

## Handing back

In the ticket's language: the outcome (done, or stopped and why); the commits (hash and message);
the test commands and what they printed (counts), baseline failures named; every `Choice:` line;
what you saw out of scope; Minor findings for `review`; and, for the scenario, what a
person tries to see each « Done when » work. A part with nothing says « none ».

**Without a subagent tool**, do each task yourself through the same steps and say so; `review` is
then the fresh eyes.

