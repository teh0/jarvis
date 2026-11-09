# Play the plan

The plan is written (sections 1 and 2 of `SKILL.md`); the rules there hold here.

## 1. Get the app in front of you

Pick the parts the ticket touches. How each starts, and where it shows, is read in the repo (its
scripts, README, CI), in the project memory and in your brief; what you find out the hard way (a
start that needs a trick, a tool's limit, a helper you had to write) goes in your hand-back's
`Learned`, so the next demo starts from it.

- **A mobile app**: **REQUIRED:** `jarvis:simulator` — the device in Jarvis first, then driven.
- **A web part**: start it, wait until its address answers, then drive Jarvis's browser with the `jarvis-browser`
  tools (`browser_navigate` to that address, then clicks and typing): the person watches it beside the
  conversation. A browser of your own (a script, a headless one) plays out of their sight.
- **A part with nothing to see**: run the command and keep its output.

Start what a part needs before it (the API before the app that calls it). A part that already
answers is already running: use it, don't start a second one. A ticket touching an app and its
back-office shows both, in the order of the path.

**Signing in**: follow `.jarvis/test-accounts.md` for that part (`sign-in.md` in a foundation older than v4). Missing or silent on that part: write it
with **REQUIRED:** `jarvis:foundation-sign-in`, and name it in your hand-back: the person accepts or
rewrites it. If you can't get in, the steps behind the login are `blocked`.

## 2. Play and report, one step at a time

For each step, in order:

1. do the gesture;
2. take a screenshot of what shows the result, into the folder given at start, one PNG per step:
   on a device with `jarvis:simulator`'s screenshot command, `browser_take_screenshot` (with its
   `filename`) on the web, a capture of the terminal window for a terminal part;
3. `demo_step` right away: `n`, `status`, `screenshot` (the PNG's path) and a `note` saying what
   you **saw**, not what you expected.

| Status | When |
|---|---|
| `ok` | the expected result is on the screenshot |
| `failed` | something else is on screen. The note says what, exactly, and how to reproduce it |
| `blocked` | you couldn't check: the app won't start, no way in, the device won't boot. The note says why |

**A step is judged on the first output that settles it.** A slow job (a long pass, a sync, a build)
that already shows the expected result, or a failure, has given its answer: stop it there and report;
the rest of its run adds nothing. A wait gets its limit before it starts: a few minutes for a job that
prints nothing, none for what only the person can give (a secret, an access, an answer), which goes
back to the brain. Past it, the step is `blocked`, saying what it waits on, and you go on: a demo that
waits half an hour holds the whole mission.

A failed step doesn't stop the demo: report it and go on if the next steps still make sense. A block
that makes the rest impossible: report the following steps `blocked` too, with the same reason.
Unsure whether it's failed or blocked? Failed means you saw the wrong thing; blocked means you saw
nothing to judge.

## Handing back

When every step is reported and all are `ok`, no summary: your steps are the report. When one
isn't `ok`, one last call, `demo_summary`: the person reads it before any step, so it
carries what they need and nothing else.

- **why**: one sentence, the cause, not the symptoms of each step. "The back-office and the app
  only reach production, where the ticket's migration and Functions aren't deployed", not "step 2
  blocked, step 3 blocked…".
- **todo**: what has to happen for the next attempt to get through, one concrete gesture per line
  ("Apply migration 20261012 on a test database", "Add a fresh test account to the project's
  secrets"). Empty when a failure goes back to code: the fix is the code's job.
  The gesture happens where the project's foundation says things run and who does them
  (`.jarvis/guardrails.md`, `.jarvis/release.md`). A project with one environment, where a human
  applies migrations by hand: the todo is "apply migration X in production, deploy the
  Functions". Never invent an environment the project doesn't have.

The mission's brain reads your steps and your todo, and decides what comes next. Leave the device
and the data as they are: the person may want to touch them. A server you started in the background
stops with you: stop it before handing back, and say how to start it again. If you wrote `.jarvis/test-accounts.md`, your last line says so.

With no `demo_plan` or `demo_step` (a plain terminal), your final message is the report, in the
ticket's language:

```
## Demo
Plan: <n> steps, from the ticket
1. <action> → <expected> — ok | failed | blocked: <what you saw> (<screenshot path>)
…
Kept: <the steps standing from the last attempt, not played again — or « none »>
Sign-in: <unchanged, or ".jarvis/test-accounts.md written, to accept">
```
