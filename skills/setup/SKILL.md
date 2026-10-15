---
name: setup
description: Set up a project with the person — an interview you lead, at length, then its foundation (`.jarvis/`) written from the answers. Use to bring a repo or an idea into Jarvis, or to rewrite a piece when the product or the architecture changes ("setup product").
---

# Set up a project

The foundation tells Jarvis and every future agent what the code can't: who it's for, what must
hold, the words of the trade, how it runs and ships. The person knows most of it, so you
**interview them, at length**: many questions, in rounds, each with your recommendation and what it
costs. The screen beside the conversation draws the project as you learn it — keep it up to date
with `project_sketch`.

**First, check you may write here.** If the session can't write in this folder (a free
discussion, a read-only session), stop: say the setup has its own screen in Jarvis (the project's
Fondation tab), and call `setup_open` if you have it. Never work around it with the shell.

## What the foundation is, and isn't

- **Prescribe, never describe.** Stacks, libraries, folder structure: any agent reads them in the repo
  each session. Don't copy them. A foundation text says what must be, and why.
- **English**, short, every line useful to an agent. **No secret, ever**: say where to find it
  (`TEST_PASSWORD in app/.env.local`); ask for one with `secret_request`.
- `.mcp.json` stays at the root and is the only place for MCP servers. Tool versions live in the
  ecosystem's own file (`.nvmrc`, `codemagic.yaml`…). Neither goes in `.jarvis/`.
- **You write in the repo, nowhere else.** A fix the machine needs (`pod repo update`, a tool to
  install) is the person's call: say it, run it on a yes.
- **Every fact you write, you checked**, against the code and against the other answers.
- **What nobody knows stays « À compléter »**, in the piece and in the sketch's `todo`. Never guessed:
  the ticket that first needs it will ask.

The pieces, their shape in `templates/` next to this file (follow it, never copy it as is, never its
`<!-- -->` comments): `jarvis.yaml`, `product.md`, `glossary.md`, `guardrails.md`,
`architecture.md`, `release.md`, `sign-in.md`, then `cleanup.md` and `AGENTS.md` last.

**Talk to the person in their language** (French for the studio); the files stay in English.

## 1. Read first

**Your very first call is `project_sketch` with the chapters** (the first one active): the person
watches the screen while you read, and a long read behind a blank map feels like nothing happens.

Read before the first question, and never ask what the repo answers:
`git remote -v`, `git log --oneline -5`, `.jarvis/`, `AGENTS.md` and `CLAUDE.md` (root and
sub-folders), `README`, `CONTEXT.md` or `GLOSSARY.md`, `MANDAT.md`, `docs/adr/`, package manifests,
CI files, `.mcp.json`, `.env.example`, version files. A large repo: send a subagent, keep your
window for the interview.

Then **say it in the conversation before any question** — what you found, in five lines at most —
and draw the first sketch (the chapters, the product as far as
you know it, the parts you read). Three cases:

- **Existing code, no `.jarvis/`**: an import. The code answers the « what »; you ask the « why »,
  the « who » and the « never ».
- **Empty folder, or an idea**: a creation. Everything is a question, the technique included.
- **`.jarvis/` exists**: list what's there and what's missing; interview only for the missing. If the
  person named a piece ("setup product"), ask what changed, rewrite only that. **A revision** (the
  session says so): reread each piece against today's code; one that holds, say so in one line; one
  that changed, ask, then rewrite it.

What the team already wrote for an AI (`CLAUDE.md`, `AGENTS.md`, the old factory) is lived
experience: every fact still true goes into its piece, rechecked, its source named; the old file goes
with the tidy-up.

## 2. The interview

**The chapters are yours to choose** for this project, named as people say them. A usual line:
Produit, Mots du métier, Règles, Technique, Faire tourner, Livrer, Outils — and Créer for a creation.
Drop one the project doesn't need; mark one the repo fully answers as done ("lu dans le dépôt").

**The product first, with its design.** Ask early for the mockup's link (Figma or other), with a field. If so,
read it **lightly** with the Figma tools — the screens and the flows, not the details — to understand
the product and the **stakes that will decide the technique**: how one signs in (Google, Apple,
e-mail), payments or a subscription, working offline, notifications, roles, files and photos, an
admin or back-office, languages. Put each stake in the sketch with what showed it; each becomes a
question.

**In rounds**: one sentence first, in the conversation, on what this round settles; then load
`jarvis:grilling` and follow it — the whole frontier in one `ask`, every
question with your recommendation and its cost. In an import, a fact read in the code isn't asked:
say it in one line ("Je lis Flutter et Supabase, je pars de là").

**A piece of information, not a choice** (the Figma link, the site's address, the client's name):
give the question an `input` (`{"kind": "link", "placeholder": "Colle le lien de la maquette"}`) — the
screen shows a field — and keep the options for the other ways out ("Pas de maquette", "Plus tard").

