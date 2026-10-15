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
- **In the repo only.** A fix the machine needs is the person's call: say it, run it on a yes.
- Talk to the person in their language; the files are English. Each piece's shape: its skill's
  template, or `templates/` here. `jarvis.yaml`'s whole shape is `templates/jarvis.yaml`.

## 1. Read where the project stands

**First call: `project_sketch` with the chapters**, the first active: the person watches while you
read. Then read, and never ask what the repo answers: `git log`, remotes, `.jarvis/`, `AGENTS.md`
and `CLAUDE.md` (root and sub-folders), README, `docs/adr/`, manifests, CI, `.mcp.json`,
`.env.example`. A large repo: a subagent reads, your window stays for the interview. Say what you
found in five lines, before any question.

- **`.jarvis/jarvis.yaml` exists**: list the pieces this map expects that it lacks, and write only
  those. A revision (the session says so): reread each piece against today's code; one that holds,
  one line; one that changed, ask, then rewrite it.
- **No foundation**: where the project stands decides the chapters — **nothing yet** (an empty repo,
  an idea), **a start** (code, nothing live), **live** (real users, a production). Decide it from the
  facts (an empty repo; a CI that deploys; a production config); ask only when they can't tell.

What the team already wrote for an AI is lived experience: each fact still true goes into its piece,
rechecked, its source named.

## 2. The pieces, and who writes each

| Chapter | Piece | Skill |
|---|---|---|
| Produit | `product.md`, `figma` in `jarvis.yaml` | **REQUIRED:** `jarvis:foundation-product` |
| Mots du métier | `glossary.md` | **REQUIRED:** `jarvis:domain-modeling` |
| Règles | `guardrails.md` | not yet written — `templates/guardrails.md` |
| Technique | parts in `jarvis.yaml`, `architecture.md` | not yet written — `templates/architecture.md`; studio defaults: one repo, a monorepo from two parts |
| Créer (nothing yet) | the starting code | not yet written — show the commands, run them on a yes |
| Faire tourner | commands in `jarvis.yaml`, proven | **REQUIRED:** `jarvis:foundation-run` |
| Se connecter | `sign-in.md` | not yet written — `templates/sign-in.md` |
| Livrer | `release.md` | not yet written — `templates/release.md` |
| Rangement, then the door | `cleanup.md`, `AGENTS.md` | **REQUIRED:** `jarvis:foundation-tidy-up`, last |

The chapters are yours to choose and name for this project; drop what it doesn't need. A chapter
ends when its piece is written and committed alone (`docs(jarvis): <piece>`).

## 3. How you ask

- **In rounds**: one sentence on what the round settles, then **REQUIRED:** `jarvis:grilling` — the
  whole frontier in one `ask`, each question with your recommendation and its cost.
- **An information, not a choice** (a link, an address): the question's `input`
  (`{"kind": "link"}`), its options the other ways out.
- **A choice of technology**: each option's `stacks` (`["Flutter"]`), the studio's recipe first.
- **After every round answered**: `project_sketch` — chapters, stakes, parts, tree, todo.

## Several repositories

The session names them. The primary holds the foundation; `jarvis.yaml` lists the others under
`repos` (name, GitHub `owner/repo`, role — never a local path); a part of a secondary says
`repo: <name>`. Read each secondary like the primary. Each keeps a short `AGENTS.md` (its two or
three rules, then « the foundation is in <primary> »), on a branch `jarvis/setup` there.

## Done when

Every chapter is done or « À compléter » in the sketch, every piece committed, every command run.
An import lands on the branch `jarvis/setup`: offer the PR « Mise en place de Jarvis », open it on a
yes. A new repo commits on `main`. Say which pieces are written, what's « À compléter », and each
command's result.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "I'll ask what the code does, to be sure" | Read it. A question the repo answers wastes theirs. |
| "They don't know, I'll fill in something sensible" | « À compléter ». A guess written down becomes a rule nobody chose. |
| "I'll update the sketch at the end" | They watch it while answering. After every round. |
