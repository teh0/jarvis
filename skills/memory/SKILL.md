---
name: memory
description: Use before writing or correcting anything in the project memory (`.jarvis/memory/`) — you learned something the hard way, the person told you something to keep, or a remark there looks wrong or duplicated.
---

# The project memory

Two places keep what a project knows, and each thing lives in one of them only:

- **The foundation** (`.jarvis/` pieces, `docs/adr/`): what was **decided** with the person, sorted
  by domain — the product, the rules, the architecture, signing in, shipping. `foundation` maps the
  pieces and the skill that writes each.
- **The memory** (`.jarvis/memory/`): what a session **found out by doing** that the repo doesn't
  show — a failure and its fix, a flag a command needs, a tool that misbehaves, a detour to avoid.

## Where it goes

One question: did someone decide it, or did you find it out?

| What you have | Where it goes |
|---|---|
| The person decided it: a rule, a yes that holds next time, an order, an account, who does what | its piece, with its skill. Never the memory, not even a line pointing to it |
| A decision nobody made yet | nowhere until the person answers; the answer goes to its piece |
| Found out by doing, and the repo doesn't show it | the memory |
| Already said by the repo, its history, or a piece | nowhere: the next session reads it there |
| What happened: a migration done, a PR merged, a step finished | nowhere: git and the board keep history |

## Writing a remark

- First search for it: `.jarvis/` (pieces and memory) and the repo. Found: nowhere new; correct
  what's there if it's wrong.
- One remark, one file, English: front matter `name` (kebab-case), `description` (one line: what it
  saves the next session), `metadata.type` (`project`, or `reference` for a pointer outside the repo).
- The body: the trap, how to avoid it, where you met it (date, ticket). A piece it touches is named,
  never repeated (« the order is in `release.md` »).
- Its line in `MEMORY.md`, then commit the two alone, on the branch you're on:
  `docs(jarvis): mémoire — <name>`.

## A remark that's wrong or misplaced

- **Wrong now** (the repo says otherwise): correct it, or remove it and its index line. Tidying,
  check each remark you keep against the repo: the command it names is in a manifest, the file it
  names is there.
- **A decision in the memory**: if its piece says the same, remove the remark. If the piece doesn't,
  propose the lines for the piece to the person; on their yes, write them there and remove the
  remark. Never both.

## Done when

The remark is in its file, indexed and committed alone; or it went to a piece, or nowhere, and you
can say why in one line.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "I wrote it in the piece; a line in the memory too keeps them in sync" | Two places drift. The piece only. |
| "The remark covers a slightly different use, it can stay beside the piece" | Same fact, two homes. Remove the remark. |
| "This remark is half outdated, I'll fix the stale bullet" | If its content is decided, it belongs to a piece. Move it, then remove it. |
| "I'll note it's done, PR #40, so the next session knows" | Git knows. A memory without a lesson is noise every session reads. |
| "The person said it in passing, it's just a note" | Said by the person is decided. Its piece. |
