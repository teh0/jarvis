---
name: foundation-update
description: At the end of a ticket, once review accepted it, bring the project's foundation (`.jarvis/`) in line with what the ticket changed — a new part or command, a rule that became true, a rare lesson — as one `docs(jarvis)` commit that ships in the ticket's PR. Use after review, in the ticket's worktree. Says "nothing" when nothing changed.
---

# Update the foundation after a ticket

One job: the foundation must still be true once this ticket's PR is merged. You read what the
ticket changed and propose the smallest edit to `.jarvis/` that keeps it true, as **one commit on
the ticket's branch**, so it ships and gets reviewed with the code. Most tickets change nothing in
the foundation; then you say so and stop.

## What you don't do

- **You don't describe the code.** No stack, no file list, no "the app now has a settings screen".
  Any agent reads that in the repo. A foundation line says what must be, and why.
- **You don't rewrite a piece.** You add or change a few lines. A piece that doesn't exist yet
  (most of them, after a setup: decision 022) you **create**, with only what this ticket proved —
  three lines are a fine first `guardrails.md` or `architecture.md`, in the shape of `foundation`'s template. A piece that no longer fits (the
  product pivots, the architecture is replaced) is `foundation`'s job: recommend `setup <piece>` and stop.
- **You don't touch the code**, the tests, or anything outside `.jarvis/`, `AGENTS.md` and
  `CLAUDE.md`. A gap between the foundation and existing code becomes a proposed ticket.
- **You don't push, merge or open the PR.** Jarvis does. You commit on the branch you're on.
- **You don't invent a rule.** Every line you add comes from the diff, a `Choice:` line, the
  review, or the plan. If you can't point to where it came from, it doesn't go in.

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
| Added a folder that runs on its own, or changed how one installs, runs or is checked | `jarvis.yaml`: the part, or its `install` / `run` / `verify` / `url` / `needs` |
| Named a concept of the domain that `glossary.md` lacks, or split a domain | `glossary.md`: the term with its meaning and what to avoid; a new domain with where it lives |
| Made a structural choice future code must follow (a `Choice:` line, a new pattern the review held) | `architecture.md`: one rule, with its why |
| Met something that could hurt production or other people's work | `guardrails.md`: "Never…" or "Only…", with its why |
| Changed the test account, the way to sign in, or the way to ship | `sign-in.md`, `release.md` |
| Changed who the product is for, or what it deliberately doesn't do | `product.md`, one line; more than that is `setup product` |
| Cost a step a long detour that one written line would have saved | a **lesson**: one line in the piece it corrects. Rare by principle: at most one per ticket, usually none |
| Made a written line false | that line, corrected or removed |

**The first `architecture.md`** (decision 022: no longer written at the setup) starts with the
model domain — how one domain is filed, taken from the repo. If the code has its own coherent
logic (filed by type everywhere, say), keep it: one imperfect architecture followed everywhere
beats two mixed. If it has none, write a **target** model domain from the studio's heading and the
stack, marked as the target; new code follows it, existing code stays put, and you propose one
ticket per domain to file.

A rule that matters and can be checked (a lint rule, a test, a CI step) is better checked than
written: write the rule, and propose a ticket for the check.

Never copy into `.jarvis/` what is already said elsewhere in it, or in `AGENTS.md`. No secret,
ever: say where to find it.

## 3. Prove the commands

A command you add or change in `jarvis.yaml` runs once before you commit it. If Jarvis gave you a
tool to run it, use it. After it, `git status`: a file the command rewrote is reverted, not
committed. A command that fails isn't written; say so in the hand-back.

## 4. Commit

Everything in **one** commit on the ticket's branch:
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
Relaunch: setup <piece> — <why> | none
```

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "I'll note what the ticket built, it helps the next agent" | The code says it. Write only what must hold, and why. |
| "Every ticket teaches something, I'll add a lesson" | A lesson is rare. No detour, no lesson. |
| "This piece is outdated, I'll rewrite it while I'm here" | That's `setup <piece>`. Recommend it. |
| "The old code breaks this new rule, I'll fix it" | You don't touch code. Propose a ticket. |
| "Nothing changed, I'll add something to show I worked" | "Nothing changed" is the answer most tickets deserve. |
| "The new `verify` looks right" | Run it. A command never run is a guess. |
