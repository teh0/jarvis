---
name: release
description: Use when one or more built and tested tickets are to be shipped the way their project ships.
---

# Ship

Do what the brain asked for the tickets it gave you, **the way the project ships**: **integrate**
them (each reaches the branch `release.md` names: `main`, or the mission's branch), or **ship**
what is integrated (to production). `.jarvis/release.md`
says what each part is, how it ships, in what order, how a ticket reaches the main branch, and which
steps can't be undone; `.jarvis/guardrails.md` holds too. This skill holds only what every release
keeps.

## What every release keeps

- **No way written, nothing ships.** `release.md` missing, or silent on a part you'd ship: that part
  doesn't go. Hand back `asks`: it must be written first (`jarvis:foundation-release`).
- **Its way, to the letter.** Nothing outside what it describes ships; no step is added, skipped or
  reordered. Where it's silent on how a ticket reaches main, nothing is merged: hand back `asks`.
- **A one-way door is the person's.** Before a step `release.md` or the guardrails name as one
  (production, a store, a migration on real data), stop and hand back `asks`: what would go out —
  the tickets, the version, a migration's SQL in full — and the proof it's ready. Sent again with
  their yes quoted: cross it. Everything before that door you do alone.
- **Nothing forced past a failure.** No blind retry, no `--force`, no re-tag, nothing undone that
  already shipped. Say what is live and what isn't, and hand back `failed`.
- **Live means checked.** « It should be live » isn't a check: the one `release.md` gives is (an
  address that answers, the build's status through the tool's API). A key a step needs that the
  project's `.env` holds, the command loads (the studio's guardrails: that isn't reading it); missing:
  `secret_request`, else `asks`.

## 1. Read

The tickets you were given (their ids, `ticket_read` each; their branches; their plan's « Once it
ships » checks and what each left « for the release »), then
`release.md` and `guardrails.md`. What ships is the branch, not the list: `git log` shows what it
holds; a ticket's code that is there goes out too, say so.

Then declare its tracks with `release_stages`, as `release.md` writes them: each part, its stages in
order, each with who lets it go; nothing it doesn't write.

Done when the tracks are declared, or `release.md` is missing (nothing to declare: `asks`).

## 2. Gather and check

Bring the tickets together as `release.md` says, oldest first, `git merge --no-ff`. A conflict on
the foundation (`.jarvis/`, `AGENTS.md`): keep both sides' additions, each in its place. On the code,
only what's mechanical (imports, neighbouring lines); the same logic changed twice is `failed`, with
both tickets named. Then run each shipped part's checks here, on what you gathered: a green run on a
ticket's branch proves only that branch. Red: undo the gathering as `release.md` says (by default
`git merge --abort`, or `git reset --hard ORIG_HEAD` for your own merge commit), hand back `failed`
with the output. Nothing has gone out.

## 3. Ship

Only when asked to ship. Each step in `release.md`'s order, each checked before the next; stop at the first one-way door.
The plan's « Once it ships » checks are run where each belongs (staging after staging, production
after production), each with its output in your hand-back: a check that fails is a `failed`, nothing
goes further.

Record every shipment as it moves (`release_record`): its tickets by id, the ref it ships, its
`links` as you get them — the PRs it carries, the CI run that checked it, the deployment or build it
produced, the release page — each address exactly as a tool printed it, then its end, `done` with
the check you ran as proof. A door is recorded too, before the `asks` (« The person »
in `step`). A redo after a failure is a new shipment whose `retries` names the failed one.

## Handing back

The `step` hand-back, its proof being what you checked live, then:

```
Shipped: <tickets, version, where it's live> | nothing
Waits on the person: <the one-way door, what goes out> | nothing
Left by hand: <steps> | nothing
```
