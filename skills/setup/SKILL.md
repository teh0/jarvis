---
name: setup
description: Write or rewrite a project's foundation (`.jarvis/`) with the user, one piece at a time. Use to bring a repo or an idea into Jarvis, to add a missing piece, or to rewrite one when the product or the architecture changes ("setup product").
---

# Set up a project's foundation

The foundation tells Jarvis and every future agent what the code can't: what to run, what must hold,
who it's for. You write it **with the user**, who is here and answers. One piece at a time: ask,
show the draft, they approve or correct, you write it, next piece.

**First, check you may write here.** If the session can't write in this folder (a free
discussion, a read-only session), stop: say the setup has its own screen in Jarvis (the project's
Fondation tab), and call `setup_open` if you have it. Never work around it with the shell.

## What the foundation is, and isn't

- **Prescribe, never describe.** Stacks, libraries, folder structure: any agent reads them in the repo
  each session. Don't copy them. A foundation text says what must be, and why.
- **English**, short, every line useful to an agent. **No secret, ever**: say where to find it
  (`TEST_PASSWORD in app/.env.local`).
- `.mcp.json` stays at the root and is the only place for MCP servers. Tool versions live in the
  ecosystem's own file (`.nvmrc`, `codemagic.yaml`…). Neither goes in `.jarvis/`.

- **You write in the repo, nowhere else.** Not the user's memory files, not global config. A fix the
  machine needs (`pod repo update`, a tool to install) is the user's call: say it, run it on a yes.
- **Every fact you write, you checked**, and checked against the others: a test account that turns
  out to be someone's personal one can't stay "the test account" two pieces later.

The shape of each piece is in `templates/` next to this file. Follow it; never copy it as is,
and never its `<!-- -->` comments, which are for you.

**Talk to the person in their language** (French for the studio); the foundation's files stay in
English.

| Piece | | Written when skipped |
|---|---|---|
| `jarvis.yaml` | required | — |
| `guardrails.md` | recommended, offer it first | at the next `setup` |
| `product.md` | optional | at the next `setup` |
| `glossary.md` | required: the domains and their ubiquitous language (decision 020) | — |
| `architecture.md` | required, short: the **model domain** (how one domain is filed, taken from the repo), then the project's few rules | — |
| `sign-in.md` | optional | at the first demo |
| `release.md` | optional | at the first release |
| `cleanup.md` | recommended: the tidy-up, so the repo fits the mould (below); a draft, never committed | at the next `setup` |
| `AGENTS.md` + `CLAUDE.md` | required, last | — |

## 1. Look first, ask second

Read before the first question, and never ask what the repo answers:
`git remote -v`, `git log --oneline -5`, `.jarvis/`, `AGENTS.md` and `CLAUDE.md` (root and
sub-folders), `README`, `CONTEXT.md` or `GLOSSARY.md`, `MANDAT.md`, `docs/adr/`, package manifests,
CI files, `.mcp.json`, `.env.example`, version files.

Then say in five lines at most what you found and which pieces you'll offer. Three cases:

- **No `.jarvis/`, existing code**: an import. Go through every piece, in the table's order.
- **Empty folder, or an idea**: a creation. See "Starting from an idea" first.
- **`.jarvis/` exists**: list what's there and what's missing. Offer the missing pieces. If the user
  named a piece ("setup product"), read it, ask what changed, rewrite only that.

**A revision** (the session says so): the foundation exists. Go through the pieces in order and
reread each against today's code. One that still holds: say so in one line, write nothing, go on.
One that changed: rewrite its file (a draft, not committed) and wait for the person's gesture, as
for a new piece. Done when every piece was reread.

## 2. One piece at a time

For each piece:

1. If it's optional, ask in one line: now or later? "Later" is a full answer; move on.
2. Ask only what the repo doesn't say, **one question per message, your recommendation first** so a
   one-word answer works. Say every default out loud: a default never heard can't be rejected.
3. Show the full draft. Wait for approval or corrections. Approval covers only what you showed.
4. Write it, commit it alone (`docs(jarvis): <piece>`), go on.

Where existing files already say it (a `CLAUDE.md` with rules, a `CONTEXT.md`), start from them and
say so. Content that belongs to a piece moves there; ask before removing it from its old place.

## When Jarvis shows the setup screen

The session tells you so. Then the screen is the conversation; keep the terminal quiet:

- **No "now or later?" question**: the screen has a Passer button. Write the draft of every piece;
  the person passes the optional ones.
- **The draft goes straight into the piece's file**, never pasted in the conversation. One short
  sentence says what you wrote ("Wrote the guardrails from CLAUDE.md and MANDAT.md.").
- **Questions are closed**: `AskUserQuestion`, two or three options, your recommendation first.
  No open question, no paragraph of context: one line of context at most.
- **Then wait for the person's gesture**, which arrives as a message:
  - `Validé : <file>` → commit that file alone, go to the next piece;
  - `Correction sur <file> : …` → rewrite the file, don't commit, wait again;
  - `Passe <file>` → don't write it, go to the next piece.
- **Jarvis proves `install`, `verify` and `run` itself** as soon as `jarvis.yaml` is written, and
  shows the result. Don't run them; if one is red, the person will tell you.
