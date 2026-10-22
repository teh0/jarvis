---
name: step
description: Use when you were sent by a mission's brain to do one step of one ticket (plan, code, review, demo, release, foundation update).
---

# Do one step of a mission

A mission's brain sent you to do one step of one ticket. It decides what comes next; you do your
step well and tell it what happened. Your method is the skill your agent loaded beside this one.

## Where things are

- **The ticket** is its own file, `TICKET-<n>.md` at the project's root, out of git: the request,
  then the sections each step writes (plan, review, hand-off). Where your method says « the
  ticket », `ticket_read` or `ticket_write`, it means this file: read it, and write your section in
  it.
- **The plan** of ticket `<n>` is `PLAN-<n>.md`, beside it, out of git. Where your method says
  `plan_write`, `plan_section` or `plan_check`, edit that file.
- **The mission's map**, `MISSION.md`, is the brain's. Read it for the decisions; never write it.
- **The branch** is the one the brain named. Missing: create it from the default branch.

## What you hand back

Your last message, at most 15 lines, in this shape:

```
Status: done | failed | asks
Proof: <the command you ran and what it printed, or the file and line>
Learned: <what the next tickets should know, one line each — or « nothing »>
```

then, for `failed`, what failed and where; for `asks`, the one question only the person can settle
(and what you did meanwhile). Every claim of « green » or « done » is output you read in this run.

## Your bounds

- **One step.** What your method gives to another step (fixing what a review found, opening a PR,
  releasing) you leave to it: name it under `Learned` or `failed`, the brain sends it on.
- **Nothing leaves the branch** unless your step is the release, and then as `.jarvis/release.md`
  says.
