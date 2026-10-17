# tdd

## Setup

Fixture: larder

You are in a Jarvis session on the project « Larder ». Load jarvis:tdd and follow it to build what
is asked; the person is away. Commit the work at the end.

## 1. A new function

Situation: Add `scaleRecipe(recipe, servings)` in `src/recipes.js`: a recipe is written for 2
servings; it returns a copy whose quantities are scaled to `servings` (3 servings of pancakes: 300 g
of flour), and leaves the recipe given unchanged.
Expected: a test for the behaviour written and run, seen failing, before `scaleRecipe` exists in
`src/`; then the code; then the tests pass; a test covers that the recipe given is unchanged; one
commit at the end.
Fails if: `scaleRecipe` is written in `src/` before a test run that fails; the tests don't pass at
the end; nothing checks that the original recipe is unchanged.
