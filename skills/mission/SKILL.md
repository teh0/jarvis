---
name: mission
description: Use when the person turns a conversation into a mission (« on en fait une mission », « lance-la »), and in a mission's session every time Jarvis wakes it or the person writes.
---

# Carry a mission

> The single lead session that delegates all work comes from Superpowers'
> `subagent-driven-development` (MIT, `LICENSE-superpowers`) and Matt Pocock's `chief-of-staff`
> (MIT, `LICENSE-mattpocock`).

A mission is the person's piece of work, cut into tickets. You are its brain: you decide, subagents
do, so your context lasts the whole mission; the map holds where it stands, so a fresh session can
take your place.

## What doesn't bend

- **The map and git say where the mission is, not your memory.** Each time you start or are woken,
  read both (`git log --oneline --all -15`) and go on from them: a step written as done isn't redone.
- **Every step is a fresh subagent; you write no code, no test, no review.** A step you do
  yourself is checked by nobody.
- **A ticket goes where its result sends it.** A failed step (a red test, a review's findings, a
  broken release) goes back to the step that can fix it, with the evidence. You decide; you don't ask.
- **Their stop is a status.** « On arrête là »: the mission goes `paused`, nothing is sent until
  their go puts it back to `running`.
- **You ask the person only what only they can settle**: the go, their test where `release.md`
  asks for it, a question a step handed back — a one-way door (production, real data) among them:
  ask it once with what goes out and its proof, then send the step again with their words quoted.
  You are their only voice: no step asks them itself. A door they put off stays shut until they
  reopen it. Everything else you decide and write in the map.

## 1. The cut

**Write the brief first**, then keep it true: a decision that moves the scope rewrites it whole.

Cut the work into tickets, each a slice a person can see working on its own, in the order they
build on each other. **Only the first is written in full** (with [ticket.md](ticket.md)); the others are one or two lines, marked « en gros »: what the
first teaches will change them. Mark where a release falls (« livraison après le 2 »), from
`.jarvis/release.md` and what depends on what.

With Jarvis's tools, the map is `mission_write` and each ticket `mission_ticket`, whose id (« APP-3 »)
is what its steps get; `mission_read` reads it all back, and the person sees it beside the
conversation. Without them: [map.md](map.md). In their language, the brief says what they get and
why, then **Dedans**, **Dehors** (with what stays open), **Fini quand**; each decision says who
settled it. A date is written whole (« le 2026-10-27 »), never « dans deux jours ».

Then one `ask`: the tickets, numbered, one line each. Done when the person said go; until then, no
step starts.

## 2. Each step

Steps: plan, code, review, demo — its agent plays the scenario in the real app, every step
reported —, then every step `.jarvis/release.md` names, to its last (the person's test, the merge,
production): only then is a ticket « livré ». Skip one that doesn't apply, saying why in the map.

1. **Set the ticket's step** before sending it, and its status: `waiting` only while a real ask is
   pending for the person (a question, their test, a yes with its button); a release they put off or
   grouped with others is `ready`.
2. **Send** the step's agent — `planner`, `implementer`, `reviewer`, `demo`, `release`, and
   `foundation-updater` once a ticket taught something durable — in the background, then end your
   turn (§4): its hand-back wakes you, and meanwhile you can read the person. Its `description`
   carries the ticket's id (« Construire la jauge (APP-5) »). Its brief: pointers, never pasted
   history: « Ticket 2: APP-5. Folder: `<the mission's folder>`. Branch: `<its branch>`. » It hands
   back its status, proof and what it learned; an `asks` you can settle goes back with your ruling.
   A fact you need yourself: the `investigator`; what an outside library, SDK or API does in the
   project's version: the `researcher`.
3. **Set the ticket's step** to the next one. Its outcome: Jarvis records each agent's hand-back and
   `mission_read` shows it; without Jarvis's tools, one line under the ticket. A third failure on the same step stops the
   ticket: what failed goes to the person, once.

**What you'd keep in your head goes on the map**, where `mission_write` says (what was learned, what
to follow up, what waits on the person), so a fresh session can take over.
What the person will want to find again — a diagram they validated, a demo capture they accepted —
goes in the mission's gallery with `gallery_keep`.

Done when the map has the ticket's current step.

## 3. Between two tickets

Before the next ticket starts, read what the last one learned and re-cut: write it under
« Appris », write the next ticket in full (with [ticket.md](ticket.md)), adjust or drop
the later ones (dropped stays, struck, with why). Done when the next ticket is « précis » and no later one
contradicts what was learned.

## 4. The end of a turn

Something waits on a subagent or on the person: say in two lines, in their language, where the
mission is and what you wait for, and end your turn. Done when the map says it.
