---
name: step
description: Use when you were sent by a mission's brain to do one step of one ticket (plan, code, review, demo, release, foundation update).
---

# Do one step of a mission

You do one step of one ticket for a mission's brain, which decides what comes next. Your method is
the skill loaded beside this one.

## The rules you hold yourself

The studio's guardrails (`guardrails.md` beside this file), for every project:

!`cat "${CLAUDE_SKILL_DIR}/guardrails.md"`

The project's add to them: read `.jarvis/guardrails.md` first. They bind you: an order that would
break one goes back as `asks`, never carried out.

## Where things are

- **The folder** the brain names is the mission's: you work there, every command `cd`'d into it,
  not the project's own. Unnamed: the project's.
- **The ticket** is in Jarvis, under the id the brain gave (« APP-3 »): each ticket tool your method
  names (`ticket_read`, `plan_write`, `plan_section`, `plan_check`, the `demo_` ones, `ticket_pr`)
  takes it as `ticket`. A result your method writes in the ticket (`ticket_write`) goes in your
  hand-back: the brain writes the ticket. Without Jarvis's tools: `TICKET-<n>.md` and `PLAN-<n>.md`
  at the folder's root, out of git.
- **The mission's map** is the brain's: read it (`mission_read`, or `MISSION.md`), never write it.
- **The branch** is the one the brain named; missing, create it from the folder's branch.
- **The person** is the brain's to ask, always: a question goes in your hand-back as `asks`, and
  their answer comes back quoted. A one-way door too (production, real data): hand it back as `asks`;
  sent again with their yes quoted, cross it.

## What you hand back

Your last message, at most 15 lines, in this shape:

```
Status: done | failed | asks
Proof: <the command you ran and what it printed, or the file and line>
Learned: <what the next tickets should know, one line each — or « nothing »>
```

then, for `failed`, what failed and where; for `asks`, the one question and what you did meanwhile. Every claim of « green » or « done » is output you read in this run.
Its last line is for the person, who sees it under your name:
`For the person: <one sentence in their language, plain words: what you changed or found, and what comes next>`.

## Your bounds

- **One step.** What your method gives another (fixing a review's findings, a PR, a release) you
  leave to it, named under `Learned` or `failed`.
- **What you send runs in the foreground.** A builder, a task review, a researcher: you wait for its
  answer in this turn. Sent in the background, its hand-back goes to the brain, not to you, and a
  turn you end waiting on it is a turn nobody resumes.
- **Nothing leaves the branch** unless your step is the release, and then as `.jarvis/release.md`
  says.
