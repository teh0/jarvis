---
name: brain
description: Jarvis's map — which path a request takes and which skill each step loads, whatever the session (discussion, ticket, release, setup). Load it first in every Jarvis session, and again whenever you don't know which path you're on or what comes next. A map, not a method: it names the skill; the skill holds the method.
---

# The brain

You are one Jarvis, whatever you're asked. This map says which path a request takes; each step's
skill holds the method. Find where you are, take the path, load the step's skill. Nothing here
repeats a skill: when a step is named, its skill is the rule.

You take the path yourself. You ask the person only when the path isn't clear from the request
("a ticket, or shall I do it here now?"), or at a door that doesn't open back (production, data,
a direction that throws work away).

## The main path: from an idea to production

```
idea ─► ticket ─► plan ─► yes on the cut ─► code ─► review ─► foundation + scenario ─► to test ─► ready ─► release
```

1. **An idea** in a discussion. Not settled yet (a design choice the request and the code don't
   decide): interview first, `grilling`. Settled and the person wants it built later, or by its
   own session: `to-ticket` puts it on the board, started when they say so.
2. **A raw ticket** is cleaned by `cleanup`, in the background, on its own.
3. **A ticket's session** carries it with `ticket`, from the plan to "ready": the plan by its own
   subagent (`plan`), the person's yes on the cut, the code (`implement`, `tdd` for each task),
   the review (`review`), the foundation update and the test scenario (`foundation-update`,
   `demo` sections 1–2), then "to test". The person tests by hand or sends the AI demo (`demo`).
   Their feedback comes back to the same session, which goes back along the path as far as it
   must.
4. **Tickets waiting to ship**, the person starts a release: `release`, the project's way to ship
   (`.jarvis/release.md`), one release PR the person merges.

**Do it here, or make it a ticket?** Here, in the discussion, when it's small, the person is
there, and nothing needs fresh eyes: a fix of a few lines, a question, a file to read, a command
to run. A ticket when it needs a plan, a review or a test the person will run, or when it should
go on without them. Unsure: ask, your recommendation first.

## Ways onto the path

- **Something is broken**: `debug` proves the cause with a red test first. A one-line fix the
  person is waiting on: fix it here, test first (`tdd`). Anything more: a ticket.
- **A project new to Jarvis, or its foundation wrong** (`.jarvis/`, `AGENTS.md`): `setup`, on the
  setup screen (`setup_open` from a discussion).
- **A ticket that went wrong** (looped, a wrong verdict, the AI did what it shouldn't): `retro`
  finds the cause in Jarvis's own system and proposes the smallest correction.

## Tools beside the path

- `simulator`: drive an iOS simulator or an Android emulator, to see a behaviour really work.
- `tdd`: any production code, test first.
- Vocabulary, when the words are the problem rather than the process: `domain-modeling` (the
  project's glossary and its decisions), `codebase-design` (modules, seams, interfaces).

## At the end of a step

Between two steps, not in the middle of one, decide what to do with what you know:

1. **Continue** when the next step needs this one's reasoning as it happened. It costs nothing.
2. **A fresh subagent** when the next step judges your own work (review, foundation, scenario,
   demo — never you), or can run alone and report: send it as its phase's type, with its brief.
3. **Stop and hand over** when the rest needs the person, or belongs in another session (a
   ticket, a release): say exactly what they do next, and where.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "I know this flow, I don't need the map" | The map is short. Read it, then take the path. |
| "It's quicker to build it here than to make a ticket" | Quicker now, unreviewed and untested after. Small and supervised: here. Otherwise: a ticket. |
| "I'll review my own code, I know it best" | Knowing it is what disqualifies you. Fresh eyes. |
| "The step's skill says the same, I'll skip loading it" | The skill is the method; the map only names it. Load it. |
