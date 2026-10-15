---
name: foundation-guardrails
description: Use when a project's guardrails piece (`.jarvis/guardrails.md`, what no agent does because it would hurt production, real users' data or other people's work) needs writing — a project coming into Jarvis, a piece « À compléter », or a new way to reach production.
---

# The guardrails piece

What no agent does on this project, the one that releases included: each line the rule, then what
breaks and for whom, then where it comes from. The shape is `guardrails.md` next to this file;
`foundation` holds the rules every piece follows. The studio's own guardrails already hold for every
project (they are in every session's role): write only what is this project's.

## 1. Map where a command lands

Start with the one line every session needs most: **which environment each kind of command reaches
by default.** Read where the config points — env files and their examples, compiled-in constants,
`.firebaserc`, Supabase or other project ids, `.mcp.json` servers and whether they can write. When
there is a single environment, say so first, plainly: then a plain `run` already writes real data.

Then every path that writes outside the branch, each with what it touches:

- deploys: CI workflows and their triggers (a push to `main`, a tag), store pipelines, hosting CLIs;
- data: migrations and how they're applied, held ones (`.hold`), scripts that write, their flags;
- messages: notifications, emails, anything that reaches a real person;
- versions and identifiers the stores or the release read;
- files that are workarounds keeping a build alive (native settings, pinned tools).

## 2. Ask what only the person knows

The config shows the doors, not the decisions. Ask, in rounds (`foundation`, « How you ask »):

- what is watched and must not grow without a yes (an AI cost, a paid service, a quota);
- what is theirs to decide, never a ticket's (pricing, naming, the paywall, new dependencies);
- the one-way doors of this domain (a version whose bump breaks existing data);
- how a schema change must travel (applied how, traced where, never mixed with what);
- what has hurt before, and should never happen again.

## 3. A safe way is written only once proven

A line that offers a safe way (a dry run, a test account, an emulator, a sandbox) writes it only
when you ran it or the person confirmed it. Their word is enough, their name the source; only a file
that contradicts it (the emulator's code still reaches production) turns it into a question.
Otherwise the line says what not to do, and the safe way is « À compléter ».

## Done when

Every writing path found has its line, or is named harmless in your report; the default target of
commands is the first line; every question was asked; each line ends with its source
(`_(file, or the person, date)_`). Committed alone, `docs(jarvis): guardrails`.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "I've listed each dangerous command" | Say first where every command lands. One environment means `run` writes real data. |
| "The config shows everything" | It shows the doors. What's watched and what's theirs to decide, only they know. |
| "They'll test on the emulator, I'll write that" | A safe way nobody ran is a trap. Write it once proven, or « À compléter ». |
| "They say it's safe, but I couldn't check it myself" | Their word is the proof. Write it, theirs as the source; ask only if a file says otherwise. |
| "The rule is obvious, no need for its source" | A rule without its source can't be questioned later. Name it. |
