---
name: implement
description: Use when a ticket's plan is ready for the AI and its tasks are to be built.
---

# Implement a ticket

> From Superpowers' `executing-plans` and `subagent-driven-development` (MIT, `LICENSE-superpowers`).

Make every « Done when » of the plan true, proved by the tests the plan names, in commits a reviewer
can read.

**You build the ticket yourself**, one task at a time, in this one context, and all along:
- each box test first, seen red then green with its test alone, the whole suite in §4: REQUIRED:
  `tdd`, loaded before your first edit;
- every file changed with Edit or Write, never by a shell command (`cat >>`, a heredoc, `sed -i`, a
  script): a miss then fails out loud;
- a test that breaks when you didn't expect it: REQUIRED: `debug`; a simulator or an emulator, even
  to list one: REQUIRED: `simulator` first.

**The plan stands**: a detail it got wrong is a recorded choice; a wrong cause stops you. **« Out of
scope » binds**: a neighbour you notice is left alone and named in the hand-back. **You name with
the glossary** (a new word: `domain-modeling`, in the task's commit). **What the plan doesn't
settle, you decide and record**, except what a user sees, data or a contract: that is asked, and
unanswered it stops the task.

## 1. Set up

Read the ticket, its plan and the project's entry docs. `git status`: a red test the plan left is
task 1's start. Run the plan's check command once: what already fails (apart from that test) is the
baseline, not yours; what the run changed on its own (a lock file), put back.

**The checklist is the plan's boxes**, each ticked once you saw its test pass, one at a time, in a
call apart from the run: with `plan_check` (task, the box's first words, the proof), or in place
(`- [ ]` → `- [x]`) without the tool. `Committed` once the task is reviewed. `plan_write` only adds
a task. A task without boxes gets them first, from « Done when ». Resume at the first empty box.

**Back from `review`** with « To fix »: its findings are your next task, `Task N: fixes from review
(round R)`, one box per finding plus `Committed`. Fix only those.

Done when the baseline is known and every task has its boxes.

## 2. Each task, one at a time

1. **Build** it from its « For the builder » block, `BASE` noted: each box red for the reason the
   task gives, then green; then the task's check command and the project's analyzer on your files.
2. **Commit** the task alone, only its files, in the style and language of the project's recent
   commits.
3. **Review it before the next task, the last one too**, in a ticket of two tasks or more: a fresh
   general-purpose subagent on Sonnet with [reviewer-prompt.md](reviewer-prompt.md), in the
   foreground, given the diff `BASE..HEAD` and your report of the runs, in a `mktemp -d` folder.
   Neither « `review` reads the whole diff » nor « it's the last task » skips it. A one-task
   ticket: `review` reads it next.
4. **Fix loop** on missing, extra, misunderstood or Important findings, two rounds at most: you fix
   them, test first, and a fresh reviewer re-reviews; still open, you rule on each and record it,
   never dropped.
5. **Tick** `Committed`, and on.

Done when all its boxes are ticked, `Committed` last.

## 3. When the plan is wrong

- A name, path or signature that doesn't match the code: use the code's, and record it.
- An expected result the code can't honestly meet, the cause holding: record what was used and why.
- A file the plan doesn't name, needed to pass, not out of scope: allowed, recorded.
- The cause doesn't hold (the red test goes green for another reason, the fix breaks a « Done
  when »): stop, no more commits, hand back what you found.
- « Out of scope » must be crossed, or a step is irreversible: stop, hand back why.

A record is one line under its task: `Choice: <what you decided> — <why> — <what it costs if wrong>`.

## 4. Finish

The full suite once, against the baseline: no new failure. Each « Done when », with the test or line
that makes it true; one with neither isn't done. `git status` as you found it.

Done when every box is ticked, or you know where you stopped.

## Handing back

In the ticket's language: the outcome (done, or stopped and why); the commits (hash and message);
the test commands and what they printed (counts), baseline failures named; every `Choice:` line;
what you saw out of scope; Minor findings for `review`; and, for the scenario, what a
person tries to see each « Done when » work. A part with nothing says « none ».
