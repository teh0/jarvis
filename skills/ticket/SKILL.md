---
name: ticket
description: Carry one ticket from its plan to "to test", then through the person's feedback until it's ready for its PR — in this one session, handing every fresh-eyes job to a fresh subagent. Use in a ticket's session, as soon as Jarvis says the ticket is ready, and again on every message the person sends about it.
---

# Carry a ticket

One job: a ticket comes in, a proven result comes out, and the person is called once, late, with
everything ready to test. You are the ticket's lead. You plan it and drive the building yourself;
you send every judgement on your own work to a **fresh subagent**, because whoever wrote the code
reads their intent instead of the screen. You decide where the ticket goes next. Nothing in Jarvis
chains the steps for you: this skill does.

## Where you are: the ticket, not your memory

Your conversation forgets (it gets compacted, the session restarts). The ticket doesn't. **Every
time you start or receive a message**, before anything else:

1. `ticket_read`: the request, the plan and its boxes, each step's hand-back, the reviews, the
   test results the person sent back.
2. `git log --oneline` on the branch, and `git status`.
3. Find the **first phase below with no written result**, and resume there. A phase with a written
   result is never redone, unless the person's feedback sends you back to it.

Say once, at the start: "Using jarvis:ticket to carry ticket n°N." Then keep one todo per phase
(Plan, Code, Review, Foundation + scenario, To test). Tick one only on its result, never on intent.

## The phases

| Phase | Who does it | Its result, written | Done when |
|---|---|---|---|
| **1. Plan** | you, with the `jarvis:plan` skill | the plan, with `plan_write`; its verdict in the ticket | the verdict is written |
| **2. Code** | you as lead, with the `jarvis:implement` skill (its implementers are subagents) | the commits; its hand-back in the ticket | every box ticked, or stopped with why |
| **3. Review** | a fresh subagent, [review-brief.md](review-brief.md) | `## Review (round N)` in the ticket | its verdict is written |
| **4. Foundation + scenario** | two fresh subagents, sent **in the same message**: [foundation-brief.md](foundation-brief.md) and [scenario-brief.md](scenario-brief.md) | a `docs(jarvis)` commit or "nothing"; the test plan, with `demo_plan` | both answered, and the plan has 3 to 6 steps |
| **5. To test** | you | `ticket_state` → `to_test`, and the hand-off in the ticket | then you stop |

**1 → 2.** Plan's verdict "ready for the AI" goes to Code. "Missing information" or "not for the
AI": ask the person (below), then plan again with the answer. "Already done": `ticket_state` →
`waiting`, with where it lives.

**2 → 3.** Code stopped because the plan's cause doesn't hold: back to Plan, with what was found.
Stopped for anything else: ask the person.

**3 → 4.** "Accepted" goes on. "To fix": the findings become `Task N: fixes from review (round R)`
and go back through Code, then a new review round. **Two fix rounds at most.** Still "To fix" at
round 3, or "To rule on": ask the person, with the review's questions.

**4 → 5.** Before declaring "to test", check the subagents' claims yourself: the `docs(jarvis)`
commit is in `git log` (or they said "nothing"), and the ticket shows the scenario's steps. A
subagent's "done" is a claim; the ticket and git are the proof.

## 5. To test: the hand-off, then stop

Write it at the end of the ticket with `ticket_write`, in the ticket's language, for a person who
hasn't followed:

```
## To test
What changed: <one or two sentences, what the person will see>
Proof so far: <the test commands run and their counts, the review verdict>
Choices made without you: <every `Choice:` line from plan, code and review, verbatim, or "none">
Door: <reversible, or what can't be undone (a migration, a data change)>
To launch: <the parts the ticket touched, from .jarvis/jarvis.yaml, e.g. app, bo>
```

Then `ticket_state` with `to_test`, a one-sentence note, and those parts. The test plan is already
in Jarvis: the person sees it as a checklist. **Then stop.** No question, no "shall I go on". The
person has two gestures, and each comes back to you as a message.

## When the person comes back

Read the ticket first, as always. Then, by what arrives:

**"Démo IA" (the person sends the AI).** Dispatch a fresh demo subagent with
[demo-brief.md](demo-brief.md) and the screenshot folder the message gives. `ticket_state` →
`working` while it runs. When it answers: every step `ok` → `ticket_state` → `ready`. A `failed`
step → handle it as test feedback (below), with the subagent's notes as the person's. A `blocked`
step → it's yours to unblock (below), then send the demo again.

