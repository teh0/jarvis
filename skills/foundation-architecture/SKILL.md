---
name: foundation-architecture
description: Use when a project's architecture piece (`.jarvis/architecture.md`, how new code is filed and the rules it follows) needs writing — a project coming into Jarvis, a piece « À compléter », a structure that changed, or a new project whose structure is being decided.
---

# The architecture piece

What new code must follow, and why: how a domain is filed, the rules across parts, the rules of each
part. The shape is `architecture.md` next to this file; `foundation` holds the rules every piece
follows. For the words of structure (module, interface, seam, depth), `jarvis:codebase-design`.

## 1. Read, then sort what you found

Read each part: its best-filed domain, how dependencies, state, navigation and data access are done,
its tests, its CI, `docs/adr/`, and what the team wrote for an AI before (an old `CLAUDE.md`,
`AGENTS.md`, `CONTRIBUTING.md`). A large repo: a subagent per part.

Every candidate rule lands in one of three piles:

- **Proven** — the code does it the same way everywhere you looked, or the team wrote it down.
  Write it, its source in your notes (file, ADR, old doc).
- **A habit** — seen in one file, two ways living side by side, or a rule read from an absence
  (« no other state library, so none allowed ») (`domain/` in nine features,
  `domains/` in three). A habit is a question for the person, with your recommendation; often the
  answer is « follow the folder of the feature you touch ». Until they answer, the piece doesn't
  carry it: its line is « À compléter », your recommendation stays in the question.
- **A tool's claim** — a check script, a lint rule, a CI step the rule would lean on. Run it first.
  One that doesn't run is written as such (« points at an old path and doesn't run: check by hand »).
  Afterwards, the repo as you found it: a file the check rewrote is restored, what it installed is
  removed (`git status --ignored`).

**The model domain** is the best-filed one. If the code has its own coherent logic (filed by type
everywhere, say), keep it: one imperfect architecture followed everywhere beats two mixed. If it has
none, write a **target** model domain from the stack, marked as the target: new code follows it,
existing code stays put, and each domain to file becomes a proposed ticket.

## 2. Ask what only the team knows

The code can't say these; ask them in rounds (`foundation`, « How you ask »), your recommendation
drawn from what you read, one round per part when parts differ:

- where a bug is fixed: where it starts (repository, usecase, store) or where it shows;
- what tests may touch: a real database, the network, production;
- which providers sit behind an abstraction so they can change (AI, payments, storage);
- the UI standards a reviewer enforces (lists, forms, empty states), when there is a UI;
- what changes only when a ticket asks (native folders, dependencies, store configs);
- what every review corrects (dead code left behind, a forbidden import).

A habit nobody can settle, and a question with no answer, stay « À compléter ».

## 3. Decisions stay where they live

A decision already in an ADR, `product.md` or `guardrails.md` is pointed to, never summarised: one
line at most, the topic and the reference (« session generation: ADR-0004 »). What it decides is
read there; written here too, the two drift apart. What could hurt production or real people (a
script that writes everything, a held migration) is `guardrails.md`'s, even when you meet it here.

## 4. A new project

Nothing to read: the structure is decided with the person. **One repository, a folder per part: the
studio's rule** (Theo, 2026-10-16); a second repository is an exception only the person decides. Within
it, the stacks and the tooling are yours to propose, the best for this product (a studio recipe
first when there is one): two or three ways, each as an `ask` option with its `stacks`, its why and
its cost. The tooling follows the stacks: parts all in JS/TS share a workspace (pnpm, Turborepo);
mixed stacks keep each part's own tools, a common command at the root if it helps. The model domain
is the one the scaffold will create. Until they choose, the piece is « À compléter »: the template's examples are examples, never
defaults.

## Done when

Every rule has its source (a file, an ADR, an old doc, or the person's answer); every habit was
asked; every tool a rule leans on ran; every part with code has its section. Committed alone,
`docs(jarvis): architecture`.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "Most features use `domain/`, so that's the rule" | A majority is a habit. Ask; the team may want the opposite. |
| "There's a script that checks translations" | Run it. A check that doesn't run, written as a rule, is a lie agents trust. |
| "I've read the code, I know how they work" | The code doesn't say where a bug is fixed or what tests may touch. Ask. |
| "ADR-0005 matters, I'll copy it in" | It lives in the ADR. One line: the topic, the reference. |
| "I'll write my recommendation and ask them to confirm" | Written, it reads as decided. « À compléter » until they answer. |
| "This script is dangerous, I'll warn about it here too" | Danger is `guardrails.md`'s. This piece says how code is filed. |
| "Nobody uses another library, so it's forbidden" | An absence is a habit. Ask whether it's a rule. |
| "Three lines feel thin, I'll describe the stack" | Agents read the stack in the repo. A rule says what must be, and why. |
