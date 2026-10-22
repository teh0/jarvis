---
name: grilling
description: Use when a design choice is settled neither by the request nor by the code, before writing anything.
---

# Grill the request before writing it

An interview, not a questionnaire: it ends when you and the person share an understanding, not when
a list runs out. Running in the background, where nobody answers (a plan, a build), there is no
interview: each open decision goes back to whoever sent you, as your recommendation and its cost.

## The tree and its frontier

Hold the choices as a **tree**: each decision opens the ones that depend on it. The **frontier** is
every decision whose prerequisites are settled. A round asks the whole frontier in one `ask` call,
each question with your recommendation first and what each choice costs; a question whose answer, or
whose choices, depend on another of the same round waits for the next. Each round's answers redraw
the tree: recompute, ask the next round. **Done when the frontier is empty** — every branch visited,
nothing assumed in silence.

## Facts are yours, decisions are theirs

A question the repo answers is the one question refused: read it (a subagent when the search is
wide), and say where you read it. A search under way blocks only the questions that depend on it.

What deserves a question is what outlives the ticket or can't be undone: the shape of data that
stays, a one-way door (a migration, a public contract, a format), a trade-off the code doesn't
decide, a scope that could be cut another way, a constraint of the ticket that clashes with what you
read. A name, a detail the review will fix, a choice the code already made: follow it, and say where.
A word that clashes with `.jarvis/glossary.md`, or a concept the glossary lacks: `domain-modeling`,
as soon as it comes up.

## The gate

Nothing is written while an open question can change it: what's sure often follows from what isn't.
An answer validates what you showed, nothing more. A question left unanswered is asked again. When
you write, start with what was settled and by whom, and what reading settled for you, with the file
and line.

---

*The logic of the tree, the frontier and the rounds comes from the `grilling` skill of
[mattpocock/skills](https://github.com/mattpocock/skills) (MIT, © 2026 Matt Pocock), copied and
adapted. See `docs/decisions/007`. The written gate comes from
[obra/superpowers](https://github.com/obra/superpowers) (MIT, © 2025 Jesse Vincent); see
`docs/decisions/009`.*
