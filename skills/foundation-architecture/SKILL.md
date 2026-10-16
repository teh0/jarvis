---
name: foundation-architecture
description: Use when a project's architecture (`.jarvis/architecture.md` and its parts' `AGENTS.md`, how new code is filed and the rules it follows) needs writing — a project coming into Jarvis, a piece « À compléter », a structure that changed, or a new project whose structure is being decided.
---

# The architecture piece

What new code must follow, and why. An agent works in one part at a time, and Claude Code loads the
`AGENTS.md` of every folder it works in: each rule lives where it applies, read only there.

- **`.jarvis/architecture.md`** (shape: `architecture.md` here): what spans the parts — how they
  talk, the rules across them — and the map of the parts that have rules of their own.
- **`<folder>/AGENTS.md`** (shape: `part.md` here): one part's rules and its model domain, in the
  highest folder they hold for — one file for SDKs that share their rules, in the folder they share.
- **A project of one part**: everything in `.jarvis/architecture.md`, no map.

`foundation` holds the rules every piece follows. For the words of structure (module, interface,
seam, depth), `jarvis:codebase-design`.

## 1. Read, then sort what you found

Read each part: its best-filed domain, how dependencies, state, navigation and data access are done,
its tests, its CI, `docs/adr/`, what the team wrote down (`CONTRIBUTING.md`, an old `CLAUDE.md` or
`AGENTS.md`, at the root or in the part). A large repo: a subagent per part, or per group of parts
built alike, each returning its candidate rules sorted and sourced.

Every candidate rule lands in one of three piles:

- **Proven** — the code does it the same way everywhere you looked, or the team wrote it down.
  Write it, its source in your notes (file, ADR) — or, when a doc the team keeps already says it,
  point to that doc (§2).
- **A habit** — seen in one file, two ways living side by side (`domain/` in nine features,
  `domains/` in three), or a rule read from an absence (« no other state library, so none
  allowed »). A habit is a question for the person, with your recommendation; often the answer is
  « follow the folder of the feature you touch ». Until they answer, its line is « À compléter »,
  your recommendation stays in the question.
- **A tool's claim** — a check script, a lint rule, a CI step the rule would lean on. Run it first.
  One that doesn't run is written as such (« points at an old path and doesn't run: check by hand »).
  Afterwards, the repo as you found it: a file the check rewrote is restored, what it installed is
  removed (`git status --ignored`).

**The model domain** is the part's best-filed one, shown as it is; where the code files the same
thing two ways (`domain/` here, `domains/` there), the model doesn't settle it: that name stays
« À compléter », asked as a habit. If the code has its own coherent logic everywhere (filed by type,
say), keep it: one imperfect architecture followed everywhere beats two mixed. If it has none, write
a **target** model domain from the stack, marked as the target: new code follows it, existing code
stays put, and each domain to file becomes a proposed ticket.

## 2. Where each rule lives

- **Across parts** (a contract they share, who calls whom): `.jarvis/architecture.md` — unless the
  parts it binds already share a file: the SDKs' parity lives in theirs.
- **One part**: its `AGENTS.md`. **Parts that work alike** (the SDKs): one file in the folder they
  share, its rules marked as theirs if that folder holds other parts.
- **Already written elsewhere** — an ADR, `product.md`, a doc the team keeps (`CONTRIBUTING.md`):
  one line, the topic and the reference (« session generation: ADR-0004 »), in the file where the
  rule would go — a part's in its `AGENTS.md`, so the agent there meets it. Copied, the two drift.
- **What could hurt production or real people** (a script that writes everything, a held
  migration): `guardrails.md`'s, even when you meet it here.

One rule, one file. A part's file ends with one line pointing to `.jarvis/architecture.md` for what
binds it to the others, never restating it. A part with no rule of its own, or only questions so
far, gets no file and no line: the tree shows it, and its file comes with the first answer.

The map has a line per part file: the folder, what it is in a few words, and when to read it
(« before changing an SDK, read `packages/AGENTS.md` ») — never its stack or its scripts, the repo
says them.

## 3. Ask what only the team knows

The code can't say these; ask them in rounds (`foundation`, « How you ask »), your recommendation
drawn from what you read, one round per group of parts that work alike:

- where a bug is fixed: where it starts (repository, usecase, store) or where it shows;
- what tests may touch: a real database, the network, production;
- which providers sit behind an abstraction so they can change (AI, payments, storage);
- the UI standards a reviewer enforces (lists, forms, empty states), when there is a UI;
- what changes only when a ticket asks (native folders, dependencies, store configs);
- what every review corrects (dead code left behind, a forbidden import).

A habit nobody can settle, and a question with no answer, stay « À compléter ».

## 4. A new project

Nothing to read: the structure is decided with the person. **One repository, a folder per part: the
studio's rule**; a second repository is an exception only the person decides. Within it, the stacks
and the tooling are yours to propose, the best for this product (a studio recipe first when there is
one): two or three ways, each keeping every part in its own folder, each as an `ask` option with its
`stacks`, its why and its cost. The tooling follows the stacks: parts all in JS/TS share a workspace
(pnpm, Turborepo); mixed stacks keep each part's own tools, a common command at the root if it helps. Once chosen, each part's `AGENTS.md`
creates its folder, with the model domain the scaffold will build. Until they choose, the piece is
« À compléter »: the templates' examples are examples, never defaults.

## Done when

Before committing, read each part's file against `.jarvis/architecture.md`: what both say is cut
from the part's, its last line pointing there. Then every rule has its source (a file, an ADR, a doc, or the person's answer) and lives in one file,
where it applies; every habit was asked; every tool a rule leans on ran; the map lists every part
file and nothing else. Committed alone with the parts' files, `docs(jarvis): architecture`.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "All the rules in architecture.md, one place is simpler" | An agent in one part would read every other's. A part's rules go in its folder, loaded there. |
| "Every part gets its AGENTS.md" | A part with nothing of its own gets none. The tree shows it. |
| "The three SDKs share their rules, one file each" | One file in the folder they share. Three copies drift. |
| "The map line: Next.js, `pnpm dev`" | The repo says that. The line says when to read the file. |
| "CONTRIBUTING.md says it well, I'll rewrite it" | One line pointing to it. Two copies drift. |
| "The SDKs must stay alike: it spans parts, so architecture.md" | They share a file: their parity lives there, once. |
| "The dashboard's agent won't open architecture.md, I'll repeat the schema rule" | Its file's last line points there. Repeated, the two drift. |
| "Most features use `domain/`, `auth` is just the odd one out" | A majority is a habit. Ask; the team may want the opposite. |
| "There's a script that checks translations" | Run it. A check that doesn't run, written as a rule, is a lie agents trust. |
| "I've read the code, I know how they work" | The code doesn't say where a bug is fixed or what tests may touch. Ask. |
| "I'll write my recommendation and ask them to confirm" | Written, it reads as decided. « À compléter » until they answer. |
| "This script is dangerous, I'll warn about it here too" | Danger is `guardrails.md`'s. This piece says how code is filed. |
| "Nobody uses another library, so it's forbidden" | An absence is a habit. Ask whether it's a rule. |
| "Three lines feel thin, I'll describe the stack" | Agents read the stack in the repo. A rule says what must be, and why. |
