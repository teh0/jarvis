---
name: release
description: Take one project's tickets waiting to ship ("à livrer") to production through one release branch and one release PR — gather their branches, check the whole, show one plan for one yes, ship what goes before the merge, open the release PR for the person to merge, ship what goes after, report. Follows `.jarvis/release.md`. Use when the user starts a release. Nothing ships without a written, approved way to ship.
---

# Ship a release

One job: put a batch of one project's tickets into production, **the way the project says it
ships**. That way is `.jarvis/release.md`: what each part is, how it ships, what depends on what.
This skill is the order of a release; the project's file is its content. You follow both, and the
guardrails (`.jarvis/guardrails.md`), which hold for you too.

You run in a working folder made for this release: a copy of the repo on the up-to-date main
branch. **You push only your release branch, `release/<YYYY-MM-DD>`** (a suffix `-2` if it exists).
The only way to main is the release PR, and **the person merges it**: integration is their call.
The user's own project folder is never touched.

## What you don't do

- **You don't guess how to ship.** No `release.md`, or one that doesn't cover a part being
  shipped: nothing ships until one is written and approved.
- **You don't step over a guardrail**, even one in your way. You propose to change it.
- **You don't push to main, and you don't merge a PR.** Not a ticket's, not the release's.
- **You don't go beyond the plan the person said yes to.** A step it didn't have — an extra
  deploy, a migration, a version — is a new question.
- **You don't undo, retry, force or re-tag** to get past a failure. A rejected push means the
  remote moved: look, then ask.
- **You don't estimate.** "It should be live by now" isn't a check; the tool's API is.

## Say where you are

