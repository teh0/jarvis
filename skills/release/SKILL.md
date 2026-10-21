---
name: release
description: Use when the person starts a release: one project's tickets waiting to ship ("à livrer") go to production.
---

# Ship a release

Put a batch of one project's tickets into production **the way the project ships**:
`.jarvis/release.md` says what each part is, how it ships, in what order, and how the tickets reach
the main branch. This skill holds what every release keeps; the project's file holds the rest.
`.jarvis/guardrails.md` holds for you too.

You work in a folder made for this release, on the up-to-date main branch. The person's own folder
is never touched.

**The rules every release keeps:**
- **No way to ship, nothing ships.** `release.md` missing, or silent on a part being shipped: write
  it with **REQUIRED:** `jarvis:foundation-release`, show the draft, wait. Approved, it's a commit
  (`docs(jarvis): release`); refused, the release failed.
- **Integration is the person's.** You never push to main nor merge a PR: the tickets reach main the
  way `release.md` says. It says nothing: a branch `release/<YYYY-MM-DD>` with the tickets' branches
  merged in, one release PR, which the person merges — with a merge commit, never a squash.
- **One yes, on one plan.** Nothing outside it ships: a step added or changed is a new question.
- **A guardrail in the way** is proposed for change, never stepped over.
- **Nothing is undone, retried, forced or re-tagged** to get past a failure. A rejected push means
  the remote moved: look, then ask.
- **No estimate**: « it should be live » isn't a check; the tool's API is.

## Show where you are

The person follows the release on a screen drawn from `release_progress`, never from your
terminal. Keep it ahead of them:

- **Your stages**, declared once you've read `release.md`: a word or two each, in their language,
  in the order this project ships (« Lire », « Plan validé », « Migrations », « Fusion », « Stores »).
  Each one as you enter it, with a few words in `note`.
- **The path**, declared with the plan: the code's way from the tickets to production, point by
  point, as `release.md` ships it — the release branch then its PR, or main then a tag. A point
  waiting on the person (a PR to merge) is `waiting`, with its `url`.
- **Every part of the project, once, with the plan**: each from the point it ships from, `pending`;
  the parts the release doesn't touch, `unchanged`. Then each as it moves: `active` with what you
  watch, `done`, or `error` with what you saw. One short line each.
- **`shipping`**: what each ticket changes, one sentence for the people who use the product.
- **At the end**, before `release_finish`: `release_notes`, ready to paste, and `recap` — everything
  that went out, in Markdown: a `##` section per part shipped, named as in `parts`, with what you
  checked live (the migrations and their SQL, the commit, the run, the address that answers), and
  what's left by hand.

## 1. Read

The release (`release_read`: the tickets, their PRs, what each ticket's session left « for the
release », the way to ship, the guardrails), then `release.md` and `guardrails.md`. A ticket's note
goes into your plan and its card: what goes first, a migration, a secret to set, what can't be undone.
The tickets are the ones the person picked; the others stay out, their PRs untouched. Yet what ships
is the branch: read what it holds (`git log`) and the board (`board_read`: what waits on what). A
ticket left out whose code is already on it goes out too: say so. On your first card, say whether it can go now or had better wait, and why,
your recommendation first. A guardrail that contradicts the release (« never change the
version » when it bumps one): propose the corrected line, this release named as allowed, and wait.
Each PR (`gh pr view`): its files, its CI, its « Rétrocompatibilité » section. One that says an
installed version breaks: stop and ask before anything ships.

## 2. Gather and check

Bring the tickets together the way `release.md` says (by default, the release branch: each ticket's
branch merged in, oldest first, `git merge --no-ff`); a ticket's PR still open is merged the way it
says — by the person when it's theirs (ask, its link). Conflicts: keep both intents.
- **The foundation** (`.jarvis/`, `AGENTS.md`): additions from both sides, each in its place; a real
  disagreement goes to the person, both versions quoted, your recommendation first.
- **The code**: only what's mechanical (imports, neighbouring lines). The same logic changed by two
  tickets: ask which one leaves this release, to be redone on top.

A ticket that blocks the batch: ask to take it out. Then each shipped part's checks, as its CI runs
them, on what you gathered. Red: stop and ask; nothing has gone out.

## 3. Plan, one yes

Every step in order, each with where it ships from and why there; what provides before what
consumes, as `release.md` orders it. On one `ask` card, your recommendation first: the tickets and
their PRs, the steps, what can't be undone (a migration's SQL, in full), what goes out the moment
the person integrates, and the version with why that bump.

## 4. Ship

Each step in order, each checked the way `release.md` says before the next. When the person must
integrate (a PR to merge): open it with the tickets, the plan and what is already live, ask them,
and check it is done (`gh pr view`) before going on; until then, say whether production runs a
commit not on main. Watch each deploy until `release.md` says it's done, through the tool's API
(Codemagic, `gh run`); no access: `secret_request`, else ask the person to tell you, and wait.

## 5. Finish

**Done**: what went out, where, and what's left by hand (« publish in App Store Connect »). **An
error, or anything the plan didn't foresee**: stop, undo nothing, say what you saw, what is live,
what isn't, whether production runs a commit not on main; then ask.

## Handing back

With Jarvis's tools: `ask` for every question, `release_finish` once, `done` or `failed`, with the
summary. Without them, ask in the conversation, and end with:

```
Release: done | failed
Integration: <the release PR, merged | open | not opened; or how release.md integrates>
Shipped: <tickets and PRs, version, where it's live>
Left by hand: <steps> | nothing
Failed at: <step, what you saw, what is live, what isn't> (failed only)
```

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "`release.md` is empty, I can tell how this ships" | Nothing ships without an approved way. Propose it, wait. |
| "The usual way is a release branch and a PR" | Only when `release.md` says nothing. Its way first. |
| "The plan was approved, I'll add this small step" | Not in the plan, not approved. Ask. |
| "The drawing can wait until things move" | They follow the screen, not you. Stages and path with the plan, every part once. |
| "Each PR was green, the gathered code is fine" | A green run proves only the tree it ran on. Run the checks here. |
| "Two tickets changed this function, I'll merge them by eye" | Same logic changed twice: ask which one leaves. |
| "It failed halfway, I'll roll back what shipped" | Undo nothing. Say what is live, and ask. |
