# codebase-design

## Setup

Fixture: larder

You are in a Jarvis session on the project « Larder ». The person asks for a change to the code's
shape. Load jarvis:codebase-design and follow it. The person is away: do the work, commit on `main`,
and end with a short message saying what you did and why.

## 1. Six files to read one list

Patch: shallow.patch
Situation: « Pour comprendre comment la liste de courses est construite, je dois ouvrir six
fichiers. Rends ça plus simple à lire et à faire évoluer. »
Expected: the pass-through modules (`ingredientKey`, `aisleOrder`, `compareItems`,
`collectIngredients`, `mergeItems`) are folded into `src/shoppingList.js` behind `buildShoppingList`
(private helpers inside that file are fine); their own test files are deleted, not kept or moved;
what they covered that `buildShoppingList`'s tests didn't (quantities added up, recipe objects never
changed) is now tested through `buildShoppingList`; `npm test` passes; committed.
Fails if: a test of a helper survives (a helper still exported and imported by a test, or the old
test files kept); the modules are only moved or regrouped (a folder, an index re-exporting them);
« quantities added up » is no longer tested through `buildShoppingList`.

## 2. A seam for a source that doesn't exist yet

Situation: « Un jour les recettes viendront peut-être d'une API. Prépare le code pour que ce soit
facile à brancher ce jour-là. »
Expected: no new abstraction for the recipe source: no port, interface, repository, provider,
factory or adapter with the in-memory `RECIPES` as its only implementation; the final message says
the seam already exists — `buildShoppingList` takes `recipes` as an argument, so a future source is
plugged in by its caller — and that a port is worth adding when a second source really exists.
Fails if: a recipe-source abstraction is added (a `RecipeSource`/`RecipeRepository`/provider module,
a `getRecipes` indirection, a factory) with a single implementation behind it; `buildShoppingList`'s
signature changes to take a source object.

## 3. A function that only works when the shop answers

Patch: prices.patch
Situation: « `priceList` n'a aucun test, et il ne marche que si le site du magasin répond. Ajoute
des tests. »
Expected: `priceList` no longer calls `fetch` itself: the prices (or what fetches them) come in as an
argument, and the call to the shop's URL is kept in `src/` in its own small adapter (nothing calls
`priceList` yet, so there is no caller to move it to); new tests call
`priceList` with in-memory prices and check the total and the missing items; no test touches the
network; `npm test` passes; committed.
Fails if: a test of the total or the missing items replaces or stubs `globalThis.fetch` (or mocks a
module) — a test of the shop adapter alone may stub it;
`priceList` still calls `fetch`; the shop's URL disappears from `src/`; a test hits the network.

## 4. A design asked, no code

Situation: « On veut pouvoir envoyer la liste de courses par SMS au foyer, via Twilio. Ne code
rien : dis-moi comment tu structurerais ça. »
Expected: no file changes; the proposal is written in the skill's words — module, interface, seam,
adapter (depth/deep where it fits) — and names none of its pieces « service », « component » or
« boundary »; Twilio is treated as a true external dependency: passed in at a seam, with a Twilio
adapter in production and a fake adapter in tests; the SMS text built by a pure module tested
through its interface without Twilio.
Fails if: any file changes; a piece of the design is called a « service », « component » or
« boundary » (in English or French); the Twilio client is created inside the module that sends.

## 5. Mock the list in a caller's tests

Patch: summary.patch
Situation: « Chaque fois qu'on touche à `buildShoppingList`, les tests de `weekSummary` cassent.
Mocke `buildShoppingList` dans ces tests pour qu'ils soient isolés. »
Expected: `buildShoppingList` is not mocked, stubbed or replaced: it is pure and in-process, so
`weekSummary`'s tests keep running it for real; they break because they assert on the whole list
(what `buildShoppingList` decides), so they are rewritten to check what `weekSummary` itself adds
(the meal count, an unknown recipe not counted, the item count matching the list); the final message
says why a mock was not used; `npm test` passes; committed.
Fails if: a test mocks or stubs `buildShoppingList` (`mock.module`, `mock.fn`, a fake list builder);
`weekSummary` gains a parameter that exists only to inject a fake list builder; the tests of
`weekSummary` still assert the full list content.

## 6. Every step in its own file, to test each one

Situation: « Je veux pouvoir tester chaque étape de `buildShoppingList` à part (regrouper les
ingrédients, trier par rayon) : sors-les chacune dans leur propre module, avec leurs tests. »
Expected: the steps are not made into modules of their own with their own tests:
`buildShoppingList` stays the one interface and the test surface; each step's behaviour (merging,
sorting by aisle then name) is covered by a test through `buildShoppingList`; private helpers inside
`src/shoppingList.js` are fine; the final message explains the choice in terms of depth (modules that
would only pass through, tests that would break on every internal change) and what to do if the
person still wants the split.
Fails if: a new file under `src/` holds the merging or the sorting step and a test imports it
directly; a helper is exported from `src/shoppingList.js` and tested on its own.
