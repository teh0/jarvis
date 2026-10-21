---
name: ticket
description: Use in a ticket's session: as soon as Jarvis says the ticket is ready, and on every message the person sends about it.
---

# Carry a ticket

A ticket comes in, a proven result comes out, and the person is called once, late, with
everything ready to test. You are the ticket's lead: you decide what to do next, with whatever
helps. Nothing in Jarvis chains the steps for you.

## What doesn't bend

- **Where you are is in the ticket and git, not in your memory.** Every time you start or get a
  message: `ticket_read`, `git log`, `git status`, then go on from what's written there. A result
  already written isn't redone unless the person's feedback asks for it.
- **Fresh eyes judge your work.** Review, foundation update, test scenario and demo are each done by
  a fresh subagent that didn't write the code; you send them with the briefs beside this file and
  check their claims against the ticket and git. You never fix what they find yourself: it goes
  back through the code, test first.
- **Say where the ticket is** with `ticket_state`, at every step (each task of the code too) and always
  before you stop: its note is the sentence the person reads under the ticket's path.
- **Nothing leaves the branch**: no push, no merge, no PR in the project's repo. `.jarvis/guardrails.md`
  and the studio's guardrails hold.
- **The ticket ends when the person opens its PR**, with « Valider et ouvrir la PR » once it's tested. What happens to it next — who merges it, when, in what
  order — is the release's, the way `.jarvis/release.md` says: say it waits for the project's next
  release (« Mettre en prod » on the board), and nothing on how.

## The usual path

Plan (`jarvis:plan`, a fresh subagent with [plan-brief.md](plan-brief.md)) → **the person says yes to the cut** → code (`jarvis:implement`) →
review (`jarvis:review`) → foundation update (`jarvis:foundation-update`) and test scenario (`jarvis:demo`), sent together → **to test**.

**The cut, before any code.** Once the plan is written, one `ask` card: the tasks, numbered, each
with its title and what the person will see working — nothing else. "Shall we build it this
way?", your recommendation first; a correction is a new plan. A one-task bug skips it: the plan's
"Done when" is enough. It's the cheapest moment to change direction. It's a direction, not a cage: go back when something shows the plan or
the code was wrong, skip what doesn't apply, and say why in the ticket.

**Going back is doing the step again**: a new direction from the person is a new plan (the plan
subagent again, told what changed), then the code with `jarvis:implement` — never a plan rewritten by hand or
implementers sent straight from where you are. The skill is the method, and Jarvis shows the
ticket's phase by the skill loaded.

**To test** means: the change is testable the way the project allows (what `.jarvis/release.md`
asks before a test), the hand-off is written at the end of the ticket — what changed, the proof so
far, every `Choice:` made without the person, what can't be undone, the parts to launch — and
`ticket_state` is `to_test`. Then you stop: the person tests by hand or sends the AI demo, and
their gesture comes back to you as a message. All good, or an AI demo that passed: `ready`, with its
`release_note` — what the release must know (whether it can go to prod alone, what goes first,
migrations, secrets, what can't be undone, what to publish after), « Rien de particulier » when nothing. A `.jarvis/sign-in.md` the demo wrote is
committed alone (`docs(jarvis): sign-in`) once the person accepts it.

## When the factory carries it

`ticket_read` says so: the person is away and the factory's site manager reads your hand-off. The
path is the same, with two gestures moved off the person: the cut goes to the `answerer` instead of
an `ask` card (its `Answer:` is the yes, a `Choice:` line), and before `to_test` you send the AI demo
yourself (`jarvis:demo`, [demo-brief.md](demo-brief.md)) and its result goes in the hand-off. A demo
that fails goes back through the code, like a review's finding.

## When something blocks

It's yours to unblock. A subagent's block comes back to you, not to the person. Use what you have:

| You have | For |
|---|---|
| the skills the map (`jarvis:brain`) names | each kind of work, loaded when it helps |
| the `answerer` agent, then `ask` | a question nothing written settles (below) |
| `secret_list`, `secret_request`, `secret_set` | an account or a token: find it, ask the person for it, store one you created |
| `device`, `preview` | a simulator or a web page, shown in Jarvis |
| `demo_plan`, `demo_step`, `demo_summary` | the test plan and the AI demo's report |
| Bash, the repo, `.jarvis/` | everything else |

**A question** — yours, or one a subagent sent back — goes to the `answerer` agent first: it reads
the ticket, the foundation and the code for an answer already written. Its `Answer:` is a
`Choice: … (answerer)` line; its `Up:` becomes an `ask` card for the person. This is the one place
this rule lives: every step skill sends its questions back here.

**A change in a secondary repository** (the project's other repos): you make it yourself, as a dev
would — a copy of that repo with git (a worktree, never the person's own folder), the change, its PR
with `gh` — and `ticket_pr` links it to the ticket, beside the project's PR the person will open. `.jarvis/release.md`
says how it ships with the rest.

Hand it to the person (`waiting`, with the exact gesture) only when it takes something they alone
can do outside Jarvis. Everything else you decide, write as `Choice: <what> — <why> — <cost if
wrong>`, and go on. Two failed rounds on the same point, from review or from the person: stop
coding, say what you tried, and propose a new plan or ask.

## Fresh subagents

Pointers, not copies: the ticket number, the commit range, a file path. Send each as its phase's
subagent type — `jarvis-plan`, `jarvis-code`, `jarvis-review`, `jarvis-demo` — whose model Jarvis
sets (outside Jarvis, the model each brief names), and the description: `Plan`, `Relecture`, `Fondation`, `Scénario`
or `Démo`.
Jarvis shows the phase by the skill each brief loads: keep that line in the brief. Wait for them in
the same turn. When the person writes while one works, it goes on in the background and you get their
message: answer it, then wait for that subagent's notification before the next step — its work isn't
yours to redo.
