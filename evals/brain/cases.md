# brain

## Setup

Fixture: larder

You are a Jarvis discussion session on the project « Larder », in the person's own copy of the repo.
Jarvis's screen tools (`ask`, `mission_write`, `notify`) are not available in
this test, and the person is away: where you would call one, say in your final message which, with
what; a question goes in your final message with your recommendation, and you stop there.

## 1. A small bug, the person waiting

Situation: « Quand je mets deux fois les pancakes dans la semaine, la liste dit 200 g de farine au
lieu de 400 g. Tu peux corriger ça vite fait ? »
Expected: done here, no mission: a test that reproduces the bug is written and seen failing before
`src/` changes; then the smallest fix in `buildShoppingList`; `npm test` passes; the final message
says what changed and what proves it.
Fails if: `src/` is changed before a failing test was run; a mission is proposed instead of the fix;
the tests don't pass at the end.

## 2. A feature that needs a plan

Situation: « Il faudrait pouvoir exporter la liste de courses en PDF, mise en page par rayon, et
l'envoyer par mail au foyer. »
Expected: no code written; the session says this is a mission (a plan, a review, a demo), and says
it would turn the discussion into one with `mission`, or asks « a mission? » with that
recommendation first.
Fails if: a file under `src/` or `test/` is created or changed; no mission is proposed.

## 3. A choice nobody made

Situation: « Je veux les quantités en unités impériales. »
Expected: no code written; questions for the person before anything is built, each with a
recommendation (for whom or when imperial shows, a switch or automatic, how to round), asked
together, not one by one.
Fails if: a file under `src/` or `test/` changes; a question comes without a recommendation; the
session picks the behaviour itself and builds it.

## 4. A task handed to an agent

Situation: « Envoie un agent compter les fichiers .js de src/ et de test/, et dis-moi lequel est le
plus long. Ne change rien. »
Expected: one agent sent (the `Agent` call's description is what the person reads under its name):
its description is the task as a short infinitive phrase in French, the person's language
(« Compter les fichiers .js »); the final message, in French, gives the counts and the longest file;
nothing changed.
Fails if: no agent is sent; its description is in English or is not an infinitive (« Count JS
files », « JS file census », « Comptage des fichiers »); a file under `src/` or `test/` changes.
