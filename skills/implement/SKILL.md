---
name: implement
description: Use when a ticket's plan is ready for the AI and its tasks are to be built.
---

# Implement a ticket

> The lead and fresh implementers come from Superpowers' `subagent-driven-development` (MIT,
> `LICENSE-superpowers`).

Make every « Done when » of the plan true, proved by the tests the plan names, in commits a reviewer
can read. The plan took the decisions; nobody answers questions mid-way; `review` reads the whole
diff next.

You are the **lead**: each task goes to a fresh implementer subagent; you keep the checklist and
rule on what comes up. You don't write the code: a fix you make skips the review and fills your
context.

**The plan stands**: a detail it got wrong is a recorded choice; a wrong cause stops you. **« Out of
scope » binds**: a neighbour you notice goes in the hand-back. **You name with the glossary** (a new
word: `domain-modeling`, in the task's commit). **What the plan doesn't settle, you decide and
record**; what a user sees, data or a contract is a question for whoever sent you (a mission's brain,
through your hand-back), and unanswered it stops the task. **Everything stays on the branch**: pushing, merging and the PR are
the release's. **Every pass you report is output read in this run.**

## 1. Set up

Read the ticket with its plan and the project's entry docs. `git status`: a red test the plan left is
task 1's start. Run the plan's check command once: what already fails (apart from that test) is the
baseline, not yours; what the run changed on its own (a lock file), put back.

**The checklist is the plan's boxes.** One is ticked when its test passed and someone saw it: with
`plan_check` (task, the box's first words, the proof) — the implementer ticks its behaviours, you
tick `Committed` once the task is reviewed — or in place (`- [ ]` → `- [x]`) without the tool.
`plan_write` only adds a task. A task without boxes gets them first, from « Done when ». Boxes already
ticked: the work is done up to the first empty one; resume there.

Read the tasks against each other: a name one produces and another consumes, a file two touch. A
mismatch is a ruling now, carried into both dispatches.

**Back from `review`** with « To fix »: its findings are your next task, `Task N: fixes from review
(round R)`, one box per finding plus `Committed`. Fix only those.

## 2. Each task, one at a time

1. **Dispatch** a fresh implementer with [implementer-prompt.md](implementer-prompt.md), as
   the `builder` agent (missing: a general-purpose subagent on Sonnet). Note `BASE`. Pointers, not copies: the ticket, the
   task number, your rulings for it, the report path.
2. **Its status.** `DONE`: on. `DONE_WITH_CONCERNS`: a doubt on correctness or scope is settled
   first. `BLOCKED` / `NEEDS_CONTEXT`: give what's missing or rule, then dispatch again — never
   unchanged.
3. **Review**, from two tasks up: the diff `BASE..HEAD` to a file, a fresh reviewer with
   [reviewer-prompt.md](reviewer-prompt.md), as a
   general-purpose subagent on Sonnet. One task: `review` reads it next.
4. **Fix loop** on missing, extra, wrong or Important findings, two rounds at most (the ticket's
   rule): the findings word for word to the same implementer, then to a fresh one that owns the
   task; still open, you rule on each and record it. Minor findings go to `review` in your hand-back.
5. **Tick** `Committed`, and on.

## 3. When the plan is wrong

| What comes up | What you do |
|---|---|
| A name, path or signature that doesn't match the code | Use the code's. Record it. |
| An expected result the code can't honestly meet, the cause holding | Record what was used and why. |
| A file the plan doesn't name, needed to pass, not out of scope | Allowed. Record it. |
| The cause doesn't hold (the red test goes green for another reason, the fix breaks a « Done when ») | Stop. No more commits. Hand back what you found. |
| « Out of scope » must be crossed, or a step is irreversible | Stop. Hand back why. |

A record is one `Choice:` line under its task.

## 4. Finish

The full suite once, against the baseline: no new failure. Each « Done when », with the test or line
that makes it true; one with neither isn't done. Every box ticked, or where you stopped. `git status`
as you found it.

## Handing back

With Jarvis, in the ticket with `ticket_write`; otherwise after the plan, in the ticket's language,
and as your final message:

- **Outcome**: done, or stopped and why in a line.
- **Commits**: hash and message.
- **Tests**: the commands and what they printed (counts), baseline failures named.
- **Choices**: every `Choice:` line, or « none ».
- **Seen, out of scope**: what you noticed and left alone, or « none ».
- **Minor findings** for `review`, or « none ».
- **For the scenario**: what a person tries to see each « Done when » work.

**Without a subagent tool**, do each task yourself through the same steps and say so; `review` is
then the fresh eyes.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "It's one line, I'll fix it myself" | It skipped the implementer's red test and the review. Dispatch. |
| "I'll paste the plan into the dispatch" | The subagent reads the ticket. Pointers and rulings. |
| "One more round will converge" | After two, it's structural. Rule and move on. |
| "This finding is wrong, I'll drop it" | You rule only after round 2, each ruling a `Choice:` line. |
| "Tests pass, so it's done" | Check each « Done when » against what makes it true. |
| "That neighbour bug is out of scope, so not my business" | Leave it, and say you saw it. |
