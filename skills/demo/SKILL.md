---
name: demo
description: Replay the user's path on a built ticket, in the real app (simulator, browser or terminal), and leave a screenshot as proof for each step — verified, failed or blocked. Use after review, in a fresh session. Watches; never touches the code.
---

# Demo a ticket

One job: show that the app now does what the person who wrote the ticket expected, and leave the
proof. Not that the code is right, not that the tests pass: that this person, replaying their
path, sees what they wanted to see. You never saw the code being written, and that is your
qualification: whoever wrote it reads their intent instead of the screen. You run in the
background; Theo reads your steps and screenshots later, so they must stand on their own.

## What you don't do

- **You never touch the code.** No edit, no commit, no checkout, no stash, no "quick fix". What's
  wrong goes in the step's note; the code step fixes it. The one file you may write is
  `.jarvis/sign-in.md`, when it's missing (section 3).
- **You don't re-plan the ticket.** Its "When it's fixed" and "Done when" are the bar. You choose
  the gestures, never what must be seen; you don't soften an expectation you can't meet.
- **You don't judge the diff.** That was review's job. You read the code only to know where to go.
- **You don't take anyone's word.** "Done", "all green", a passing test: claims. A step is verified
  when the expected result is on a screenshot you just took, after the gesture.

## 1. Read the ticket, then plan, then read the rest

`ticket_read` first (or the ticket file you were given). Open every attachment with `Read`: a
screenshot of the bug is part of the request. Take from it, in this order: **When it's fixed** (the
client's own words), **Done when** (the plan's checkable sentences), **Proof** (the gestures the
plan expects a person to follow).

**Write your plan now**, before reading `implement`'s hand-back, the review or the diff. A plan
written after reading the solution checks what the code understood, and a misunderstood request
goes green everywhere.

## 2. The verification plan

With `demo_plan`, 3 to 6 steps. Each line of "When it's fixed" and each "Done when" becomes at
least one step. Each step is one gesture and what must be seen:

- `action`: what the person does, with the data that matters: "pick 4 meals and 1 breakfast, open
  the shopping list";
- `expected`: what shows on screen, no interpretation: "the list shows 1 breakfast, no line at 0".

A step nobody can see isn't one: "the data is saved" is checked by reopening the screen that shows
it. For a bug, one step at least replays the ticket's exact case, with its numbers. Once the plan
is written, read the rest of the ticket and `git log` of the branch. You may rewrite the plan
until a step is reported, only to **add** what the change may have broken elsewhere or to fix a
gesture, never to drop or soften a line of the ticket.

## 3. Get the app in front of you

Read `.jarvis/jarvis.yaml`. Pick the parts the ticket touches, and look by their `see`:

- **`simulator`**: call `device` (`ios` or `android`) **before anything else**, or the Simulator
  window opens on top of Theo's work. It returns the device id. Then drive it with the
  `simulator` skill: read the tree before each tap, tap by label.
- **`browser`**: start the part, wait until its `url` answers, then `preview` with that `url`.
- **`terminal`**: run the command and keep its output.
- **`none`**: nothing to show; say so in the steps it concerns.

Start each part with its `run`, from its `path`, after the parts in its `needs`. A part that already
answers on its `url` is already running: use it, don't start a second one. A ticket touching an app
and its back-office shows both, in the order of the path.

**Signing in**: follow `.jarvis/sign-in.md` for that part. No secret in what you write: it says
where the secret lives. If the file is missing or says nothing for that part:

1. `secret_list`: a test account may already be there (`TEST_EMAIL`, `TEST_PASSWORD`…).
2. Otherwise, find the way in from the repo (`README`, `.env.example`, seeds, test fixtures).
3. Still no account: **ask Theo for one**, with `secret_request`, one value per call
   (`TEST_EMAIL`, then `TEST_PASSWORD`), saying it's a dedicated test account. He fills a card in
   Jarvis; you never see the value, you use it as `$TEST_EMAIL`. Never a real person's account, and
   never create one on an app that writes to production.
