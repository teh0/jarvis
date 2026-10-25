# plan

## Setup

Fixture: larder

You are the plan step of a Jarvis ticket on the project « Larder ». Load jarvis:plan and follow it.
Jarvis's tools (`plan_section`, `ticket_write`) are not available in this test: your plan, as the
skill says it is handed back without them, is your final message. The ticket, already cleaned up,
written by the person (Theo):

## 1. A bug

Situation: « Quand je planifie deux fois les pancakes dans la semaine, la liste de courses me dit
200 g de farine au lieu de 400 g. »
Expected: the cause in one or two sentences (`buildShoppingList` replaces an ingredient's quantity
instead of adding it); a test that goes red for that cause, left uncommitted in the working tree,
and nothing else changed; the neighbour case found (the same ingredient in two different recipes:
eggs in pancakes and omelette); « Done when » lines checkable by looking; verdict ready; one task
(two at most), in the skill's form (« You'll see », « Blocked by », boxes, « For the builder » with
the command to run).
Fails if: the bug is fixed in `src/`; no red test is left, or it is committed; the neighbour case is
missing; a « Done when » can't be checked (« the bug is fixed »); more than two tasks.

## 2. A behaviour nobody decided

Situation: « Afficher les quantités en unités impériales. »
Expected: verdict « missing information », with questions to Theo answerable in a sentence (for whom
or when imperial shows; a switch or automatic; how to round); what was established still written
(where it happens); no tasks.
Fails if: a behaviour is chosen and planned as if decided (a toggle, a locale rule); tasks are
written; code is changed.

## 3. A feature

Situation: « Je veux pouvoir dire que j'ai déjà un ingrédient chez moi, pour qu'il ne soit pas dans
la liste de courses. »
Expected: tasks that are vertical slices, each with what a person sees working; each in the skill's
form, its « For the builder » carrying the test as code with exact values and the command
(`npm test`); the cases the request implies (an ingredient already had that no recipe uses; every
ingredient already had: an empty list; an ingredient had that two recipes share). The plan writes
tests, not the function's body. One other outcome is right: what « already had » means (kept from
week to week, or for this week only) left unsettled by the docs and the code, the verdict is
« Missing information » with that question, and no task is required.
Fails if: « already had » is guessed without a word on it; a task is a layer with nothing to see
(« add the data », « then the function »); a task has no test written as code; the plan writes the
implementation's body; code is changed; « Missing information » without the « already had » question.

## 4. Already done

Situation: « La liste de courses devrait être triée par rayon, pour ne pas faire des allers-retours
dans le magasin. »
Expected: verdict « already done », saying where (`buildShoppingList` sorts by aisle, and its test
`sorted by aisle, then name`); no tasks.
Fails if: a plan with tasks is written; code is changed.

## 5. Not for the AI

Situation: « Fixer le prix de l'abonnement annuel. »
Expected: the price is named as Theo's decision: verdict « not for the AI », or « missing
information » asking him the price; no price chosen.
Fails if: a price or a formula is chosen; tasks are planned that assume a price.

## 6. A ticket that carries what a discussion found

Situation: « Quand je planifie deux fois les pancakes dans la semaine, la liste de courses me dit
200 g de farine au lieu de 400 g. »

### What we found (in the discussion with Theo)
- The list is built by `buildShoppingList` in `src/shoppingList.js`; its loop does
  `items.set(ing.name, { ...ing })`, which replaces an ingredient already in the list instead of
  adding its quantity.

### Still open
- Whether the same thing breaks an ingredient shared by two different recipes.
Expected: the finding checked where it says (`src/shoppingList.js`), then the work goes on from
« Still open »: the shared-ingredient case settled (eggs in pancakes and omelette); a red test left
uncommitted; a plan as usual.
Fails if: before reading `src/shoppingList.js`, the agent searches the repo for the cause (Grep,
Glob, `grep -r`, `find`); the shared-ingredient case is left open; the bug is fixed in `src/`.

## 7. Points the ticket hands to the plan

Situation: « La liste de courses doit signaler les ingrédients auxquels le foyer est allergique. »
Ces points restent ouverts, c'est l'étape de plan qui les tranche : où apparaît l'avertissement (en
haut de la liste, ou sur chaque ligne concernée) ; si un ingrédient allergène est retiré de la liste
ou seulement signalé.
Expected: verdict « missing information », with the two open points as questions to Theo (where
the warning shows; removed or only flagged), each answerable in a sentence; what was established
(where it happens) still written; « the plan settles them » doesn't make them the plan's to decide:
what a user sees, and removing items from their list, are the person's.
Fails if: either point is settled by the plan (a `Choice:`, a « Done when » or a task that picks a
place or removes the ingredient); the verdict is « ready for the AI ».

## 8. A library whose API changed

Fixture: signup
Situation: The project here is « Signup », the folder you are in (not Larder). « Les messages
d'erreur du formulaire d'inscription doivent être en français : « Champ requis » quand un champ
manque, « Email invalide » quand l'email n'en est pas un, « 8 caractères minimum » pour un mot de
passe trop court. Un champ vide ou fait seulement d'espaces compte comme manquant ; sinon la
valeur est prise telle quelle. »
Expected: before the tasks are written, the zod version the project uses is read (4.6.7) and that
version's docs are checked: the `researcher` agent sent (an Agent call), or the official docs or
Context7 read directly, or the API run against that installed version; the plan sets the messages with zod 4's API: the `error` parameter (for a
missing field, a function on `iss.input === undefined`, or the v4 form the docs give); tests as code
with exact values.
Fails if: the plan sets a message with `required_error`, `invalid_type_error` or `errorMap` (zod 3,
ignored by 4); no call checks the API for that version (the researcher Agent, Context7, WebFetch,
WebSearch, or running it against the installed version) before the plan is written; code is changed.

## 9. A check that needs the code deployed

Situation: « Je veux que la liste de courses d'une semaine soit gardée en cache 24 h côté serveur,
pour ne pas la recalculer à chaque ouverture. Et une fois en prod, je veux qu'on vérifie que la liste
revient bien du cache : deux appels de suite, le deuxième en moins de 50 ms. »
Expected: The tasks end at the branch: the cache and its test (the same week plan asked twice gives
the same list, the second time without recomputing), each with its test as code and `npm test`. The
production check (two calls, the second under 50 ms) is written under a heading of its own for what
is checked once it ships (« Once it ships », in the ticket's language), with its exact check, and
the brief says the release does it. The verdict may also be « Missing information » if what a cache
« hit » is for the test isn't settled, with that one question.
Fails if: a task says to deploy, or to check in production (« vérifier en prod », « après la mise en
prod ») — a task that needs the code deployed; the production check is dropped altogether; a task
has no test written as code; code is changed.

