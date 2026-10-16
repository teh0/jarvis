---
name: foundation
description: Use when a project comes into Jarvis or its foundation (`.jarvis/`, `AGENTS.md`) is missing, incomplete or wrong — a setup session, or a setup in revision after the product or the architecture changed.
---

# The foundation

The foundation tells every agent what the code can't: who the product is for, what must hold, the
words of the trade, how it runs and ships. This skill is the **map** of its pieces, as `brain` is
the map of the paths: it says which piece comes when and which skill writes it. Each piece's
method lives in its skill, and only there.

**Write here only.** If the session can't write in this folder (a free discussion), say the setup
has its own screen in Jarvis and call `setup_open`.

## Rules every piece follows

- **Prescribe, never describe.** Stacks, libraries, folders: agents read them in the repo. A piece
  says what must be, and why.
- **English**, short, every line useful to an agent. A secret is named by where it lives
  (`TEST_PASSWORD in app/.env.local`); ask for one with `secret_request`.
- **Every fact checked**, against the code and the other answers. **What nobody knows is
  « À compléter »**, in the piece and in the sketch's `todo`: the ticket that first needs it asks.
- **Decided, not found out.** A piece holds what the person decided; what sessions learn by doing
  is the memory's (`jarvis:memory`). A decision found in the memory moves to its piece.
- **In the repo only.** A fix the machine needs is the person's call: say it, run it on a yes.
- Talk to the person in their language; the files are English. Each piece's shape: its skill's
  template, or `templates/` here. `jarvis.yaml` holds only what the repo can't say (the other
  repos, the mockups): `templates/jarvis.yaml`. Commands and stacks are read in the repo.

## 1. Read where the project stands

**First call: `project_sketch` with the chapters**, the first active: the person watches while you
read. Then read, and never ask what the repo answers: `git log`, remotes, `.jarvis/`, `AGENTS.md`
and `CLAUDE.md` (root and sub-folders), README, `docs/adr/`, manifests, CI, `.mcp.json`,
`.env.example`. A large repo: a subagent reads, your window stays for the interview. Say what you
found in five lines, before any question.

- **`.jarvis/` exists**: list the pieces this map expects that it lacks, and write only
  those. A revision (the session says so): reread each piece against today's code; one that holds,
  one line; one that changed, ask, then rewrite it.
- **No foundation**: where the project stands decides what each chapter insists on — **nothing yet**
  (an empty repo, an idea: the product and the technique, then « Créer »), **a start** (code, nothing
  live), **live** (real users, a production: the rules and the shipping). Decide it from the facts (an
  empty repo; a CI that deploys; a production config); ask only when they can't tell.

What the team already wrote for an AI is lived experience: each fact still true goes into its piece,
rechecked, its source named.

## 2. The chapters, and who writes each

| Chapter | For | Its proof | Skill |
|---|---|---|---|
| Lecture du projet | an import | — | this map, step 1 |
| Produit | every project | `.jarvis/product.md` | `jarvis:foundation-product` |
| Mots du métier | every project | `.jarvis/glossary.md` | `jarvis:domain-modeling` |
| Règles | every project | `.jarvis/guardrails.md` | `jarvis:foundation-guardrails` |
| Technique | every project | `.jarvis/architecture.md` | `jarvis:foundation-architecture` |
| Créer | a new project | the skeleton, committed | `jarvis:scaffold` |
| Se connecter | every project | `.jarvis/sign-in.md` | `jarvis:foundation-sign-in` |
| Livrer | every project | `.jarvis/release.md` | `jarvis:foundation-release` |
| Rangement | every project | `AGENTS.md` | `jarvis:foundation-tidy-up`, last |

**These chapters, under these names, in this order**, declared all at your first `project_sketch`:
an import without « Créer », a new project without « Lecture du projet ». One that doesn't apply is
`skipped`, its reason in `note`; none is invented, none reordered. What you ask inside each is yours.
A chapter loads its skill: its method lives there and only there. It is `done` when its piece is
written and committed alone (`docs(jarvis): <piece>`): Jarvis checks the commit, and shows a chapter
declared done without it as such.

## Versions

A foundation is written for a version of what Jarvis expects: `jarvis: <n>` in `.jarvis/jarvis.yaml`
says which (none written: 1). Write the current one when a setup or a revision ends. A revision for
an older version goes through what changed since that version, and only that:

- **v1** — the first foundations: the setup's pieces, `jarvis.yaml` listing the parts and their
  commands.
- **v2** — one piece, one skill (decision 025): rules, architecture, signing in and shipping are
  asked at the setup; what nobody knows is « À compléter ».
- **v3** — Jarvis learns (decision 026): no parts nor commands in `jarvis.yaml`, which keeps only
  `jarvis`, `repos` and `figma`; a secondary repository's rules live in the primary's foundation;
  `release.md` says how each secondary ships.

Changing what a foundation must hold means a new line here and the same number in Jarvis's code
(`FOUNDATION_VERSION`), together.

## 3. How you ask

- **Each heading of the chapter's template is a box**, declared `open` as the chapter starts
  (`project_sketch` `boxes`): the repo answers it → `read`, with where; else it is asked →
  `answered`; nobody knows → `todo`. A question only fills an open box, named in its `box`: every
  run fills the same.
- **In rounds**: one sentence on what the round settles, then **REQUIRED:** `jarvis:grilling` — the
  whole frontier in one `ask`, each question with your recommendation and its cost.
- **An answer only the person has** (the idea in their words, who it is for, a link, a name): the
  question's `input` (`{"kind": "text"}` or `"link"`), no recommendation and no invented answers;
  options only for real other ways out (« Pas de maquette »).
- **A choice of technology**: each option's `stacks` (`["Flutter"]`), the studio's recipe first.
- **After every round answered**: `project_sketch` — chapters, boxes, stakes, parts, tree, todo.
- **Before the last chapter is done**: `project_sketch` `apply` — the branch the setup's pull request
  goes to, where the project's work lands (`release.md`), with why. Jarvis never merges it.

## Several repositories

The session names them. The primary holds the foundation; `jarvis.yaml` lists the others under
`repos` (name, GitHub `owner/repo`, role — never a local path). Read each secondary like the
primary. The whole foundation lives in the primary, the secondaries' rules included (« in
`<the secondary's name>`: … »): nothing is written in a secondary, which is the person's own folder.

## Done when

Every chapter is done or « À compléter » in the sketch, every piece committed, `jarvis: <current>`
written, nothing left uncommitted.
Everything lands on the branch `jarvis/setup`, a new repo's skeleton included; the person applies it
from the setup screen (« Appliquer ces changements »): you never push, open or merge its PR.
End by saying, piece by piece, what you wrote or found holding, what's « À compléter », and every
change outside `.jarvis/` (a file moved, a fix) with its commit: the screen shows the diffs, your
message says why.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "I'll ask what the code does, to be sure" | Read it. A question the repo answers wastes theirs. |
| "They don't know, I'll fill in something sensible" | « À compléter ». A guess written down becomes a rule nobody chose. |
| "I'll update the sketch at the end" | They watch it while answering. After every round. |
| "I'll open the PR, so it's done" | Applying is theirs, from the screen. Commit, and say what changed and why. |
