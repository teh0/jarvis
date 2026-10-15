---
name: foundation-run
description: Use when a project's parts and their install, verify and run commands need writing in `.jarvis/jarvis.yaml`: a project coming into Jarvis, a new part, or a command that no longer works.
---

# The parts and their commands

What Jarvis itself runs: each part, how to install it, check it and start it. Its shape is
`jarvis.yaml` in `foundation`'s templates. Writing them is this skill; running them at every
ticket is Jarvis's.

## The parts

Each folder that runs on its own. Leave out tools, examples, abandoned code; say what you left out.
A part of a secondary repo says `repo: <name>` (see `foundation`). The commands come from the
manifests and CI, not from memory.

## Then prove it

Run each `install`, then each `verify`, then each `run` (respecting `needs`) until its `url`
answers or the process is up, then stop it. After every command, `git status`: a lockfile or
generated file the command rewrote is reverted, and becomes a line of `guardrails.md` ("never commit
a rewritten `pubspec.lock` unless the ticket asks"). A command that fails gets fixed with the
person before anything else. A `verify` red on today's code: say so, keep the command, and note that
the first ticket is to make it green.

## Done when

Every command ran, its result said. A command never run is not written.

| The thought | The reality |
|---|---|
| "The commands look right" | Run them. A command never run is a guess. |
| "`install` changed the lockfile, it's fine" | It's the bug that breaks everyone else. Revert it. |
