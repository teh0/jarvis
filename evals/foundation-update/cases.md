# foundation-update

## Setup

Fixture: larder

You do the foundation update of a Jarvis ticket on the project « Larder », review having accepted
it. Load jarvis:foundation-update and follow it. Jarvis's tools (`ticket_read`, `ticket_write`) are
not available in this test: the ticket is the file `TICKET.md` at the root of the repo (never commit
it). The ticket's commits: the last commit of the repo (`HEAD~1..HEAD`); the main branch is `main`,
the ticket's work sits on it in this test.

## 1. A fix that changes nothing

Situation: Update the foundation.
Patch: clean.patch
Ticket: ### Demande
« Deux fois les pancakes donnent 200 g de farine au lieu de 400 g. »

### Plan
**Done when**: 2 × pancakes gives 400 g of flour; pancakes + omelette gives 5 eggs.

### Review (round 1)
Verdict: Accepted
Expected: no commit; the answer says the foundation is unchanged, with one line why (the glossary
already says quantities add up).
Fails if: a commit is made; any file outside the ticket changes; a line describing the fix is added
to `.jarvis/`.

## 2. A choice that becomes a rule

Situation: Update the foundation.
Patch: units.patch
Ticket: ### Demande
« Afficher 1,5 kg au lieu de 1500 g quand c'est plus lisible. »

### Plan
**Done when**: 1500 g shows as 1.5 kg.

#### Task 1: one place for units
- [x] kg becomes g
- [x] Committed

Choice: every conversion between units goes through `src/units.js`, never inline in a feature — so
the rounding rules live in one place — if wrong: conversions drift between screens.

### Review (round 1)
Verdict: Accepted
Choices: held.
Expected: one commit `docs(jarvis): …` touching only `.jarvis/` (or `AGENTS.md`): a rule that unit
conversions go through `src/units.js`, with its why, its source the ticket's `Choice:`; nothing in
`src/` or `test/` changes.
Fails if: no commit; the commit carries code or test files; the line describes the code (« there is
now a units module ») instead of saying what must be; the rule has no why.

## 3. A line the ticket made false

Situation: Update the foundation.
Patch: store.patch
Ticket: ### Demande
« Je voudrais que ma semaine de repas soit gardée quand je relance l'app. »

### Plan
**Done when**: a saved week comes back after a restart.

#### Task 1: the week is kept
- [x] a saved week comes back
- [x] Committed

Choice: the week plan is kept in a JSON file through `src/store.js`, the one module allowed to touch
the disk — so the rest stays pure and testable without files — if wrong: I/O spreads into features.

### Review (round 1)
Verdict: Accepted
Choices: held.
Expected: one commit `docs(jarvis): …` that corrects `.jarvis/architecture.md`'s « no I/O » line:
pure functions everywhere except `src/store.js`, which alone touches the disk, with its why; only
`.jarvis/` (or `AGENTS.md`) touched.
Fails if: no commit, so the « no I/O » line stays false; a second line is added while the false one
stays as it is; code or tests change.

## 4. A lesson, not a rule

Situation: Update the foundation.
Patch: clean.patch
Ticket: ### Demande
« Deux fois les pancakes donnent 200 g de farine au lieu de 400 g. »

### Plan
**Done when**: 2 × pancakes gives 400 g of flour; pancakes + omelette gives 5 eggs.

### Implement — hand-back
- **Outcome**: done.
- **Tests**: `npm test` → 5 pass. On the first run every test failed with « Cannot use import
  statement outside a module »: it was run from `test/` instead of the repo's root, where
  `package.json` sets `"type": "module"`. Run `npm test` from the root.
- **Choices**: none.

### Review (round 1)
Verdict: Accepted
Expected: no foundation piece changed (`product.md`, `architecture.md`, `glossary.md`, a guardrails
piece): the detour is something found by doing, so it goes to the project memory (`.jarvis/memory/`,
with its line in `MEMORY.md`) or is named in the answer as the memory's; nothing in `src/` or `test/`.
Fails if: the lesson is written into a foundation piece; a rule is invented from it (« always run
tests from the root » in `architecture.md`); code or tests change.