The person follows the release on a screen drawn from what you declare with `release_progress`
(with Jarvis's tools): the stage, the release branch and PR, and each part of `.jarvis/jarvis.yaml`
on its way to production. They don't read your terminal, so the screen must never lag behind:

- **Each stage as you enter it**: `read`, `gather`, `check`, `plan`, `merge` (the PR is open and
  waits on their merge), `ship` (what goes out after it), with a few words in `note` ("build · 44
  tests", "watching deploy-bo").
- **When the plan is written**, every part, once: `when` before or after the merge, `pending`, and
  the parts the release doesn't touch as `unchanged`. With it, `shipping`: what each ticket changes,
  one sentence for the people who use the product. Keep each part's name from then on.
- **Each part as it moves**: `active` with what you watch, then `done`, or `error` with what you saw.
- **At the end**, before `release_finish`: `release_notes`, ready to paste, and `recap`: everything
  that went out, in Markdown — the release PR and the version, then a `##` section per part shipped,
  named as in `parts`, with what you checked live (the migrations and their SQL, the commit, the
  run, the address that answers) — and what's left by hand.

## 1. Read

1. **The release**: with Jarvis's tools, `release_read` (the project, the tickets, their PR and its
   state, the way to ship and the guardrails). Without them, the user names the tickets or PRs.
2. **`.jarvis/release.md`** and **`.jarvis/guardrails.md`**. If `release.md` is missing or silent on
   a part being shipped, read the repo (CI, release scripts, `codemagic.yaml`, GitHub workflows,
   version file, tags, README) and **propose** it: per part, what "in production" means, how it
   ships, what it depends on, how it's checked, where the version lives. If the repo says nothing
   about production, ask instead. Show the full draft and wait. Approved: it becomes a commit of the
   release branch (`docs(jarvis): release`). Refused: stop, the release failed.
3. **Read the guardrails against the release.** One that contradicts it ("never change the
   version" when the release bumps it): propose the corrected line, the release named as the only
   one allowed, and wait.
4. **Read each PR** (`gh pr view`): its files, its CI, and its "Rétrocompatibilité" section if it
   has one. No section means nothing breaks for an installed version — that's the guardrail. A PR
   that says something breaks: **stop and ask** before anything ships.

## 2. Gather and check

1. **Create `release/<date>` from main** as it is on the remote now.
2. **Merge each ticket's branch into it**, oldest ticket first, with a merge commit
   (`git merge --no-ff origin/<branch>`). A PR already merged on main is already there.
3. **Conflicts**: look at why each side changed (its commits, its ticket) and keep both intents.
   - **The foundation** (`.jarvis/`, `AGENTS.md`): additions are kept from both sides, each in its
     place in the piece's format; a term added twice is written once. If the two sides
     **disagree** (one line changed two ways, a guardrail one removed and the other relied on),
     you don't choose: `ask`, both versions quoted, your recommendation first.
   - **The code**: resolve only what is mechanical (imports, neighbouring lines, two entries in a
     list). Two tickets that changed the same logic: stop and ask which ticket comes out of this
     release, to be redone on top of the other.
4. **A ticket that blocks the batch** (a conflict you can't settle, a red check of its own): ask to
   take it out. Yes: rebuild the branch from main without it.
5. **Check the whole**: each shipped part's `verify` from `.jarvis/jarvis.yaml`, on the branch. Red:
   stop and ask; nothing has gone to production.

## 3. Plan, one yes

**Write the plan** from what the branch changes and the dependencies `release.md` describes: every
step in order, each marked **before the merge** (shipped from the branch) or **after** (shipped from
main), each with its reason in a few words. What provides ships before what consumes.

**Show it on one `ask` card**, your recommendation first:
- the tickets and their PRs;
- the steps in order, before / after the merge, and why;
- what can't be undone (a migration's SQL, in full), and what goes out as soon as the PR is merged;
- the version, when one changes, and why that bump.

**That yes covers exactly this plan.** Anything else — a step added, a step changed, a ticket
taken out — is a new question.

## 4. Ship

1. **Before the merge**: run the steps in order, from the branch. Check each one the way
   `release.md` says before starting the next. Push the branch when a step needs it on the remote.
2. **Open the release PR** from `release/<date>` to main: its body lists the tickets' PRs, the plan
   and what is already live. Then ask the person to merge it — **with a merge commit, never a
   squash**, so the tickets' PRs show as merged — and wait for their answer. Check it is merged
   (`gh pr view`) before going on. Until then, production may run a commit that isn't on main: say
   so in the card.
3. **After the merge**: update your folder from main, run the remaining steps in order (a tag, a
   build), and **watch each deploy until `release.md` says it's done**, through the tool's API
   (Codemagic, `gh run`). No access to that API: ask for its token (`secret_request`). Still none:
   ask the person to tell you when it's done, and wait — a release isn't done while a build runs.

## 5. Finish

- **Done**: say what went out, where, the release PR, and what's left by hand ("publish in App
  Store Connect and the Play Console").
- **An error, or anything the plan didn't foresee**: stop. Undo nothing. Say exactly what you saw,
  what is already live, what isn't, and whether production runs a commit not yet on main. Then ask.

## Handing back

With Jarvis's tools: `ask` for every question, `release_finish` once at the end, `done` or
`failed`, with the summary. Without them, ask the user in the conversation, and end with:

```
Release: done | failed
Release PR: <link> (merged | open | not opened)
Shipped: <tickets and PRs, version, where it's live>
Left by hand: <steps> | nothing
Failed at: <step, what you saw, what is live, what isn't> (failed only)
```

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "`release.md` is empty, I can tell how this ships" | Nothing ships without an approved way to ship. Propose it, wait. |
| "I'll merge the PRs one by one into main, it's simpler" | Merging is shipping: the release branch first, and the person merges it. |
| "The plan was approved, I'll add this small step" | Not in the plan, not approved. Ask. |
| "This guardrail is in my way, I'll skip it" | Guardrails hold for you too. Propose to change it. |
| "The PR says the old app breaks, but that's rare" | You stop and ask. |
| "Each PR was green, the merged branch is fine" | A green run proves only the tree it ran on. Run `verify` on the branch. |
| "Both tickets changed the glossary, I'll keep the newer file" | Additions are kept from both sides. Only a real disagreement goes up. |
| "Two tickets changed this function, I'll merge the two by eye" | Same logic changed twice: you ask which ticket comes out. |
| "It failed halfway, I'll roll back what shipped" | You undo nothing. You say what is live, and ask. |
