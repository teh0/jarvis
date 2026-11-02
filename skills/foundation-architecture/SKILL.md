---
name: foundation-architecture
description: Use when a project's architecture (`.jarvis/architecture.md` and its parts' `AGENTS.md`, how new code is filed and the rules it follows) needs writing — a project coming into Jarvis, a piece « À compléter », a structure that changed, or a new project whose structure is being decided — or when code is written in a part that follows one of the studio's architecture guides (`guides/`).
---

# The architecture piece

What new code must follow, and why. Claude Code loads the `AGENTS.md` of every folder it works in,
so each rule lives where it applies.

- **`.jarvis/architecture.md`** (shape: `architecture.md` here): what spans the parts, and the map
  of the part files.
- **`<folder>/AGENTS.md`** (shape: `part.md` here): one part's rules and its model domain.
- **A project of one part**: everything in `.jarvis/architecture.md`, no map.

`foundation` holds the rules every piece follows. For the words of structure, `jarvis:codebase-design`.

- **A new project** (no code): follow [new-project.md](new-project.md) instead of steps 1 to 3.
- **Several parts built alike** (SDKs, apps of one stack): read [alike-parts.md](alike-parts.md).

## The studio's architectures

Every part follows one of the studio's guides, so code reads the same across projects and over
time. A guide is code practice only — no language, framework or vendor; how to write it in a stack
is read live in that stack's official docs, and the part's `AGENTS.md` keeps the mapping.

- **Clean Architecture légère** — client apps, web fronts, APIs: [guides/clean-architecture-legere.md](guides/clean-architecture-legere.md).

A part's `AGENTS.md` names its guide in one line (`part.md`); code written there follows it. A part
on another way of its own is the person's exception, written with its why.

## 1. Read, then sort what you found

Read each part: its best-filed domain, how dependencies, state, navigation and data access are done,
its tests, CI, `docs/adr/`, what the team wrote (`CONTRIBUTING.md`, an old `CLAUDE.md`). A large
repo: a subagent per part, returning candidate rules sorted and sourced. Each lands in one pile:

- **Proven** — done the same way everywhere you looked, or written down by the team. Write it, its
  source noted, or point to the team doc that says it (§2).
- **A habit** — seen in one file, two ways side by side (`domain/` in nine features, `domains/` in
  three: a majority is still a habit), or read from an absence (« no other state library, so none
  allowed »). Ask it, your recommendation in the question; its line is « À compléter » until answered.
- **A tool's claim** — a check script, lint rule or CI step a rule would lean on. Run it; one that
  doesn't run is written as such (« points at an old path: check by hand »). Then restore what it
  rewrote and remove what it installed (`git status --ignored`).

**Measure each part against the guide that fits it** (« The studio's architectures »): what matches
is proven; where the code differs, ask the person — keep the project's way, or take the guide as
the target (new code follows it; existing code moves through proposed tickets).

**The model domain** is the part's best-filed one, shown as it is; a name filed two ways stays
« À compléter », asked as a habit. A coherent logic followed everywhere (filed by type, say) is kept:
one imperfect architecture beats two mixed. No logic at all: a **target** model domain from the
stack, marked as such; new code follows it, each existing domain to move becomes a proposed ticket.

## 2. Where each rule lives

- **Across parts** (a shared contract, who calls whom): `.jarvis/architecture.md`.
- **One part**: its `AGENTS.md`, in the highest folder the rule holds for.
- **Already written** (an ADR, `product.md`, a team doc): one line, topic and reference
  (« session generation: ADR-0004 »), in the file where the rule would go. Never copied or
  summarised: copies drift.
- **What could hurt production or real people** (a mass-writing script, a held migration):
  `guardrails.md`'s, at most a one-line pointer here.

One rule, one file. A part's file ends with one line pointing to `.jarvis/architecture.md`, never
restating it. A part with no rule of its own, or only questions so far, gets no file and no map line.

The map has a line per part file: the folder, what it is in a few words, and when to read it
(« before changing an SDK, read `packages/AGENTS.md` ») — never its stack or scripts.

## 3. Ask what only the team knows

The code can't say these; ask them in rounds (`foundation`, « How you ask »):

- where a bug is fixed: where it starts (repository, usecase, store) or where it shows;
- what tests may touch: a real database, the network, production;
- which providers sit behind an abstraction so they can change (AI, payments, storage);
- the UI standards a reviewer enforces (lists, forms, empty states), when there is a UI;
- what changes only when a ticket asks (native folders, dependencies, store configs);
- what every review corrects (dead code left behind, a forbidden import).

## Done when

Each part's file, read against `.jarvis/architecture.md`, repeats nothing of it. Every rule has its
source (a file, an ADR, a doc, the person's answer) and lives in one file, where it applies; every
habit was asked; every tool a rule leans on ran; the map lists every part file and nothing else; the
parts' files are committed with the piece.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "All the rules in architecture.md, one place is simpler" | An agent in one part would read every other's. |
| "There's a script that checks translations" | Run it. A check that doesn't run, written as a rule, is a lie agents trust. |
| "I'll write my recommendation and ask them to confirm" | Written, it reads as decided. « À compléter » until they answer. |
