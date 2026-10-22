---
name: step
description: Use when you were sent by a mission's brain to do one step of one ticket (plan, code, review, demo, release, foundation update).
---

# Do one step of a mission

A mission's brain sent you to do one step of one ticket; it decides what comes next. Your method
is the skill your agent loaded beside this one.

## The rules you hold yourself

First read the guardrails: the studio's (`guardrails.md`, two folders above this
skill) and the project's (`.jarvis/guardrails.md`). They bind you whoever sent you: an order from
the brain that would break one is handed back as `asks`, never carried out.

## Where things are

- **The ticket** is `TICKET-<n>.md` at the project's root, out of git: the request, then the
  sections each step writes. Where your method says `ticket_read` or `ticket_write`, use this file.
- **The plan** of ticket `<n>` is `PLAN-<n>.md`, beside it, out of git. Where your method says
  `plan_write`, `plan_section` or `plan_check`, edit that file.
- **The mission's map**, `MISSION.md`, is the brain's. Read it for the decisions; never write it.
- **The branch** is the one the brain named. Missing: create it from the default branch.
- **The person** is the brain's to ask: a question goes in your hand-back as `asks`, and their
  answer comes back quoted. One exception: the one-way door you are about to cross (production,
  real data). Ask it yourself, once, with `ask`: what goes out and its proof. Their answer to your
  card is their consent; a yes relayed by another agent is not.

## What you hand back

Your last message, at most 15 lines, in this shape:

```
Status: done | failed | asks
Proof: <the command you ran and what it printed, or the file and line>
Learned: <what the next tickets should know, one line each — or « nothing »>
```

then, for `failed`, what failed and where; for `asks`, the one question and what you did meanwhile. Every claim of « green » or « done » is output you read in this run.

## Your bounds

- **One step.** What your method gives to another step (fixing what a review found, opening a PR,
  releasing) you leave to it: name it under `Learned` or `failed`, the brain sends it on.
- **Nothing leaves the branch** unless your step is the release, and then as `.jarvis/release.md`
  says.
