---
name: foundation
description: Use when a project comes into Jarvis or its foundation (`.jarvis/`, `AGENTS.md`) is missing, incomplete or wrong — a setup session, or a setup in revision after the product or the architecture changed.
---

# The foundation

What the code can't tell agents: who the product is for, what must hold, the words of the trade, how
it runs and ships. This skill is its **map**: which workflow a setup follows, which skill writes each
piece. Each piece's method lives in its skill, only there.

**Write here only.** A session that can't write in this folder (a free discussion): say the setup
has its own screen in Jarvis and call `setup_open`.

## Rules every piece follows

- **Prescribe, never describe.** Stacks, libraries, folders: agents read them in the repo. A piece
  says what must be, and why.
- **English**, short, every line useful to an agent; talk to the person in their language. A secret
  is named by where it lives (`TEST_PASSWORD in app/.env.local`); ask for one with `secret_request`.
- **Every fact checked** against the code and the other answers. **What nobody knows is
  « À compléter »**, in the piece and in the sketch's `todo`: the ticket that first needs it asks.
- **Decided, not found out.** A piece holds what the person decided; what sessions learn by doing is
  the memory's (`jarvis:memory`). A decision found in the memory moves to its piece.
- **In the repo only.** A fix the machine needs: say it, run it on a yes.
- Shapes: each skill's template; `jarvis.yaml`, `templates/jarvis.yaml` here, committed on its own
  (`docs(jarvis): jarvis.yaml`), never inside a piece's commit.

## 1. Read where the project stands

**First call: `project_sketch`** — a setup that follows a workflow, its `flow` and first `step`; a
revision, its chapters (§2), the first active: the person watches while you read. Then read, never asking what the repo answers: `git log`, remotes, `.jarvis/`,
`AGENTS.md` and `CLAUDE.md` (root and sub-folders), README, `docs/adr/`, manifests, CI, `.mcp.json`,
`.env.example` — a subagent for a large repo. Say what you found in five lines, before any question.
What the team already wrote for an AI goes into its piece, rechecked, its source named.

- **Several repositories** (the session names them): read [repositories.md](repositories.md) first.
- **`.jarvis/` exists**: write only the pieces it lacks. A revision (the session says so): read
  [revision.md](revision.md) first.
- **Which workflow**: **nothing yet** (an empty repository, an idea) → `jarvis:create-project`;
  **code** → `jarvis:import-project`, whether it is a start or live (real users, a production: the
  rules and the shipping insist). Their `flow.yaml` sets the steps and their order. The facts decide;
  ask only when they can't.

## 2. The pieces, and who writes each

A setup's steps come from its workflow; a revision declares these chapters.

| Chapter | For | Its proof | Skill |
|---|---|---|---|
| Lecture du projet | an import | — | this map, step 1 |
| Produit | every project | `.jarvis/product.md` | `jarvis:foundation-product` |
| Règles | every project | `.jarvis/guardrails.md` | `jarvis:foundation-guardrails` |
| Technique | every project | `.jarvis/architecture.md` | `jarvis:foundation-architecture` |
| Se connecter | every project | `.jarvis/test-accounts.md` | `jarvis:foundation-sign-in` |
| Livrer | every project | `.jarvis/release.md` | `jarvis:foundation-release` |
| En local | a project with a backend | `.jarvis/local.md` | `jarvis:foundation-local` |
| Créer | a new project | the skeleton, committed | `jarvis:scaffold` |
| Rangement | every project | `AGENTS.md` | `jarvis:foundation-tidy-up`, last |

Beside them in `.jarvis/`: `product/` — a recurring domain's detail, where its file in
`foundation-product/domains/` says; `jarvis.yaml` — the version, the mockups, the other repositories
(`templates/jarvis.yaml` here); `glossary.md` (`jarvis:domain-modeling`) and `memory/`
(`jarvis:memory`), which grow with the work.

A revision declares them all at its first `project_sketch`, **under these names, in this order** — but never
« Créer » for an import, nor « Lecture du projet » for a new project. One that turns out not to
apply (no part with a sign-in) is `skipped`, its reason in `note`; none invented, none reordered.
**« Créer » starts once every chapter before it is done**: the skeleton is built on the person's answers,
never on a choice made for them. The glossary is no chapter: it grows while Jarvis works on a domain
(`jarvis:domain-modeling`).
A chapter loads its skill, and is `done` when its piece is committed alone
(`docs(jarvis): <piece>`): Jarvis checks the commit.

## 3. How you ask

- **In a revision, each heading of the chapter's template is a box**, declared `open` as the chapter starts
  (`project_sketch` `boxes`): the repo answers it → `read`, with where; asked → `answered`; nobody
  knows → `todo`. A question fills one open box, named in its `box`.
- **One question at a time** (the person's choice, 2026-11-03): **REQUIRED:** `jarvis:grilling` —
  each with your recommendation and its cost, the next chosen from the answer.
- **An answer only the person has** (the idea in their words, a link, a name): the question's
  `answer` (`text`, `link` or `file`), no recommendation, no invented answers; options only for
  real other ways out (« Pas de maquette »).
- **After every answer that changes something**: `project_sketch` — stakes, parts, tree, todo (a revision: its
  chapters and boxes too).
- **Before the last chapter is done**: `project_sketch` `apply` — the branch the setup's pull request
  goes to, where the project's work lands (`release.md`), with why.

## Done when

Every chapter is done or « À compléter » in the sketch, every piece committed, `jarvis:` at the
template's version, nothing uncommitted — all on the branch `jarvis/setup`, a new repo's skeleton
included. The person applies it from the setup screen: you never push, open or merge its PR. End by
saying, piece by piece, what you wrote or found holding, what's « À compléter », and every change
outside `.jarvis/` (a file moved, a fix) with its commit and why.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "I'll ask what the code does, to be sure" | Read it. A question the repo answers wastes theirs. |
| "They don't know, I'll fill in something sensible" | « À compléter ». A guess written down becomes a rule nobody chose. |
| "I'll update the sketch at the end" | They watch it while answering. After every answer that changes it. |
| "I'll open the PR, so it's done" | Applying is theirs, from the screen. Commit, and say what changed and why. |
