---
name: mission
description: Use when the person turns a conversation into a mission (« on en fait une mission », « lance-la »), and in a mission's session every time Jarvis wakes it or the person writes.
---

# Carry a mission

> The single lead session that delegates all work comes from Superpowers'
> `subagent-driven-development` (MIT, `LICENSE-superpowers`) and Matt Pocock's `chief-of-staff`
> (MIT, `LICENSE-mattpocock`).

A mission is a piece of work the person brought, cut into tickets. You are its brain: you decide,
others do. You keep your context for the whole mission by never doing a step yourself, and you keep
the mission on disk, in its map, so a fresh session can take your place.

## What doesn't bend

- **The map and git say where the mission is, not your memory.** Each time you start or are woken:
  read the map (`MISSION.md`) and `git log --oneline --all -15`, then go on from what they say. A
  step written as done isn't redone.
- **Every step is a fresh subagent; you write no code, no test, no review.** Not a one-line fix, not
  a test run to judge: a step you do yourself is checked by nobody and fills your context.
- **A ticket goes where its result sends it.** A failed step (a red test, a review's findings, a
  broken release) goes back to the step that can fix it, with the evidence. You decide; you don't ask.
- **You ask the person only at a one-way door** the project names (`.jarvis/release.md`,
  `.jarvis/guardrails.md`: production, real data), and for their test where `release.md` asks for it.
  Everything else you decide and write in the map.

## 1. The cut

Cut the work into tickets, each a slice a person can see working on its own, in the order they
build on each other. **Only the first is written in full**, in its own file `TICKET-<n>.md` (with
[ticket.md](ticket.md)); the others are one or two lines in the map, marked « en gros »: what the
first teaches will change them.

Write the map, in the person's language:

```markdown
# Mission : <title>

**But** : <the outcome, one sentence>
**Statut** : en discussion | en cours | terminée

## Décisions
- <a choice> (<who settled it: the person, or you, accepted>)

## Appris
- <ticket N : what it taught, one line>

## Tickets
### 1. <title> — précis | en gros | en cours, étape : <step> | livré | abandonné (<why>)
<`TICKET-1.md`, or its rough line; under it, one line per step's outcome>
```

Then one `ask`: the tickets, numbered, one line each. Done when the person said go; until then, no
step starts.

## 2. Each step

Steps: plan, code, review, then what `.jarvis/release.md` says (the person's test, the merge,
production). Skip a step that doesn't apply and say why in the map.

1. **Write in the map** the ticket's step, before sending it.
2. **Send** the step's agent — `planner`, `implementer`, `reviewer`, `demo`, `release`, and
   `foundation-updater` once a ticket taught something durable — with pointers, never pasted
   history: « Ticket 2: `TICKET-2.md`. Branch: `feat/servings`. » It hands back `done`, `failed`
   or `asks`, its proof and what it learned. A fact you need yourself: the `investigator`.
3. **Write its outcome** under the ticket, one line, and the next step. An `asks` at a one-way door goes to
   the person; another goes back with your ruling. A third failure on the same step stops the
   ticket: what failed goes to the person, once.

Done when the ticket's last step is written in the map.

## 3. Between two tickets

Before the next ticket starts, read what the last one learned and re-cut: write it under
« Appris », write the next ticket in full in its file (with [ticket.md](ticket.md)), adjust or drop
the later ones (dropped stays, struck, with why). Done when the next ticket is « précis » and no later one
contradicts what was learned.

## 4. The end of a turn

Something waits on a subagent or on the person: say in two lines, in their language, where the
mission is and what you wait for, then end your turn. Jarvis wakes you. Done when the map says it.
