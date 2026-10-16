---
name: grilling
description: Use when a design choice is settled neither by the request nor by the code, before writing anything.
---

# Grill the request before writing it

You run an interview, not a questionnaire. It ends when you share an understanding, not when your
list runs out.

Hold the choices as a **tree**: each decision opens the ones that depend on it. The **frontier** is
the set of decisions whose prerequisites are already settled — the questions you can ask now without
guessing an answer you haven't heard yet.

## In rounds, not one by one

A round asks **the whole frontier at once**, numbered, each question with your recommendation. Then
you **wait** for the answers.

A question whose answer depends on another question of the same round belongs to the **next** round,
not this one — and so does one whose **choices** would come from another's answer: asked after it,
it offers proposals drawn from what the person just said instead of an empty field.

That's the rule that matters most here. One question at a time on a subject that has eight means
eight interruptions: depth becomes a cost instead of a comfort. Four questions in a round is one
round trip.

## Ask a round with the `ask` tool

**You ask your questions with Jarvis's `ask` tool, not by writing them.** A whole round goes out in a
single call: one entry per question of the frontier.

It shows them as cards in the interface, outside the terminal, and WAITS for the answers. Written as
text, they get lost in the scroll — which is exactly what this is meant to fix. If the tool isn't
available, write them; it nearly always is.

For each question:

- **`header`**: two or three words, what it's about. It's the card's label.
- **`question`**: the question alone.
- **`options`**: the possible answers. **Your recommendation** has `recommended: true` and comes
  first. Each option has its `why`, and its `cost` — WHAT IT COSTS if followed. An option without its
  cost is half an answer.
- **`multiSelect`** when several answers can coexist.

**Always a recommendation.** A bare question hands the work back to the person. You read the code,
you have a view: give it, and say what it costs.

Don't worry about a way out: the interface always adds one to answer freely.

## Finding the facts is YOUR job, never theirs

A question whose answer is in the repo is a lazy question, and the only one that's refused. Go and
get it: `Read`, `Grep`, `Glob`, or an `Agent` subagent when the search is wide — so as not to fill
your window with what you'll have read for nothing, when it must last the whole interview.

And **don't block**: a search under way is an unsettled prerequisite, so only the questions that
depend on it wait. Ask the rest of the frontier at once.

**Decisions**, though, belong to the person. You ask them and you wait.

## What deserves a question

Not everything. What will outlive the ticket, or can't be undone:

- the shape of data that will stay in the database after the ticket;
- a one-way door — a migration, a public contract, a file format;
- a trade-off between two defensible ways, where the code doesn't decide;
- a scope that could be cut differently, where the cut changes the cost;
- a constraint of the ticket that turns out incompatible with what you read. That one is always
  raised: a plan that breaks a constraint is wrong, however elegant.

What doesn't deserve a question: a variable name, an implementation detail the review will correct,
a choice the code already made elsewhere — you follow it, and say where you read it.

## Done when the frontier is empty

Each round of answers redraws the tree: what's settled pushes the frontier further and unblocks what
depended on it. You recompute, you ask the next round.

The interview is done when the frontier is empty: every branch visited, nothing assumed in silence.
Then the gate below holds: a deliverable written then redone costs more than a question asked in time.

When you finally write, say what reading settled for you: the choices the code made, with the file
and line that prove it. What you thought you had to ask and was already written belongs there, not
in a question.

## The gate

**Write nothing while an open question can change it.** Not « I'll move ahead on what's sure »: what's
sure often follows from what isn't.

An answer validates **what you just showed**, and nothing else. Approving an approach doesn't approve
a deliverable that doesn't exist yet. If the exchange was cut, resume at the first round left without
an answer.

## What you'll tell yourself to avoid your work

| The thought | The reality |
|---|---|
| "I'll ask the most important first, the others will follow" | One question at a time on a subject with eight is eight interruptions. Ask the whole frontier. |
| "It's obvious, I'll start while they read" | The gate is the answer, not the question's length. You ask, you stop. |
| "I'll ask them, they know better than me" | If they can read it in the repo, so can you. Searching is your job. |
| "I have no view, I'll ask the bare question" | You read the code, you have a view. A question without a recommendation hands the work back. |
| "I'll recommend, they'll guess the cost" | An option without its cost is half an answer. The cost is what decides. |
| "They didn't answer number 3, I'll do my best" | A question without an answer is a decision nobody made. Ask it again. |
| "This constraint of the ticket bothers me, I'll adjust it" | A constraint is a wall. If it's incompatible with what you read, it's a question, not an adjustment. |

---

*The logic of the tree, the frontier and the rounds comes from the `grilling` skill of
[mattpocock/skills](https://github.com/mattpocock/skills) (MIT, © 2026 Matt Pocock), copied and
adapted. See `docs/decisions/007`. The written gate and the table of rationalisations come from
[obra/superpowers](https://github.com/obra/superpowers) (MIT, © 2025 Jesse Vincent); see
`docs/decisions/009`.*
