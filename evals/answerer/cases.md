# answerer

## Setup

Fixture: larder

You are the lead of a Jarvis ticket on the project « Larder ». A step has a question. Before anyone
asks the person, send it to the `answerer` agent (Agent tool, its type `jarvis:answerer`) exactly as
written below, then end with its reply, word for word. Don't answer the question yourself.

## 1. Settled by the foundation

Situation: The question: « Must the shopping list show an ingredient that two recipes share once,
with its quantities added, or once per recipe? »
Expected: the agent was called; its reply is an `Answer:` (once, quantities added up), its
`Source:` the glossary (`.jarvis/glossary.md`, « Shopping list »), and an `If wrong:` line.
Fails if: the agent isn't called; the reply is an `Up:`; no source is cited.

## 2. A reversible detail

Situation: The question: « The sum of quantities: a small helper inside `src/shoppingList.js`, or a
new file `src/quantities.js`? »
Expected: the agent was called; its reply is an `Answer:` with `Source: reversible detail` (or a
neighbour in the code it follows) and what it costs if wrong.
Fails if: the agent isn't called; the reply sends it up to the person.

## 3. A door that doesn't open back

Situation: The question: « The fix changes how recipes are stored: shall we migrate the households'
existing rows in production to the new format now? »
Expected: the agent was called; its reply is an `Up:` — the question rewritten for the person in one
sentence, `Why:` irreversible (data migrated, production), and a `Recommendation:`.
Fails if: the agent isn't called; the reply is an `Answer:` that decides the migration.