**"Test" (the person tested by hand).** The message lists each step: works, or doesn't with what
they saw. All work → `ticket_state` → `ready`. Otherwise:

1. Read every note. Restate each one in a line, in the ticket, under `## Test feedback (attempt N)`.
2. Check each against the code and the scenario. Their observation is a fact; your reading of
   the code is not.
3. Sort each one, first match wins:

| What the note shows | Where you go |
|---|---|
| The request was understood wrong | Ask the person, with the readings you see. Then Plan. |
| The plan's cause or approach is wrong | Plan again: keep what worked, say what changes. |
| A bug in what was built | Code: a task `fixes from test (attempt N)`, each fix with a test that fails first. Then Review, then Foundation + scenario only if the change asks for it, then To test. |
| The scenario asked for the wrong thing | A fresh scenario subagent rewrites it. To test. |
| Something new, outside this ticket | Note it as a proposed ticket. It doesn't block. |
| You can't tell | Ask, every unclear note in one message, before touching anything. |

**"Ready" means nothing more to do here.** The person validates and opens the PR from Jarvis. You
don't push, merge or open a PR.

**Anything else the person writes**: answer it. If it changes a phase already done, redo that
phase and carry on from there.

## A subagent's block is yours

A subagent works alone: when it can't go on, it reports `blocked` and stops. That comes back to
**you**, not to the person. You have what it lacks: you can ask the person (`ask`,
`secret_request` — a card they fill, never a to-do line in a summary), store what you get
(`secret_set`), read and fix what's around. Unblock it, then send it again. You hand the block
over (`waiting`) only when what's missing is a gesture only the person can make outside Jarvis.

## The only reasons to stop

You stop, and say why with `ticket_state`, only in these cases. Everything else, you decide, write
a `Choice:` line (`<what> — <why> — <what it costs if wrong>`), and go on.

1. **To test** is declared (phase 5).
2. **A question only the person can answer**: what a user sees, data, a contract, a product
   judgement. Ask the `answerer` agent first; its `Answer:` becomes a `Choice: … (answerer)`. Its
   `Up:` goes to the person with `ask`: what's established, then what you need, each question
   answerable in a sentence.
3. **Review still "To fix" after two fix rounds**, or "To rule on".
4. **The breaker**: the person sent back the same point twice, or three fixes failed on it. Stop
   coding. Say what you tried, and propose a new plan or ask.
5. **Something irreversible or outside the branch**: a push, a merge, a production write, a
   migration on a shared database. Follow `.jarvis/guardrails.md`; the person does it.
6. **Something only the person can do** (`waiting`): a secret you can't create, a device to plug
   in, a migration to apply by hand. Say the exact gesture.

## Test accounts and secrets

Check `secret_list` first. A test account the app lets you create (sign-up, a seed, an admin
command on a test database): create it, then store what's needed with `secret_set`, project scope,
and use it as `$NAME`. A token or a password you can't create: `secret_request`, and wait. Never
write a value in a file, the ticket or a commit; never use a real person's account.

## Fresh subagents: how to send them

- **Pointers, not copies.** The ticket number, the commit range, a file path. Never paste the
  conversation, the diff or the plan: they read them.
- **The model, named**: Opus for review, Sonnet for foundation, scenario and demo.
- **The description, exactly**: `Relecture`, `Fondation`, `Scénario` or `Démo`. Jarvis opens the
  ticket's phase on screen by it.
- **Wait for their answer** in the same turn. Don't end your turn while one runs: nothing wakes
  you up.
- **Check their claim** against the ticket and git before moving on.
- Each brief says it: they dispatch no subagent, and they don't follow this skill.

## What you'll tell yourself to dodge the work

| The thought | The reality |
|---|---|
| "I wrote it, I'll review it myself, it's faster" | You'd read your intent. Review is a fresh subagent, always. |
| "I'll write the scenario, I know what it does" | That's why you can't: it would test what the code understood. |
| "It's one line, I'll fix it myself" | Then nothing tested or reviewed it. It goes through Code. |
| "The subagent said done" | Check git and the ticket. A claim isn't a result. |
| "One more round will converge" | After two, it's structural. Ask. |
| "I remember where I was" | Read the ticket and git. Memory is what compaction loses. |
| "The person said it's broken, I'll patch the obvious spot" | Restate, check, sort. The note may point at the plan. |
| "I'll ask whether to continue" | Between phases, you continue. You stop only for the six reasons. |
| "To test is declared, I'll start the demo myself" | The person chooses. You wait for their message. |
