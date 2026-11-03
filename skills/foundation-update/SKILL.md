---
name: foundation-update
description: "Use when review has accepted a ticket and what it changed may concern the project's foundation (`.jarvis/`): a rule that became true, a decision the ticket took, a written line it made false."
---

# Update the foundation after a ticket

The foundation must still be true once this ticket's PR is merged: you propose the smallest edit
to `.jarvis/` that keeps it true, as **one commit on the ticket's branch**. Most tickets change
nothing in it; then you say so and stop.

## Your bounds

- **A line says what must be, and why.** The stack, the files, "the app now has a settings screen":
  any agent reads those in the repo.
- **You add or change a few lines.** A piece that doesn't exist yet you **create** with its skill
  (`jarvis:foundation-guardrails`, `jarvis:foundation-architecture`), from only what this ticket
  proved: three lines are a fine first piece. A piece that no longer fits (the product pivots, the
  architecture is replaced) is `foundation`'s job: hand back that a setup in revision is needed,
  and stop.
- **You edit only `.jarvis/`, `AGENTS.md` and `CLAUDE.md`.** Old code that breaks a new rule
  becomes a proposed ticket.
- **Every line comes from somewhere you can point to**: the diff, a `Choice:` line, the review, or
  the plan.

## 1. Read

- The ticket whole: the request, the plan ("Done when", "Out of scope"), every `Choice:` line,
  `implement`'s hand-back and the review's verdict.
- The range: base = `git merge-base HEAD <main branch>`; `git log --oneline <base>..HEAD`, then
  `git diff --stat` and `git diff` on `<base>...HEAD`.
- `.jarvis/` whole, and `AGENTS.md`.

Done when you can say what the foundation already says about what the ticket touched.

## 2. Look for what the foundation now lacks

Go down this list. Each hit needs evidence from step 1.

| What the ticket did | What changes, where |
|---|---|
| Added a repo to the project, or a mockup | `jarvis.yaml`: `repos`, `figma` |
| Named a concept of the domain that `glossary.md` lacks, or split a domain | `glossary.md`: the term with its meaning and what to avoid; a new domain with where it lives |
| Made a structural choice future code must follow (a `Choice:` line, a new pattern the review held) | one rule, with its why, where it applies: the part's `AGENTS.md`, or `architecture.md` when it spans parts; a new part file gets its line in `architecture.md`'s map |
| Met something that could hurt production or other people's work | `guardrails.md`: "Never…" or "Only…", with its why |
| Changed the test account, the way to sign in, or the way to ship | `test-accounts.md` (`jarvis:foundation-sign-in`), `release.md` (`jarvis:foundation-release`) |
| Changed who the product is for, or what it deliberately doesn't do | `product.md`, one line; more than that is a setup in revision |
| Cost a step a long detour that one written line would have saved | not the foundation: the memory (`jarvis:memory`), unless already there |
| Made a written line false | that line, rewritten to what is true now (an exception goes into the rule's own line, never a new one), or removed |

A rule that can be checked (a lint rule, a test, a CI step): write it, and propose a ticket for the
check. What `.jarvis/` or `AGENTS.md` already says, you don't write again.

Done when each row is a hit with its evidence, or a miss.

## 3. Commit

Read each piece you touched whole: no line contradicts another (« every part deploys from `main` »
above « the web part deploys on a tag » is one false line). Then everything in **one** commit,
nothing else in it: `docs(jarvis): <what became true, in a few words>`.

Nothing to change: no commit. That is a full and common answer.

Done when `git show --stat HEAD` lists only foundation files, or there is no commit and you can say
why in one line.

## Handing back

`Proof`: the commit (`<hash> docs(jarvis): …`) and one line per change — piece, what, from where
(`Choice:`, file:line, review) — or « Nothing changed » and why. `Learned`: each proposed ticket
(a gap, a check), and « Revision: <piece> — <why> » when a setup in revision is needed.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "I'll note what the ticket built, it helps the next agent" | The code says it. Write only what must hold, and why. |
| "Every ticket teaches something, I'll add a lesson" | A lesson found by doing is the memory's, not a piece's. |
| "Nothing changed, I'll add something to show I worked" | "Nothing changed" is the answer most tickets deserve. |