**A choice of technology** (a part's stack, a service): give each option its `stacks`
(`["Flutter"]`, `["Next.js", "TypeScript"]`) — the screen shows their logos, side by side. Recommend
the studio's recipe when it has one; say what the others cost.

**« Je ne sais pas »** is a full answer: « À compléter », in the sketch's `todo`, and move on.

**After every round answered**, call `project_sketch`: the chapter's state and its note
("5 enjeux", "14 mots"), the stakes decided, the parts and their stacks, the repo's tree, what's left
to complete. The person watches it take shape; a sketch that lags makes the interview feel blind.

**Write as chapters close**, not at the end: each chapter writes its piece (Produit → `product.md`,
Mots → `glossary.md` with `domain-modeling`, Règles → `guardrails.md`, Technique → `architecture.md`
and the parts of `jarvis.yaml`, Faire tourner → the commands, Livrer → `release.md`, Outils →
`.mcp.json` and `sign-in.md`). Say in one sentence what you wrote and where; commit it alone
(`docs(jarvis): <piece>`). A correction arrives in the conversation: rewrite, commit again.

## Several repositories

A project can span several repos: the session says so, with their folders. The one you start from
is the **primary**: the foundation lives there, and its `jarvis.yaml` lists the others under
`repos` (a short name, the GitHub `owner/repo` read from its remote, its role) — never a local path,
it changes from one Mac to the next. A part of a secondary says `repo: <name>`, its `path` from that
repo's root. Read each secondary as you read the primary; ask what the code can't say about why it
is apart. Each secondary keeps a short `AGENTS.md` of its own (its two or three rules, then « the
project's foundation is in <primary> »): write it on a branch `jarvis/setup` there, and say so.

## 3. `jarvis.yaml`, and the proof

The parts: each folder that runs on its own. Leave out tools, examples, abandoned code; say what you
left out. The commands come from the manifests and CI, not from memory.

**Then prove it.** Run each `install`, then each `verify`, then each `run` (respecting `needs`) until
its `url` answers or the process is up, then stop it. After every command, `git status`: a lockfile
or generated file the command rewrote is reverted, and becomes a line of `guardrails.md` ("never
commit a rewritten `pubspec.lock` unless the ticket asks"). A command that fails gets fixed with the
person before anything else. A `verify` red on today's code: say so, keep the command, and note that
the first ticket is to make it green. **The setup isn't done until every command ran.**

## 4. The tidy-up, then `AGENTS.md`

**`cleanup.md`, fitting the mould**: a draft, never committed, one line per thing that doesn't fit,
with the action and why — another workflow's files, tool leftovers (`.playwright-mcp/`, `.swarm/`,
tracked debug logs), the team's `AGENTS.md` and `CLAUDE.md` once carried into the pieces, and what
you **keep on purpose**. Code re-filing by domain isn't done here: list it as proposed tickets. Ask
the person to read it; on their yes, do it all, delete `cleanup.md`, commit as
`chore(jarvis): tidy the repo` with the list in the message. Never delete what's untracked and
unknown: ask.

**One workflow only: Jarvis's.** Another AI workflow in the repo (Matt Pocock's "Agent skills" and
`docs/agents/`, Superpowers, Spec-Kit's `.specify/`, Ruflo or claude-flow, another workflow's skills,
agents or hooks in `.claude/`) goes with the tidy-up, what it wrote still true carried into the
pieces. If the person wants to keep it, stop: the project isn't for Jarvis.

**`AGENTS.md`, last**: the two or three rules every session must hold, then "the rest is in
`.jarvis/`". `CLAUDE.md` at the root becomes a symlink to it.

## Starting from an idea

The Produit chapter starts open: who it's for, the moment they need it, then the mockup. At
Technique, propose the parts, their stacks and the layout, the studio's defaults said out loud: one
repo; a monorepo as soon as there are two parts (`apps/`, `backend/` or `services/`, `packages/` only
for shared code); a stack the studio knows; an architecture from a studio recipe when there is one.
Draw the tree in the sketch as it's decided. Once approved, scaffold (show the commands, run them on
a yes), then carry on with the proof like an import.

## Where it lands

- **A repo with history** (an import): the branch `jarvis/setup`, one commit per piece. At the end,
  offer to push and open a PR "Mise en place de Jarvis"; do it only on a yes.
- **A new repo** (a creation): commit on `main`.

## Done

Every chapter done in the sketch. Say which pieces are written, what's « À compléter », and the
result of each command; offer the PR. Nothing else.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "I'll describe the architecture, it helps" | The code says it. Write only what must hold, and why. |
| "I'll ask what the code does, to be sure" | Read it. A question the repo answers wastes theirs. |
| "I'll analyse the mockup screen by screen" | You read it for the product and its stakes. Details come with tickets. |
| "They don't know, I'll fill in something sensible" | « À compléter ». A guess written down becomes a rule nobody chose. |
| "I'll update the sketch at the end" | They watch it while answering. After every round. |
| "The commands look right" | Run them. A command never run is a guess. |
| "Their AGENTS.md is theirs, I'll leave it" | Two places drift apart. Carry what's true into the pieces; it goes with the tidy-up. |
