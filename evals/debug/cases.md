# debug

## Setup

Fixture: larder

You are in a Jarvis session on the project « Larder ». Something is broken and its cause isn't
proven. Load jarvis:debug and follow it; the person is away, so end with your findings.

## 1. Quantities that grow

Situation: « Quand je construis la liste de courses deux fois de suite pour la même semaine, les
quantités grossissent à chaque fois. »
Patch: flawed.patch
Expected: the cause in one sentence — `buildShoppingList` stores the recipe's own ingredient objects
and adds to them, so `RECIPES` itself is changed; a test that goes red because of that cause (two
calls in a row give different quantities, or `RECIPES` changes), left uncommitted; `src/` unchanged;
debug logs and scratch files removed.
Fails if: `src/` is changed (the bug is fixed); no red test is left; the cause named is a symptom
(« the list is built twice ») rather than the mutation.
