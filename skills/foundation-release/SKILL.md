---
name: foundation-release
description: Use when a project's release piece (`.jarvis/release.md`, how each part reaches production) is missing, silent on a part being shipped, or wrong — a project coming into Jarvis, or a release that found no way to ship.
---

# The release piece

How each part reaches production, in what order, and how a release knows it's live. The shape is
`release.md` next to this file; `foundation` holds the rules every piece follows. Shipping is
`release`'s job; this skill writes the way it ships.

## 1. Read what the repo shows

Per part: what triggers production (a CI workflow and its trigger, a tag, a store pipeline, a
hosting CLI, a store console), the steps those files run, where the version lives, and how releases
went before (`git log`, tags, commit messages that say « applied », « deployed »). Each step you
write carries where you read it.

**Several repositories** (the project's `repos`): each secondary gets its own section — what in it
reaches production, and how a release involves it: by itself (a CI of the primary updates it, a
release only checks it went through), or by hand (a PR there to merge, before or after the primary,
and why). Jarvis tracks one repository per ticket and per release; this section is how the rest
follows.

## 2. Ask what the files don't show

What happens by hand leaves no file. Ask, in rounds (`foundation`, « How you ask »):

- what goes without them and what waits for their yes: how a ticket reaches the main branch, each
  environment (staging, production), a release in the middle of a mission to unblock the next
  ticket, the last one;
- the order across parts, and why (what provides ships before what consumes);
- what must already be live before the person tests a ticket, given the environments
  (`guardrails.md`);
- how a removal is shipped while installed versions still use it (a column, a route, a field);
- who presses what by hand (a store's production button, a migration applied with which tool, traced
  where), and when a part counts as live;
- the version: where it lives, who bumps it, by what rule.

## 3. Unknown is not guessed

A step nobody confirmed and no file shows is « À compléter: to confirm at the first release », never
a plausible command. `release` stops on it and asks; what it learns comes back here.

## Done when

Every part has its trigger, its steps, its check that it's live, its version, and whether it goes
alone or waits for the person's yes, each from a file,
the history or the person; the order across parts and the « before a test » line are written or
« À compléter ».

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "No CI for it, so they surely run `deploy` by hand" | Surely is a guess. Ask who runs what, with which tool. |
| "Patch for a fix, minor for a feature: the usual" | The usual isn't theirs until they say so. Ask the version rule. |
| "The order is obvious: database, API, back-office, app" | Write it with its why, from them; « obvious » is where releases break. |
| "Testing will happen after the release" | With one environment, part of it ships before the test. Ask what must be live first. |
