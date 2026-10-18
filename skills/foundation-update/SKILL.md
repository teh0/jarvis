---
name: foundation-update
description: Use when review has accepted a ticket and what it changed may concern the project's foundation (`.jarvis/`): a rule that became true, a decision the ticket took, a written line it made false.
---

# Update the foundation after a ticket

One job: the foundation must still be true once this ticket's PR is merged. You read what the
ticket changed and propose the smallest edit to `.jarvis/` that keeps it true, as **one commit on
the ticket's branch**, so it ships and gets reviewed with the code. Most tickets change nothing in
the foundation; then you say so and stop.

## Your bounds

- **A line says what must be, and why.** The stack, the files, "the app now has a settings screen":
  any agent reads those in the repo.
- **You add or change a few lines.** A piece that doesn't exist yet (several, after a setup) you
  **create** with its skill (`jarvis:foundation-guardrails`, `jarvis:foundation-architecture`), from
  only what this ticket proved: three lines are a fine first piece. A piece that no longer fits (the
  product pivots, the architecture is replaced) is `foundation`'s job: recommend a setup in revision
  (`setup_open`) and stop.
- **You edit only `.jarvis/`, `AGENTS.md` and `CLAUDE.md`**, and commit on the branch you're on;
  Jarvis pushes and opens the PR. A gap between the foundation and existing code becomes a proposed
  ticket.
- **Every line comes from somewhere you can point to**: the diff, a `Choice:` line, the review, or
  the plan.

## 1. Read

- The ticket whole: the request, the plan ("Done when", "Out of scope"), every `Choice:` line,
  `implement`'s hand-back and the review's verdict.
- The range: `git merge-base HEAD <main branch>` is the base; `git log --oneline <base>..HEAD`,
  `git diff --stat <base>...HEAD`, then `git diff <base>...HEAD`.
- `.jarvis/` whole, and `AGENTS.md`. You need to know what the foundation already says before
  saying it again.

## 2. Look for what the foundation now lacks

Go down this list. Each hit needs evidence from step 1.

| What the ticket did | What changes, where |
|---|---|
| Added a repo to the project, or a mockup | `jarvis.yaml`: `repos`, `figma` |
| Named a concept of the domain that `glossary.md` lacks, or split a domain | `glossary.md`: the term with its meaning and what to avoid; a new domain with where it lives |
| Made a structural choice future code must follow (a `Choice:` line, a new pattern the review held) | one rule, with its why, where it applies: the part's `AGENTS.md`, or `architecture.md` when it spans parts; a new part file gets its line in `architecture.md`'s map |
| Met something that could hurt production or other people's work | `guardrails.md`: "Never…" or "Only…", with its why |
| Changed the test account, the way to sign in, or the way to ship | `sign-in.md` (`jarvis:foundation-sign-in`), `release.md` (`jarvis:foundation-release`) |
| Changed who the product is for, or what it deliberately doesn't do | `product.md`, one line; more than that is a setup in revision |
| Cost a step a long detour that one written line would have saved | not the foundation: the memory (`jarvis:memory`), if the session didn't already write it there |
| Made a written line false | that line, rewritten to say what is true now — an exception to a rule goes into the rule's own line, never in a line of its own — or removed |

A rule that matters and can be checked (a lint rule, a test, a CI step) is better checked than
written: write the rule, and propose a ticket for the check.

Never copy into `.jarvis/` what is already said elsewhere in it, or in `AGENTS.md`.

## 3. Commit

Before committing, read each piece you touched whole: no line contradicts another (« every part
deploys from `main` » above « the web part deploys on a tag » is one false line). Then everything in **one** commit on the
ticket's branch:
`docs(jarvis): <what became true, in a few words>`. Nothing else in that commit.

Nothing to change: no commit. That is a full and common answer.

## Handing back

Inside a ticket session, write the result in the ticket with `ticket_write`. Otherwise add to
the ticket, in the ticket's language, and end with the same as your final message:

```
## Foundation
Commit: <hash> docs(jarvis): … | none
Changes: <one line per change: piece — what — from where (Choice, file:line, review)> | Nothing changed: <one line why>
Proposed tickets: <each gap or check worth a ticket, one line> | none
Revision: <piece> — <why> | none
```

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "I'll note what the ticket built, it helps the next agent" | The code says it. Write only what must hold, and why. |
| "Every ticket teaches something, I'll add a lesson" | A lesson found by doing is the memory's, not a piece's. |
| "This piece is outdated, I'll rewrite it while I'm here" | That's a setup in revision. Recommend it. |
| "The old code breaks this new rule, I'll fix it" | You don't touch code. Propose a ticket. |
| "Nothing changed, I'll add something to show I worked" | "Nothing changed" is the answer most tickets deserve. |
