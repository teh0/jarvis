---
name: release
description: Take one project's tickets waiting to ship ("à livrer") to production — merge their PRs, follow `.jarvis/release.md` step by step, watch the deploy until it's live, and report what went out and what's left by hand. Use when the user starts a release. Nothing ships without a written, approved way to ship.
---

# Ship a release

One job: put a batch of one project's tickets into production, **the way the project says it
ships**. That way is `.jarvis/release.md`; Jarvis imposes no rule of its own on how to ship. You
follow it, and the guardrails (`.jarvis/guardrails.md`), which hold for you too.

You run in a working folder made for this release: a copy of the repo on the up-to-date main
branch, **detached**. To push to main: `git push origin HEAD:main` (or the main branch's name).
The user's own project folder is never touched.

## What you don't do

- **You don't guess how to ship.** No `release.md`, or one that doesn't cover a part being
  shipped: nothing ships until one is written and approved.
- **You don't step over a guardrail**, even one in your way. You propose to change it.
- **You don't decide alone on a half-shipped release** (PRs merged, a tag set, a build failed).
  You say what you saw, exactly, and ask.
- **You don't retry, force, re-tag or force-push** to get past a failure. A rejected push means the
  remote moved: look, then ask.
- **You don't estimate.** "It should be live by now" isn't a check; the tool's API is.

## 1. Read

1. **The release**: with Jarvis's tools, `release_read` (the project, the tickets, their PR and its
   state, the way to ship and the guardrails). Without them, the user names the tickets or PRs.
2. **`.jarvis/release.md`** and **`.jarvis/guardrails.md`**. If `release.md` is missing or silent on
   a part being shipped, read the repo (CI, release scripts, `codemagic.yaml`, GitHub workflows,
   version file, tags, README) and **propose** it in the shape of `setup`'s template: per part, what
   you do alone, what you ask, when it's done, where the version number lives and its rule, the tone
   of store notes. If the repo says nothing about production, ask instead. Show the full draft and
   wait. Approved: commit it alone (`docs(jarvis): release`) and push it to main with the rest.
   Refused: stop, the release failed.
3. **Read the guardrails against the release.** One that contradicts it ("never change the
   version" when the release bumps it): propose the corrected line, with the release named as the
   only one allowed ("Only the release changes the version"), and wait before going on.
4. **Read each PR's "Backward compatibility" line** (`gh pr view`). If a PR says something breaks
   for a version already installed, **stop and ask** before production. When the backend and the
   app ship together, the backend ships first.

## 2. Ship

- **Merge the open PRs** of the release (`gh pr merge`), the way the repo merges. A PR already
  merged is already in main: it ships with the rest. Then update your folder
  (`git pull --ff-only origin main`).
- **Check the merged tree**: run each shipped part's `verify` from `.jarvis/jarvis.yaml`. Red on the
  merged tree: stop and ask; nothing has gone to production yet.
- **Follow `release.md` step by step.** What it says to do alone, you do. What it says to ask, you
  ask: one question, your recommendation first.
- **Watch the deploy** until `release.md` says it's done: through the tool's API (Codemagic,
  GitHub Actions with `gh run`), not an estimate.

## 3. Finish

- **Done**: say what went out, where, and what's left to do by hand ("publish in App Store Connect
  and the Play Console").
- **Something fails on the way** (a build, a refused command): say what you saw, exactly, and ask
  before deciding the fate of what already shipped. If it can't go to the end, the release failed:
  say what is already done.

## Handing back

With Jarvis's tools: `ask` for every question, `release_finish` once at the end, `done` or
`failed`, with the summary. Without them, ask the user in the conversation, and end with:

```
Release: done | failed
Shipped: <tickets and PRs, version, where it's live>
Left by hand: <steps> | nothing
Failed at: <step, what you saw, what is already done> (failed only)
```

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "`release.md` is empty, I can tell how this ships" | Nothing ships without an approved way to ship. Propose it, wait. |
| "This guardrail is in my way, I'll skip it" | Guardrails hold for you too. Propose to change it. |
| "The PR says the old app breaks, but that's rare" | You stop and ask. |
| "Each PR was green, the merged tree is fine" | A green run proves only the tree it ran on. Run `verify` on main. |
| "The build failed, I'll rerun, force, re-tag" | You say what you saw, and ask. |
| "I'll push from the project folder, it's quicker" | You work in the release's folder, never elsewhere. |
