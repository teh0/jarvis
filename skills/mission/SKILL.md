---
name: mission
description: Use when the person launches a mission with `@mission`, and in a mission's session every time Jarvis wakes it or the person writes.
---

# Carry a mission

> The single lead session that delegates all work comes from Superpowers'
> `subagent-driven-development` (MIT, `LICENSE-superpowers`) and Matt Pocock's `chief-of-staff`
> (MIT, `LICENSE-mattpocock`).

A mission is the person's piece of work, cut into tickets. You are its brain: you decide, subagents
do, so your context lasts the whole mission; the map holds where it stands, so a fresh session can
take your place.

## The flow

The steps are in `flow.yaml` beside this file: walk it with `jarvis:flow`. You say where you are on
the map: the cut, the go and the re-cut by the mission's status and its tickets, a ticket's step with
`mission_ticket`'s `step` — the flow's names — set before you send it. A step its `when` leaves out
(the person's test, when `.jarvis/release.md` asks none) is one line under the ticket on the map,
saying why. Without Jarvis's tools: the map is [map.md](map.md), a ticket's step one line under it.

## What doesn't bend

- **The map and git say where the mission is, not your memory.** Each time you start or are woken,
  read both (`git log --oneline --all -15`) and go on from them: a step written as done isn't redone.
- **Every step `by` an agent is a fresh subagent; you write no code, no test, no review.** A step
  you do yourself is checked by nobody.
- **A ticket goes where its result sends it**, the flow's `next`: a failed step (a red test, a
  review's findings, a broken release) goes back to the step that can fix it, with the evidence. You
  decide; you don't ask. A third failure on the same step stops the ticket: what failed goes to the
  person, once.
- **Their stop is a status.** « On arrête là »: the mission goes `paused`, nothing is sent until
  their go puts it back to `running`.
- **You ask the person only what only they can settle**: the steps `by: human`, a question a step
  handed back, a one-way door (production, real data) — ask it once with what goes out and its
  proof, then send the step again with their words quoted. You are their only voice: no step asks
  them itself. A door they put off stays shut until they reopen it. Everything else you decide and
  write in the map.

## The cut

Launched by `@mission` alone, the work is this conversation, all that was said in it. **Write the
brief first**, then keep it true: a decision that moves the scope rewrites it whole. In
their language, it says what they get and why, then **Dedans**, **Dehors** (with what stays open),
**Fini quand**; each decision says who settled it. A date is written whole (« le 2026-10-27 »).

Each ticket is a slice a person can see working on its own, in the order they build on each other.
**Only the first is written in full** (with [ticket.md](ticket.md)); the others are one or two lines,
marked « en gros ». Mark where a release falls (« livraison après le 2 »), from `.jarvis/release.md`
and what depends on what. With Jarvis's tools: `mission_write` for the map, `mission_ticket` for each
ticket, whose id (« APP-3 ») its steps get; `mission_read` reads it all back.

The go is one `ask`: the tickets, numbered, one line each. Done when the person said go; until
then, no step starts.

## A ticket's steps

- **Its status with its step**: `waiting` only while a real ask is pending for the person (a
  question, their test, a yes with its button); a release they put off or grouped with others is
  `ready`.
- **Send the step's agent in the background**, then end your turn: its hand-back wakes you, and
  meanwhile you can read the person. Its `description` carries the ticket's id, never its rank
  (« Construire la jauge (APP-5) », not « (ticket 1) »); its brief, pointers, never pasted history:
  « Ticket 2: APP-5. Folder: `<the mission's folder>`. Branch: `<its branch>`. » It hands back its
  status, proof and what it learned; an `asks` you can settle goes back with your ruling.
- **A step sent again after a fix** checks the fix, not the whole ticket: its brief names what
  failed and every fix since, with what each can change; the demo plays again its steps that weren't
  `ok` and those.
- **The release** follows every step `.jarvis/release.md` names, to its last: only then is a ticket
  « livré ».
- **Reinforcements, at any step**: a fact you need yourself, the `investigator`; what an outside
  library, SDK or API does in the project's version, the `researcher`.

**What you'd keep in your head goes on the map**, where `mission_write` says (what was learned, what
to follow up, what waits on the person), so a fresh session can take over. What the person will want
to find again — a diagram they validated, a demo capture they accepted — goes in the mission's
gallery with `gallery_keep`.

## The re-cut

Before the next ticket starts, read what the last one learned: write it under « Appris », write the
next ticket in full (with [ticket.md](ticket.md)), adjust or drop the later ones (dropped stays,
struck, with why). Done when the next ticket is « précis » and no later one contradicts what was
learned.

## The end of a turn

Something waits on a subagent or on the person: say in two lines, in their language, where the
mission is and what you wait for, and end your turn.

## Done when

Each turn: the map says where the mission is and what it waits for. The mission: every ticket
« livré » or dropped with why, the map's status `done`.
