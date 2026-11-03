---
name: foundation-local
description: "Use when a project's local piece (`.jarvis/local.md`, how it runs and is tested on a developer's machine) is missing or wrong — a project coming into Jarvis that has a server, a database, a hosted data service or parts that talk over the network, or a local setup that reached production."
metadata:
  kind: step
---

# The local piece

How the whole project runs on a developer's machine, and what its tests run against — so a session
can run, test and reset it without ever touching production. The shape is `local.md` next to this
file; `foundation` holds the rules every piece follows. The skill names no technology: the project's
piece names its own, read in its stack's official docs of the day.

## What holds, whatever the stack

1. **One command at the root** for each of: install, run everything (services, then every part),
   test, reset. Never « go into each folder ».
2. **The same engine as production**, run locally: the stack's own local tooling when it has one,
   else containers declared at the root. Never a lighter stand-in « for the tests ».
3. **Local can't reach production**: an identity (a local address, a project id) that proves it,
   written in the piece; a command whose target is production is never the local way.
4. **Fictive data**: a seed with a test account per role, reloaded by reset; never a copy of real data.
5. **Each level of tests says what it runs against**: unit with nothing, integration with the local
   stack; a third party (payment, mail, push) through its sandbox or a fake, never production.
6. **What can't run locally is written**, with what stands in for it, or « À compléter ».

These are the studio's default: shown to the person as such, in the stack's own terms, confirmed.

## 1. Read what the repo shows

Per part: its environment files and their examples, the data service's folder and config, container
files, the root scripts, the README. For each service, whether a local way **is used** or only
initialised (an empty seed, an app wired to production: initialised only). Never read a `.env` — its
example says what it holds. Done when each service has: local or not, and where you read it.

## 2. Write, proven or « À compléter »

The piece in `local.md`'s shape, for this project's stack. A command is written as the way once it
ran here or the person confirmed it; otherwise « À compléter: proven by the skeleton » for a project
not built yet, « to confirm » for one that lives. Done when every section has its line, each sourced.

## 3. Ask what only the person knows

One at a time (`foundation`, « How you ask »): how a build chooses local or production; whether the app
on a real phone must reach the local stack; what can't run locally and its stand-in; a third party
without a sandbox. Done when each is answered or « À compléter ».

## When it doesn't apply

No server, no database, no hosted data service, no parts talking over the network (a lone app, a
static front): no piece — say so in one line, with why. Done when said.

## Handing back

`.jarvis/local.md` committed alone (`docs(jarvis): local`); in your last message, what runs locally
now, what is « À compléter », and your questions.

