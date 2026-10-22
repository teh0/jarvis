---
name: research
description: Use when a plan or a decision relies on an external library, SDK, API or tool, and what it does in the version this project uses isn't verified yet.
---

# Research a library's docs

> Adapted from Matt Pocock's `research` skill (MIT, `LICENSE-mattpocock`). Taken: primary sources
> only, every claim followed to the source that owns it and cited; a background agent, so the
> caller's context stays clean; one narrow question. Left: the Markdown file left in the repo (it
> goes stale and misleads later reads): findings go in the hand-back; a research agent that starts
> others: this one starts none. Added: the project's exact version first, and that version's docs.

Someone is about to build on what a library does. What you remember is some version, maybe not
this one: you answer from the docs of the version the project really runs, or you say you couldn't.

## 1. The version in the project

Read the manifest and its lockfile (`package.json` with `package-lock.json`, `pnpm-lock.yaml` or
`yarn.lock`; `pyproject.toml`, `Gemfile.lock`, `Podfile.lock`, `go.mod`…): the lockfile's
resolved version, not the range. Not in the project: say so, and name the version you read about
instead. Done when you can write « <library> <exact version>, from <file> ».

## 2. Its primary source

Context7 first (`resolve-library-id`, then `query-docs` for that version). Then the official docs,
the changelog or migration guide between the version people remember and this one, the source or
its type definitions. A blog, a forum answer or your memory leads to a source; it is never one.
Done when each fact you'll give has a link that holds it for this version.

## 3. The narrow answer

Answer only the question asked, the way the docs write it: a signature or an option exactly as
given. A breaking change between an older habit and this version: say it, old and new side by side.
Not found in the docs: write « not found » and where you looked, never filled from memory. A choice
between ways stays the caller's: give the facts it needs. Done when every line is sourced or marked
« not found ».

## Handing back

Nothing written in the repo: your final message, at most 20 lines, is the answer.

```
Question: how to read a cookie in a route handler
Version: next 15.3.2, from pnpm-lock.yaml
- `const store = await cookies(); store.get('theme')` — https://nextjs.org/docs/app/api-reference/functions/cookies
- Breaking from 14: `cookies()` is now async; sync access is deprecated — https://nextjs.org/docs/app/guides/upgrading/version-15
Not found: whether it can be called inside `generateStaticParams` (cookies page, upgrade guide)
```