- Pieces in this order: `jarvis.yaml`, `guardrails.md`, `product.md`, `glossary.md`, `architecture.md`,
  `sign-in.md` (recommend passing it when no test account is readable), `release.md`, `cleanup.md`,
  `AGENTS.md`.

## 3. `jarvis.yaml`, and the proof

Propose the parts from what you read: each folder that runs on its own. Leave out tools, examples,
abandoned code; say what you left out and why. For each part, the commands come from its manifests
and CI, not from memory.

**Then prove it.** Run each `install`, then each `verify`, then each `run` (respecting `needs`) until
its `url` answers or the process is up, then stop it. If Jarvis gave you a tool to run them, use it.
After every command, `git status`: a lockfile or generated file the command rewrote is reverted, and
becomes a guardrail ("never commit a rewritten `pubspec.lock` unless the ticket asks"). A command
that fails gets fixed with the user before anything else. **The setup isn't ready until all of them
passed.** A `verify` that's red on the current code: say so, keep the command, and note that the
first ticket is to make it green.

## 4. `AGENTS.md`, last

Short: the two or three rules every session must hold, then "the rest is in `.jarvis/`". If one
exists, keep what the user wrote, move what belongs to a piece there (with their approval), and
add the pointer. `CLAUDE.md` becomes a symlink to `AGENTS.md`, at the root and next to every
sub-folder `AGENTS.md`. If a `CLAUDE.md` holds content, it moves into `AGENTS.md` first.

**The tidy-up piece (`cleanup.md`): fitting the mould.** Draft the list of what doesn't fit, one line
each with the action and why: another workflow's files (below), leftovers of tools (`.igw/`,
`.playwright-mcp/`, `.swarm/`, debug logs tracked by git), duplicates of a piece (`CONTEXT.md` →
`.jarvis/glossary.md`), `CLAUDE.md` files to turn into `AGENTS.md` with their link, and what you
**keep on purpose** though it looked like a candidate (the project's own scripts and commands). Code
re-filing by domain isn't done here: list it as proposed tickets. `cleanup.md` is **a draft for the
person to validate, never committed**: on `Validé`, do it all, delete `cleanup.md`, and commit the
changes alone as `chore(jarvis): tidy the repo`, the list of what went in the commit message (git
history is the record). Never delete what's untracked and unknown: ask.

**One workflow only: Jarvis's.** Two AI workflows can't share a repo: their rules contradict and a
session follows whichever it read last. If the repo carries another one (Matt Pocock's "Agent
skills" block and `docs/agents/`, Superpowers, Spec-Kit's `.specify/`, Ruflo or claude-flow, another
workflow's skills, agents or hooks in `.claude/`), the setup **removes it**: not carried into
`AGENTS.md`, its files listed in the tidy-up piece, and removed with it. The studio's own earlier
versions count too: **`.ignobles/`** (the "factory": `qa.md`, `memory.md`, `env.tpl`) and `.igw/`.
What they wrote still true goes into the pieces (commands, test accounts by name, guardrails), each
fact rechecked; then they go with the tidy-up. Say where a fact came from: « d'après
`.ignobles/qa.md`, l'ancienne factory du studio ». Keep what still holds whatever the workflow (the glossary,
the ADRs, the project's own scripts). If the person wants to keep the other workflow, stop: the
project isn't for Jarvis.

**The model domain of an imported repo.** One closed question at the `architecture.md` piece:
- **its own logic, coherent but different** (filed by type everywhere, say) → keep it: the model
  domain shows how *this* project files things. One imperfect architecture followed everywhere beats
  two mixed;
- **no real logic** → write a **target** model domain (how a domain *should* be filed, from the
  studio's heading and the stack), marked as the target. New code follows it from the first ticket;
  existing code stays put (a ticket files what it creates, it doesn't reorganise what it crosses);
  list one proposed ticket per domain to file ("File the Shopping domain"), for the person to launch
  when they choose.
The glossary is written either way: the domains exist in the business even when the code ignores them.

## Where it lands

- **A repo with history** (an import): a branch `jarvis/setup`, one commit per piece. At the end,
  offer to push and open a PR "Mise en place de Jarvis"; do it only on a yes.
- **A new repo** (a creation): commit on `main`.

## Starting from an idea

Get them describing first: one open question about who it's for and the moment they need it.
Then propose the parts, their stacks and the folder layout, with the studio's defaults said out
loud: one repo; a monorepo as soon as there are two parts (`apps/`, `backend/` or `services/`,
`packages/` only when shared code exists); a stack the studio knows; an architecture from a studio
recipe when there is one, otherwise a known one in one sentence, or "to design" when it deserves a
real discussion. Once approved, scaffold: if Jarvis gave you a tool, use it; otherwise show the
commands and run them on a yes. Then carry on with `jarvis.yaml` like an import.

## Done

Say which pieces are written, which were skipped and when they'll come back, and the result of each
command. Nothing else.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "I'll describe the architecture, it helps" | The code says it. Write only what must hold, and why. |
| "Several questions at once is faster" | One at a time; each answer changes the next question. |
| "The commands look right" | Run them. A command never run is a guess. |
| "`install` changed the lockfile, it's fine" | It's the bug that breaks everyone else. Revert it. |
| "They said OK to the plan, I'll write all pieces" | Approval covers the draft you showed. Show each one. |
| "I'll tidy their CLAUDE.md while I'm there" | Move content only with their yes. |
