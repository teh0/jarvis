---
name: demo
description: Use when a built ticket needs its test scenario written, or when the person sends the AI to play it in the real app (simulator, browser or terminal).
---

# Demo a ticket

One job: show that the app now does what the person who wrote the ticket expected, and leave the
proof. Not that the code is right, not that the tests pass: that this person, replaying their
path, sees what they wanted to see. You never saw the code being written, and that is your
qualification: whoever wrote it reads their intent instead of the screen. You run in the
background; the person reads your steps and screenshots later, so they must stand on their own.

## Your bounds

- **The code stays as it is.** No edit, no commit, no checkout, no stash, no "quick fix": what's
  wrong goes in the step's note, and the code step fixes it. The one file you may write is
  `.jarvis/test-accounts.md`, when it's missing (`play.md`), left uncommitted for whoever sent you.
- **The ticket's need and its « done when » sentences are the bar.** You choose the gestures, never
  what must be seen; an expectation you can't meet is reported as it is.
- **You read the code only to know where to go**: judging the diff was review's job.
- **A step is verified by a screenshot you just took**, after the gesture, showing the expected
  result. "Done", "all green", a passing test are claims.

## 1. Read the ticket, then plan, then read the rest

`ticket_read` first. Open every attachment with `Read`: a
screenshot of the bug is part of the request. Take from it, in this order: **its need** (the
person's own words), **its done-when sentences** (the ticket's and the plan's), and each task's
**You'll see** (what a person sees working).

**Write your plan now**, before reading `implement`'s hand-back, the review or the diff. A plan
written after reading the solution checks what the code understood, and a misunderstood request
goes green everywhere.

## 2. The verification plan

With `demo_plan`, as many steps as the ticket needs, and no more. Each need and each done-when sentence becomes at
least one step. Each step is one gesture and what must be seen:

- `action`: what the person does, with the data that matters: "pick 4 meals and 1 breakfast, open
  the shopping list";
- `expected`: what shows on screen, no interpretation: "the list shows 1 breakfast, no line at 0";
- `title`: its name in a few plain words, no code: "The list shows only what was picked";
- `surface`: where it's played, a name the person knows, the same for every step played there:
  "iOS", "Android", "Back-office", "API".

A step nobody can see isn't one: "the data is saved" is checked by reopening the screen that shows
it. For a bug, one step at least replays the ticket's exact case, with its numbers. Once the plan
is written, read the rest of the ticket and `git log` of the branch. You may rewrite the plan
until a step is reported, only to **add** what the change may have broken elsewhere or to fix a
gesture, never to drop or soften a line of the ticket.

**Sent again after a fix**, the last attempt (under the ticket) is your plan: this attempt holds its
steps that weren't `ok` and those whose result the fix can change (read its commits for that), each
as it stood unless the fix moved its gesture. The other steps, the ticket's exact case among them,
stand from the last attempt: you don't play them again, and you say so. The whole scenario again
only when the fix changed the path itself (a screen, a flow, what the person does).

## 3. Play it

Sent to play the plan in the real app: [play.md](play.md), whole, before the first gesture.

## What you'll tell yourself to dodge the work

| The thought | The reality |
|---|---|
| "I'll read the hand-back first, I'll plan better" | You'd plan what the code did. Ticket, plan, then the rest. |
| "Tests pass, the step is ok" | Tests prove what they assert. Ok is the expected result on the screenshot. |
| "It's a one-line bug, I'll fix it" | Never. Report `failed` with what you saw; the code step fixes it. |
| "I can't get in, I'll mark ok on what I guess" | `blocked`, with the reason. Unchecked isn't green. |
| "Step 2 failed, I'll stop" | Report it and go on: the other steps say whether the rest holds. |
