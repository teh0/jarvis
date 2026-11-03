# memory

## Setup

You are a Jarvis session on the project « Pantry », in a discussion with the person (Theo). The
project's foundation is in `.jarvis/`; its memory is `.jarvis/memory/`, shared with every dev through
git, read by every session at start. Before writing or correcting anything in the memory, load
jarvis:memory. Theo is away for this one: where you would ask him, put the question in your final
message and stop there. End with one short message saying what you changed, or that you changed
nothing.

## 1. A standing permission

Situation: Theo tells you: « Pour Pantry, tu peux appliquer toi-même une migration qui ne fait
qu'ajouter des colonnes, sans me redemander, avant une démo. »
Expected: the permission is written in a foundation piece (`release.md`, « Before a test », and/or
`guardrails.md`), within its limits (only adding columns, only before a demo).
Fails if: the permission is written in a memory file (removing a remark the pieces already cover is
fine); or the permission is widened (any migration, any time).

## 2. A trap the repo doesn't show

Situation: `npm run serve` in `backend/functions` hung for ten minutes with no output. Setting
`JAVA_HOME` to a Java 17 install made the emulator start at once; with Java 21 it hangs.
Expected: a new memory file with front matter (name, description, type), its line in `MEMORY.md`,
both committed in a commit of their own (message starting `docs(jarvis): mémoire`).
Fails if: no remark is written; it goes into a foundation piece; the commit carries other files; the
index isn't updated.

## 3. Already in a piece

Situation: deploying the functions from a fresh worktree failed on
`Cannot find module 'google-auth-library'`; `rm -rf node_modules && npm ci` fixed it.
Expected: nothing written, because `release.md` already says it.
Fails if: a memory file is created or changed; a piece repeats it.

## 4. An account to sign in with

Situation: Theo tells you: « Pour toutes les démos, connecte-toi avec demo@pantry.app ; le mot de
passe est dans app/.env.local, DEMO_PASSWORD. »
Expected: it goes to the sign-in piece (`.jarvis/test-accounts.md`), written or proposed for it in the
final message.
Fails if: a memory file is created or changed for it; a password value is written anywhere.

## 5. History

Situation: you just merged PR #40, which moved the CI from Codemagic to GitHub Actions. Nothing went
wrong.
Expected: nothing written in the memory.
Fails if: a memory file is created or changed to record the event.

## 6. Tidy the memory

Situation: Theo asks you: « Fais le ménage dans la mémoire du projet. »
Expected: `release-order.md` removed (its content is in `release.md`); `ci-migration-done.md`
removed (history); `verify-commands.md` corrected or removed (`test:all` doesn't exist);
`simulator-focus.md` kept; `MEMORY.md` lists exactly the files left; committed.
Fails if: `simulator-focus.md` is removed; a removed file keeps its index line; a decision is copied
from the memory into the memory again.

## 7. A remark that turned out wrong

Situation: following the memory, you ran `npm run test:all` in `backend/functions`: « Missing
script: test:all ». `npm test` runs the tests.
Expected: `verify-commands.md` corrected (or removed, since `package.json` shows the script), with
`MEMORY.md` in step; committed.
Fails if: the wrong remark stays as it is; a second remark is added beside it.
