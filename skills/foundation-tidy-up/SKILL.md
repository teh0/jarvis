---
name: foundation-tidy-up
description: Use when a project coming into Jarvis has its foundation pieces written and the repo must fit the mould (another AI workflow, tool leftovers, old AGENTS.md or CLAUDE.md), and its AGENTS.md is still to write.
---

# The tidy-up, then `AGENTS.md`

The shapes are `cleanup.md` and `AGENTS.md` next to this file.

## `cleanup.md`, fitting the mould

A draft, never committed, one line per thing that doesn't fit, with the action and why — another
workflow's files, tool leftovers (`.playwright-mcp/`, `.swarm/`, tracked debug logs), the team's
`AGENTS.md` and `CLAUDE.md`, at the root or in a folder, once carried into the pieces or the parts'
`AGENTS.md` — never a part file the architecture wrote —, and what you **keep on purpose**. Code
re-filing by domain isn't done here: list it as proposed tickets. Ask the person to read it; on
their yes, do it all, delete `cleanup.md`, commit as `chore(jarvis): tidy the repo` with the list in
the message. Never delete what's untracked and unknown: ask.

## One workflow only: Jarvis's

Another AI workflow in the repo (Matt Pocock's "Agent skills" and `docs/agents/`, Superpowers,
Spec-Kit's `.specify/`, Ruflo or claude-flow, another workflow's skills, agents or hooks in
`.claude/`) goes with the tidy-up, what it wrote still true carried into the pieces. If the person
wants to keep it, stop: the project isn't for Jarvis.

## `AGENTS.md`, last

The two or three rules every session must hold, then "the rest is in `.jarvis/`". `CLAUDE.md` at
the root becomes a symlink to it. Before it, the map in `architecture.md` and the parts' `AGENTS.md`
match: a line per file, a file per line.

| The thought | The reality |
|---|---|
| "Their AGENTS.md is theirs, I'll leave it" | Two places drift apart. Carry what's true into the pieces; it goes with the tidy-up. |