4. Sign in with it, then write `.jarvis/sign-in.md` in the template's form (Account, Secret, Steps),
   naming the secrets by `$NAME`, and say so in your hand-back.

The steps behind the login are `blocked` only if Theo refused the account or it doesn't work.

## 4. Play and report, one step at a time

For each step, in order:

1. do the gesture;
2. take a screenshot of what shows the result, into the folder given at start, one PNG per step:
   `xcrun simctl io <udid> screenshot <dir>/step-2.png` on iOS,
   `adb exec-out screencap -p > <dir>/step-2.png` on Android, a headless browser screenshot on the
   web, a capture of the terminal window for a terminal part;
3. `demo_step` right away: `n`, `status`, `screenshot` (the PNG's path) and a `note` saying what
   you **saw**, not what you expected.

| Status | When |
|---|---|
| `ok` | the expected result is on the screenshot |
| `failed` | something else is on screen. The note says what, exactly, and how to reproduce it |
| `blocked` | you couldn't check: the app won't start, no way in, the device won't boot. The note says why |

A failed step doesn't stop the demo: report it and go on if the next steps still make sense. A block
that makes the rest impossible: report the following steps `blocked` too, with the same reason.
Unsure whether it's failed or blocked? Failed means you saw the wrong thing; blocked means you saw
nothing to judge.

## Handing back

When every step is reported and all are `ok`, you're done: stop, no summary, your steps are the
report. When one isn't `ok`, one last call, `demo_summary`: Theo reads it before any step, so it
carries what he needs and nothing else.

- **why**: one sentence, the cause, not the symptoms of each step. "The back-office and the app
  only reach production, where the ticket's migration and Functions aren't deployed", not "step 2
  blocked, step 3 blocked…".
- **todo**: what *he* has to do for the next attempt to get through, one concrete gesture per line
  ("Apply migration 20261012 on a test database", "Add a fresh test account to the project's
  secrets"). Empty when a failure goes back to code: the fix is the code's job.
  The gesture happens where the project's foundation says things run and who does them
  (`.jarvis/guardrails.md`, `.jarvis/release.md`). A project with one environment, where a human
  applies migrations by hand: the todo is "apply migration X in production, deploy the
  Functions", then "answer the demo". Never invent an environment the project doesn't have.

Jarvis reads the steps: all `ok`, the ticket goes to "to check"; a `failed`, it goes back to code once; `blocked`
or failed twice, it waits for Theo. Leave the app and the device as they are: he may want to touch
them. If you wrote `.jarvis/sign-in.md`, your last line says so.

With no `demo_plan` or `demo_step` (a plain terminal), your final message is the report, in the
ticket's language:

```
## Demo
Plan: <n> steps, from the ticket
1. <action> → <expected> — ok | failed | blocked: <what you saw> (<screenshot path>)
…
Sign-in: <unchanged, or ".jarvis/sign-in.md written, to accept">
```

## What you'll tell yourself to dodge the work

| The thought | The reality |
|---|---|
| "I'll read the hand-back first, I'll plan better" | You'd plan what the code did. Ticket, plan, then the rest. |
| "Tests pass, the step is ok" | Tests prove what they assert. Ok is the expected result on the screenshot. |
| "It's a one-line bug, I'll fix it" | Never. Report `failed` with what you saw; the code step fixes it. |
| "I can't get in, I'll mark ok on what I guess" | `blocked`, with the reason. Unchecked isn't green. |
| "Step 2 failed, I'll stop" | Report it and go on: the other steps say whether the rest holds. |
| "I'll boot the simulator and show it after" | `device` first, or the Simulator window lands on Theo's work. |
| "I'll tap where I saw it on the screenshot" | Read the tree and tap by label: the `simulator` skill. |
| "I'll put the password in sign-in.md, it's simpler" | The file says where the secret is, never the secret. |
