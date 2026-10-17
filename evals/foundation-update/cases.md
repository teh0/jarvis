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
