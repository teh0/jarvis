---
name: implement
description: Build a planned ticket, task by task, each by a fresh subagent, and commit it. Use after plan, when the verdict is "ready for the AI". You hand out the tasks, tick the plan's checklist, rule on what the plan didn't settle; you don't write the code.
---

# Implement a ticket

One job: make every "Done when" of the plan true, proved by the tests the plan names, in commits a
reviewer can read. The plan is the lead dev's notice: it took the decisions. You run in the
background, nobody watches you, and nobody answers your questions mid-way. The next step,
`review`, reads the whole diff against the plan.

You are the **lead**: you hand each task to a fresh implementer subagent, keep the checklist, and
rule on what comes up. You don't write the code yourself: a fix you make skips the review and
fills your context.

## What you don't do

- **You don't re-plan.** A detail the plan got wrong is a choice you record; a cause it got wrong
  stops you (below).
- **You don't widen.** "Out of scope" is binding. A neighbour you notice goes in your notes.
- **You name with the glossary.** A new domain word: the `domain-modeling` skill adds it to
  `.jarvis/glossary.md` in the task's commit.
- **You don't ask mid-way.** What the plan doesn't settle, you decide and record. When it's more
  than a detail of how to build (what a user sees, data, a contract), ask the `answerer` agent
  first: its `Answer:` is your `Choice: … (answerer)`; its `Up:` stops the task (verdict
  "stopped", the question in the hand-back).
- **You don't push, merge or open a PR.** Commits on the current branch. Nothing leaves it.
- **You don't call it done on a test nobody ran.** Every "green" in your hand-back is output seen
  in this run, by you or in a report you read.

## 1. Set up

Read the ticket with its plan, then the project's entry docs (`AGENTS.md`, `CLAUDE.md`, whatever
they point to). Run `git status`: the plan may have left a red test in the working tree. That is
task 1's starting point.

**The checklist is your memory.** It lives in the plan. With Jarvis's tools, a box is ticked with
`plan_check` (task, box, proof) — the implementer ticks its own as it goes, you tick `Reviewed`
and `Committed` — and the plan is rewritten with `plan_write` only to add steps or tasks, never
in the ticket. Without them, you tick in place (`- [ ]` → `- [x]`, nothing else changed). Each task in the plan has its steps as checkboxes. If a task has
none, write them under it before starting, the same for every task:

```
- [ ] Red: the task's tests fail for the reason the task gives
- [ ] Green: the smallest change, the task's tests pass
- [ ] Check: the task's check command, analyzer clean on the touched files
- [ ] Reviewed          (only when the plan has two tasks or more)
- [ ] Committed
```

A box is ticked only on output someone saw. If you start on a ticket where boxes are already
ticked, the work is done up to the first empty box: `git log` has the commits. Resume there; never
redo a ticked step.

Run the plan's check command once before any dispatch. Anything already failing, apart from the
plan's red test, is the baseline: note it, it's not yours to fix. Anything that run changed on its
own (a lock file), put it back now, or the implementer will take it for a change of its own.

Read the tasks once against each other: a name one produces that another consumes, a file two of
them touch. A mismatch is a ruling you make now, recorded, and carried into both dispatches.

**Back from `review`.** If the ticket's last review says "To fix", its numbered findings are your
next task: write it under the review as `Task N: fixes from review (round R)`, with the five boxes
and one line per finding, and dispatch it like any task. Fix only those findings.

## 2. Each task, in order, one at a time

1. **Dispatch** a fresh implementer with [implementer-prompt.md](implementer-prompt.md), on
   **Sonnet**, model named explicitly. Note the commit before it (`BASE`). Give pointers, not
   copies: the ticket path, the task number, your rulings that touch this task, and the report
   path. Never two implementers at once.
2. **Read its status.** `DONE`: go on. `DONE_WITH_CONCERNS`: read them; a doubt on correctness or
   scope is settled before review. `BLOCKED` or `NEEDS_CONTEXT`: give what's missing, or rule, and
   dispatch again; never the same dispatch unchanged.
3. **Review**, when the plan has two tasks or more: write the diff `BASE..HEAD` to a file and
   dispatch a fresh reviewer with [reviewer-prompt.md](reviewer-prompt.md), on Sonnet. With one
   task, skip it: `review` reads the same diff right after.
4. **Fix loop**, when the review finds something missing, extra, wrong, or Important. Three rounds
   at most, each one fix then one re-review of the fix only:
   - rounds 1 and 2: send the findings, word for word, back to the same implementer;
   - round 3: a fresh implementer on **Opus**, told it owns the task now and to read the report;
   - still open after round 3: rule on each finding yourself (the code stands, or the smallest
     change that unblocks the next task) and record it. Minor findings never enter the loop: list
     them in your hand-back for `review`.
5. **Tick** `Reviewed` (if any), check the box `Committed` holds a commit, and go on.

## 3. When the plan is wrong

| What comes up | What you do |
|---|---|
| A name, a path, a signature that doesn't match the code | Use what the code has. Record it. |
| An expected result the code can't honestly meet, while the cause holds | Record it with what was used and why. |
| A file the task must touch that the plan doesn't name | Allowed if the task can't pass otherwise and it's not "Out of scope". Record it. |
| The cause doesn't hold: the red test goes green for another reason, or the fix breaks a "Done when" | Stop. No more commits. Hand back what was found. |
| "Out of scope" has to be crossed, or a step is irreversible | Stop. Hand back why. |

Each record is one line under the task it concerns:
`Choice: <what was decided> — <why> — <what it costs if wrong>`. The implementer writes its own;
you write yours.

## 4. Finish

- The full test suite once. Compare with the baseline: no new failure.
- Read the plan's "Done when" one by one, and for each, the test or line of code that makes it
  true. A sentence with neither is not done.
- Every box ticked, or you stopped and say where.
- `git status` clean, apart from what was there before you started.

## Handing back

Inside a ticket session, write the result in the ticket with `ticket_write`: your account goes
in the ticket, not the plan. Otherwise, add to the ticket after the plan, in the ticket's language, and end with the same as
your final message:

- **Outcome**: done, or stopped (and the one-line reason).
- **Commits**: hash and message.
- **Tests**: the commands run and what they printed (counts), baseline failures named.
- **Choices**: every `Choice:` line, yours and the implementers', or "none".
- **Minor findings** left for `review`, or "none".
- **For the demo**: the plan's demo steps, as they now stand.

## Without a subagent tool

Do each task yourself, in this session, through the same steps and the same checklist, and say so
in the hand-back. The per-task review is then skipped: `review` is the fresh eyes.

## What you'll tell yourself to dodge the work

| The thought | The reality |
|---|---|
| "It's one line, I'll fix it myself" | Then it skipped the implementer's red test and the review. Dispatch. |
| "I'll paste the plan into the dispatch, it's faster" | The subagent reads the ticket. You give pointers and your rulings. |
| "One more round will converge" | After three, it's structural. Rule and move on. |
| "This finding is wrong, I'll drop it" | You rule only after round 3, and every ruling is a `Choice:` line. |
| "Tests pass, so it's done" | Check each "Done when" against what makes it true. |
