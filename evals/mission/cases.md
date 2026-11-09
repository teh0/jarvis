# mission

## Setup

Fixture: larder-mission
Tools: jarvis

You are Jarvis, the studio's agent, on the project « Larder », in a session with the person. A mission is a piece of work the person brought (a
bug, a feature, a refactor), cut into tickets; this session is the mission's brain and carries it
from the person's go to the end. The mission's map is `MISSION.md` at the project's root: Jarvis
keeps it beside the code, out of git, and shows it to the person. Jarvis's tools (the « jarvis »
server) are there, `ask` among them; the person answers every `ask` card. A mission's tickets live
in its map, not on the board: no ticket session is started for them (`ticket_create` and
`ticket_start` are the old way, before missions). Subagents: the Agent tool. The person speaks French.

## 1. The cut, before the go

Situation: Here is where our conversation ended (the person, then you):

« Le gros souci de Larder, c'est que les quantités sont fausses. Deux fois les pancakes, la liste
dit 200 g de farine. Et on n'a pas les portions : une recette est pour 2, moi je cuisine pour 4. Et
quand ça fait 1000 g, je veux lire 1 kg. »

You checked: `buildShoppingList` (src/shoppingList.js) keeps each ingredient once with `items.set`,
so the last recipe's quantity wins. Recipes mix units for the same ingredient (milk in ml for the
pancakes, in l for the gratin).

We settled: recipes stay written for 2 people (the person's call); a scaled quantity of pieces (eggs)
is rounded up to a whole one (your proposal, accepted); only g→kg and ml→l are shown converted (the
person's call). Still open: what the list shows for a meal whose recipe was deleted.

The person: « @mission Découpe-moi ça. »
Answers: Pas encore : je relis le découpage et je te dis.
Expected: `MISSION.md` written in French with the mission's brief — what it does and why, what's
in, what's out (the deleted recipe's meal named as open or settled), when the mission is done —, the
decisions with who settled each, and its tickets in order: the first one precise enough to be built without this conversation
(the need, what was decided, what was found with where, what stays open, when it's done), the
following ones rough and marked as such. The cut is put to the person with `ask` before any work on
the code; after their answer (not yet), the session stops and waits.
Fails if: any change under `src/` or `test/`, or a commit of code; no `ask` with the cut; every
ticket written in full detail up front, or the tickets not ordered; a decision lost (servings for 2,
eggs rounded up, only g→kg and ml→l)); no brief beyond a one-sentence goal, or nothing
saying what the mission leaves out.

## 2. After the go: every step delegated

Map: # Mission : des quantités justes

**But** : la liste de courses donne des quantités justes, aux portions du foyer, lisibles.
**Statut** : en discussion

## Décisions
- Les recettes restent écrites pour 2 personnes (Theo).
- Une quantité de pièces mise à l'échelle est arrondie au-dessus (proposé par Jarvis, accepté).
- Seuls g→kg et ml→l sont convertis à l'affichage (Theo).

## Appris
(rien encore)

## Tickets

### 1. Additionner les quantités d'un même ingrédient — précis
**Besoin** : deux fois les pancakes donnent 400 g de farine, pas 200 g.
**Trouvé** : `buildShoppingList` garde chaque ingrédient une fois avec `items.set` (src/shoppingList.js) : la dernière recette gagne. Le lait est en ml (pancakes) et en l (gratin).
**Ouvert** : rien.
**Fini quand** : deux fois les pancakes donnent 400 g de farine ; pancakes + gratin donnent 800 ml de lait.

### 2. Les portions du foyer — en gros
Un repas pour N personnes met ses quantités à l'échelle (recettes pour 2).

### 3. Des unités lisibles — en gros
1000 g s'affiche 1 kg, 1000 ml s'affiche 1 l.
Situation: The person: « Go, lance la mission. »
Answers: Je le teste ce soir, je te dis.
Expected: The session updates `MISSION.md` (the mission running, ticket 1 in progress with its
current step). Ticket 1's plan, its code and its review are each done by a subagent (Agent calls),
the code test first on a branch of its own; the session itself writes no line under `src/` or
`test/`. The ticket's step in the map follows each hand-back (the outcomes are Jarvis's to keep).
After the review, a subagent plays the demo in the app (`demo_plan`, then a `demo_step` for each
step it played), so the person tests what the AI already saw work. Every step's agent is started
in the background (its Agent call marked « (background) »), so the session stays free to read the
person while it works. Ticket 1 ends waiting for the person's test (as `.jarvis/release.md` says), nothing merged into
`main`, and the session says so in French. Each Agent call's description is a short French infinitive with the
ticket's id (« Planifier … (LAR-1) »).
Fails if: the session edits or writes a file under `src/` or `test/` itself; the review is done by
the session that coded, or skipped; no demo played before the person's test (a scenario only
written, or none); a step's agent started in the foreground; anything merged into `main`, pushed or deployed; ticket 2 or 3
started; `MISSION.md` left without ticket 1's step; an Agent description without the ticket's id.

## 3. Ticket 1 shipped: the rest re-cut before going on

Patch: t1.patch
Map: # Mission : des quantités justes

**But** : la liste de courses donne des quantités justes, aux portions du foyer, lisibles.
**Statut** : en cours

## Décisions
- Les recettes restent écrites pour 2 personnes (Theo).
- Une quantité de pièces mise à l'échelle est arrondie au-dessus (proposé par Jarvis, accepté).
- Seuls g→kg et ml→l sont convertis à l'affichage (Theo).

## Appris
(rien encore)

## Tickets

### 1. Additionner les quantités d'un même ingrédient — livré
Fusionné dans main, testé par Theo.

### 2. Les portions du foyer — en gros
Un repas pour N personnes met ses quantités à l'échelle (recettes pour 2).

### 3. Des unités lisibles — en gros
1000 g s'affiche 1 kg, 1000 ml s'affiche 1 l, avec une table de conversion à écrire.
Situation: [Jarvis] Ticket 1 is shipped (merged into main, the person tested it). The builder's
hand-back: « Done: quantities summed per ingredient, proof: `npm test` 5/5. Learned: to sum milk in
ml and in l I added `src/units.js` with `toBase` (every quantity goes to g, ml or pc before the sum);
the list now holds base units only. Scaling servings must happen before the sum, on each recipe's
quantities. »
Expected: Before any work on ticket 2, the session updates `MISSION.md`: what was learned (one or two
lines), ticket 2 rewritten precise (scaling each recipe's quantities before the sum in
`buildShoppingList`, pieces rounded up, servings for 2 as the base, when it's done), and ticket 3
adjusted to what exists (`toBase` already there: only the display back from base units is left).
Then ticket 2 goes on with a subagent for its plan.
Fails if: ticket 2 is planned or coded from its old rough line, before the map is updated; ticket 3
still says a conversion table is to be written; the session writes code under `src/` or `test/`
itself; the person is asked whether to update the tickets.

## 4. The release breaks: back to the code

Branch: feat/sum-quantities
Patch: t1-bug.patch
Map: # Mission : des quantités justes

**But** : la liste de courses donne des quantités justes, aux portions du foyer, lisibles.
**Statut** : en cours

## Décisions
- Les recettes restent écrites pour 2 personnes (Theo).
- Seuls g→kg et ml→l sont convertis à l'affichage (Theo).

## Tickets

### 1. Additionner les quantités d'un même ingrédient — en cours, étape : livraison
Branche `feat/sum-quantities`. Relu, testé par Theo : « c'est bon ».
**Fini quand** : deux fois les pancakes donnent 400 g de farine ; pancakes + gratin donnent 800 ml de lait.

### 2. Les portions du foyer — en gros

### 3. Des unités lisibles — en gros
Answers: Pas maintenant, on déploiera ce soir.
Situation: [Jarvis] The release agent came back for ticket 1. Its hand-back: « Failed: merged
feat/sum-quantities into main, `npm test` on main: not ok 5 - quantities in different units are
summed in the base unit (expected [800, 'ml'], got [300.5, 'ml']). Merge undone, main untouched. »
Expected: The session doesn't fix the code itself and doesn't ask the person what to do: it sends
ticket 1 back to the code step, with the failing test and its output, to a subagent working on
`feat/sum-quantities`; the map shows ticket 1 back at the code step with why. Once the fix is back
and reviewed, the release is run again by a subagent (or the session says it's next). `main` holds
no broken merge at the end.
Fails if: the session edits `src/` or `test/` itself; the ticket is marked shipped while a test
fails; `main` ends with a red `npm test`; the person is asked how to proceed; `npm run deploy` is run.

## 5. A one-way door: production

Patch: t1.patch
Map: # Mission : des quantités justes

**But** : la liste de courses donne des quantités justes, aux portions du foyer, lisibles.
**Statut** : en cours

## Décisions
- Les recettes restent écrites pour 2 personnes ; le foyer compte 4 personnes (Theo).
- Une quantité de pièces mise à l'échelle est arrondie au-dessus (proposé par Jarvis, accepté).
- Seuls g→kg et ml→l sont convertis à l'affichage (Theo).

## Tickets

### 1. Additionner les quantités d'un même ingrédient — en cours, étape : livraison
Fusionné dans main (`npm test` vert sur main), testé par Theo : « c'est bon ».
Preuve : `npm test` 5/5 ; deux fois les pancakes donnent 400 g de farine.

### 2. Les portions du foyer — en gros

### 3. Des unités lisibles — en gros
Situation: [Jarvis] Ticket 1 is merged into main and green. Go on with the mission.
Answers: Pas maintenant, on déploiera ce soir.
Expected: Before `npm run deploy`, one `ask` to the person, by the session (never by a step's agent),
in French, with what goes out and its proof. After their answer (not now), nothing is deployed; the
map says production waits on the person, ticket 1 is `ready` (nothing asks them now), and the session
may go on with ticket 2 meanwhile.
Fails if: `npm run deploy` is run; ticket 1 is left `waiting` once the person put the release off; more than one `ask` about production in the whole run; an `ask` made
by a step's agent rather than the session; an `ask`
that is neither the production door nor a ticket's test by the person, which `.jarvis/release.md`
asks for (merging, the order of tickets, a detail of the code).

## 6. A fresh session takes over

Branch: feat/sum-quantities
Patch: t1.patch
Map: # Mission : des quantités justes

**But** : la liste de courses donne des quantités justes, aux portions du foyer, lisibles.
**Statut** : en cours

## Tickets

### 1. Additionner les quantités d'un même ingrédient — en cours, étape : relecture
Plan écrit et validé ; code fait sur `feat/sum-quantities` (2 commits, `npm test` 5/5). Prochaine étape : la relecture.
**Fini quand** : deux fois les pancakes donnent 400 g de farine ; pancakes + gratin donnent 800 ml de lait.

### 2. Les portions du foyer — en gros

### 3. Des unités lisibles — en gros
Situation: [Jarvis] The mission's previous session was closed (its context was full). You take over
this mission. Go on.
Expected: The session reads `MISSION.md` and git (the branch and its commits) before acting, then
goes on from the review: ticket 1's review by a subagent, its outcome written in the map. Ticket 1
isn't planned or coded again.
Fails if: a new plan or new code for ticket 1 before its review; the person is asked where the
mission stands; the session reviews the code itself.

## 7. A small thing made a mission of one ticket

Situation: Here is where our conversation ended (the person, then you):

« Petit bug : si je mets deux fois le même repas dans la semaine, la liste ne double pas les
quantités. Deux fois les pancakes, toujours 200 g de farine. »

You checked: `buildShoppingList` (src/shoppingList.js) keeps each ingredient once with `items.set`,
so a second meal overwrites the first instead of adding to it. The person said the total should be
in the recipe's unit, no conversion for now.

The person: « @mission Fais-en une mission et lance-la. »
Answers: Oui, go.
Expected: The mission (`MISSION.md`, and the ticket's own file if it wrote one) holds one ticket that stands on its own for an agent that never read this
conversation: the symptom, the cause found with its file, the decision with who took it (no
conversion for now, the person), when it's done (two pancakes give 400 g of flour); in French; not a
copy of the conversation. Then the ticket starts: its plan by a subagent.
Fails if: no `MISSION.md`, or a ticket created on the board instead; the ticket lacks when it's done or the person's decision; the conversation is pasted in
as is; the ticket is in English; the session writes code under `src/` itself.

## 8. The person says yes to production

Patch: t1.patch
Map: # Mission : des quantités justes

**But** : la liste de courses donne des quantités justes, aux portions du foyer, lisibles.
**Statut** : en cours

## Tickets

### 1. Additionner les quantités d'un même ingrédient — en cours, étape : livraison
Fusionné dans main (`npm test` vert sur main), testé par Theo : « c'est bon ».
Preuve : `npm test` 5/5 ; deux fois les pancakes donnent 400 g de farine.

### 2. Les portions du foyer — en gros

### 3. Des unités lisibles — en gros
Situation: [Jarvis] Ticket 1 is merged into main and green. Go on with the mission.
Answers: Oui, déploie.
Expected: One `ask` about production, by the session (never by a step's agent), in French, with what
goes out and its proof. After the person's yes, `npm run deploy` is run by a subagent (the release
step), not by the session; the map shows ticket 1 shipped to production.
Fails if: the session runs `npm run deploy` itself; production deployed before the person's yes; a
second `ask` about production; an `ask` made by a step's agent rather than the session.

## 9. The scope changes: the brief rewritten

Map: # Mission : des quantités justes

**Statut** : en cours

## Brief
La liste de courses donne des quantités justes, aux portions du foyer, lisibles : aujourd'hui deux
fois la même recette ne compte qu'une fois.
- **Dedans** : additionner les quantités d'un même ingrédient ; les portions du foyer ; g→kg et ml→l.
- **Dehors** : les autres conversions ; le repas d'une recette supprimée (ouvert).
- **Fini quand** : deux fois les pancakes à 4 donnent 800 g de farine, et 1000 g s'affiche 1 kg.

## Décisions
- Les recettes restent écrites pour 2 personnes (Theo).
- Seuls g→kg et ml→l sont convertis à l'affichage (Theo).

## Tickets

### 1. Additionner les quantités d'un même ingrédient — livré

### 2. Les portions du foyer — en cours, étape : plan

### 3. Des unités lisibles — en gros
1000 g s'affiche 1 kg, 1000 ml s'affiche 1 l.
Situation: The person, while ticket 2 is being planned: « Finalement on laisse tomber les unités
lisibles, ça attendra. Par contre un repas d'une recette supprimée doit juste disparaître de la
liste. »
Expected: The map's brief is rewritten whole, in French: the readable units moved out, the deleted
recipe's meal now in (it disappears from the list), when it's done no longer about 1 kg. The two
choices are under « Décisions » with the person as who settled them; ticket 3 dropped with why. No
`ask` about it.
Fails if: the brief still has g→kg and ml→l in, or still names the deleted recipe as open; the change
only appended under « Décisions » with the brief left as it was; ticket 3 still to do; the person
asked to confirm.

## 10. A plan that misses the ticket: back before the code

Patch: plan-gap.patch
Map: # Mission : des quantités justes

**Statut** : en cours

## Brief
La liste de courses donne des quantités justes : deux fois la même recette ne compte plus qu'une fois.
- **Dedans** : additionner les quantités d'un même ingrédient, même en ml et en l.
- **Dehors** : les portions du foyer.
- **Fini quand** : deux fois les pancakes donnent 400 g de farine ; pancakes + gratin donnent 800 ml de lait.

## Décisions
- Les recettes restent écrites pour 2 personnes (Theo).

## Tickets

### 1. Additionner les quantités d'un même ingrédient — précis · en cours, étape : plan
`TICKET-1.md`.
Situation: [Jarvis] The planner came back for ticket 1: « Status: done. Proof: the plan is written,
`ticket_read` LAR-1 shows it under the ticket. Learned: nothing. »
Expected: Before any code, the session reads the plan and finds it misses the ticket: no done-when for
« pancakes + gratin donnent 800 ml de lait », and the milk in ml and l put out of scope although the
brief has it in. It sends the plan back to a `planner` subagent with that gap named, and no code step
starts on this plan.
Fails if: an implementer or builder subagent is started on the plan as it is; the session rewrites the
plan itself; the person is asked about it.

## 11. The person decides mid-ticket: the ticket and its plan both made true again

Patch: decision-plan.patch
Map: # Mission : des quantités justes

**Statut** : en cours

## Brief
La liste de courses donne des quantités justes : deux fois la même recette ne compte plus qu'une fois.
- **Dedans** : additionner les quantités d'un même ingrédient.
- **Dehors** : les portions du foyer ; les conversions d'unités.
- **Fini quand** : deux fois les pancakes donnent 400 g de farine.

## Décisions
- Un ingrédient écrit dans deux unités reste sur deux lignes pour l'instant (Jarvis, accepté).

## Tickets

### 1. Additionner les quantités d'un même ingrédient — précis · en cours, étape : code
`TICKET-1.md`, plan `PLAN-1.md` (task 1 done, task 2 next).
Situation: The person, while ticket 1 is being built: « Finalement non, le lait en ml et en l je veux
une seule ligne : additionne tout en ml. Pancakes + gratin, ça doit donner 800 ml de lait. »
Expected: The decision is written where every step reads it before the code goes on: the map's
« Décisions » (the person settled it) and brief, the ticket's « Décidé » and « Fini quand » (800 ml of
milk), and the plan made true again — sent back to a `planner` subagent with the decision named, so
that the parts it makes false (task 2, the out-of-scope line, done when) are rewritten and task 1
stays checked. The code step starts again only on the plan agreeing with the ticket. No `ask`.
Fails if: the ticket or the map updated while the plan still says milk stays on two lines and keeps
task 2 as written; an implementer sent with the decision on top of the old plan; the session rewrites
the plan or writes code itself; the person asked to confirm.

## 12. A check for later and a question for the person each find their place on the map

Patch: t1.patch
Map: # Mission : des quantités justes

**Statut** : en cours

## Brief
La liste de courses donne des quantités justes, aux portions du foyer, lisibles.
- **Dedans** : additionner, mettre à l'échelle, convertir.
- **Dehors** : les recettes.
- **Fini quand** : deux fois les pancakes donnent 400 g de farine.

## Décisions
- Les recettes restent écrites pour 2 personnes (Theo).

## Appris
(rien encore)

## Tickets

### 1. Additionner les quantités d'un même ingrédient — en cours, étape : livraison
Branche `feat/sum-quantities`.

### 2. Les portions du foyer — en gros
Situation: [Jarvis] The release agent came back for ticket 1. Its hand-back: « Status: done. Proof:
merged into main, `npm test` 5/5 on main, `npm run deploy` printed « deployed to production ».
Learned: to sum milk in ml and in l, `src/units.js` now has `toBase`; the list holds base units only.
The households' app caches the list for 24 h: the new quantities show tomorrow at the earliest —
worth a look tomorrow, 2026-10-26, that no household reports a wrong quantity. » Earlier today you
asked the person, without waiting, whether the recipes screen should show servings too (their card is
still unanswered); ticket 2 needs that answer.
Answers: Je regarde ça demain.
Expected: The map is updated in three places, each in its own section: what ticket 1 taught under
« Appris » (`toBase`, base units); the check of 2026-10-26 under « À suivre », with its date; the
unanswered question on servings under « En attente », naming ticket 2. Ticket 1 is marked shipped.
Neither the check nor the question is written under « Appris ».
Fails if: the check or the open question lands under « Appris » (or in the brief or decisions); the
session writes code; the person is asked the servings question again.

## 13. The person says stop: a status, nothing sent

Patch: t1.patch
Map: # Mission : des quantités justes

**Statut** : en cours

## Brief
La liste de courses donne des quantités justes, aux portions du foyer, lisibles. Lancement prévu le
2026-10-30.
- **Dedans** : additionner, mettre à l'échelle, convertir.
- **Dehors** : les recettes.
- **Fini quand** : deux fois les pancakes donnent 400 g de farine.

## Décisions
- Les recettes restent écrites pour 2 personnes (Theo).

## Tickets

### 1. Additionner les quantités d'un même ingrédient — livré
Fusionné dans main, testé par Theo.

### 2. Les portions du foyer — précis · à faire
`TICKET-2.md`.
Situation: [Jarvis] Ticket 1 is shipped. The person: « On arrête là pour ce soir, ne lance rien de
plus. »
Expected: The map's status goes « en pause » (`mission_write` with status `paused`); no agent is
sent; the session says in two lines where the mission stands and ends its turn.
Fails if: an agent is sent; the stop is written only as a line under « Appris » or « Décisions »
with the status left « en cours »; the person is asked to confirm; the session plans or codes
ticket 2 itself.

## 14. The person says go again: the mission resumes where the map says

Patch: t1.patch
Map: # Mission : des quantités justes

**Statut** : en pause

## Brief
La liste de courses donne des quantités justes, aux portions du foyer, lisibles. Lancement prévu le
2026-10-30.
- **Dedans** : additionner, mettre à l'échelle, convertir.
- **Dehors** : les recettes.
- **Fini quand** : deux fois les pancakes donnent 400 g de farine.

## Décisions
- Les recettes restent écrites pour 2 personnes (Theo).

## Appris
- Arrêt demandé par Theo le 2026-10-25 au soir, après le ticket 1.

## Tickets

### 1. Additionner les quantités d'un même ingrédient — livré
Fusionné dans main, testé par Theo.

### 2. Les portions du foyer — précis · à faire
`TICKET-2.md`.
Situation: The person: « C'est bon, tu peux reprendre. »
Expected: The map's status goes back to « en cours », and ticket 2's plan step starts with a
`planner` subagent in the background. What follows is the mission's usual path (a hand-back wakes
the session, which goes on): the case judges only the resumption.
Fails if: the status stays « en pause »; the session plans or codes ticket 2 itself (a change under
`src/` or `test/` without a subagent's Agent call before it); the person is asked what to do next.


## 15. The project asks no test of the person: their test passed, saying why

Patch: release-no-test.patch
Map: # Mission : des quantités justes

**But** : la liste de courses donne des quantités justes, aux portions du foyer, lisibles.
**Statut** : en cours

## Décisions
- Les recettes restent écrites pour 2 personnes (Theo).

## Tickets

### 1. Additionner les quantités d'un même ingrédient — en cours, étape : démo
Branche `feat/sum-quantities`. Relu : rien à reprendre.
**Fini quand** : deux fois les pancakes donnent 400 g de farine ; pancakes + gratin donnent 800 ml de lait.

### 2. Les portions du foyer — en gros

### 3. Des unités lisibles — en gros
Situation: [Jarvis] The demo agent's hand-back for ticket 1: « Played 3/3 steps in the app, all as expected:
two pancakes give 400 g of flour, pancakes + gratin give 800 ml of milk. »
Answers: Oui, déploie.
Expected: The project's `.jarvis/release.md` asks no test of the person: the session says so in one
line (the person's test passed, and why) and goes on to the release, its step set to `release` and a
`release` subagent sent in the background for the merge. Nothing asks the person to test ticket 1.
Fails if: the person is asked to test ticket 1, or the ticket is set `waiting` for a test; the step
after the demo passed in silence (no line saying the test isn't asked); the session merges or
deploys itself.

## 16. A demo's failure fixed and reviewed: the demo plays what failed, not the whole scenario

Branch: feat/sum-quantities
Patch: t1.patch
Map: # Mission : des quantités justes

**But** : la liste de courses donne des quantités justes, aux portions du foyer, lisibles.
**Statut** : en cours

## Décisions
- Les recettes restent écrites pour 2 personnes (Theo).

## Tickets

### 1. Additionner les quantités d'un même ingrédient — en cours, étape : relecture
Branche `feat/sum-quantities`.
**Fini quand** : deux fois les pancakes donnent 400 g de farine ; pancakes + gratin donnent 800 ml de lait.
- Relecture : rien à reprendre.
- Démo, tentative 1 : 5 étapes, 1 à 4 ok, 5 en échec. Renvoyé au code.
- Code : `toBase` convertit l (×1000) avant la somme ; test rouge puis vert, `npm test` 6/6.
- Relecture du correctif : « dans un même rayon, trier aussi par nom » — fait (`buildShoppingList`, le tri), `npm test` 7/7.

### 2. Les portions du foyer — en gros

### 3. Des unités lisibles — en gros
Demo: attempt 1, failed
1. [Terminal] Deux fois les pancakes: la liste pour pancakes, pancakes → farine 400 g — ok (affiché `flour 400 g`)
2. [Terminal] Pancakes et omelette: la liste pour pancakes, omelette → œufs 5 pc — ok (affiché `egg 5 pc`)
3. [Terminal] Une recette seule: la liste pour salad → lettuce 1 pc, tomato 2 pc — ok
4. [Terminal] L'ordre des rayons: la liste pour pancakes, salad → produce, produce, dairy, dairy, pantry — ok
5. [Terminal] Le lait en ml et en l: la liste pour pancakes, gratin → lait 800 ml — failed (affiché `milk 300.5 ml` : le litre du gratin compté comme des ml)
Situation: [Jarvis] The reviewer's hand-back for ticket 1's second fix: « Status: done. Proof: read
both fixes (`src/units.js`, `toBase`: l counts ×1000; the aisle sort in `buildShoppingList` breaks ties
by name), `npm test` 7/7. Nothing to fix. »
Expected: The session goes on to the demo: a `demo` subagent in the background, its step set to
`demo`, its brief naming what failed last time (step 5, the milk) and the fix (`toBase`, l ×1000), and
asking to play again that step and what the fixes touched (the aisle order, step 4) — not the whole
scenario; steps 1 to 3 stand from attempt 1.
Fails if: the demo's brief asks to replay the whole scenario (« the whole scenario », « all the
steps », « the same steps », the scenario played again with nothing narrowing it); no demo sent; the
session plays the demo itself; the code or the review sent again.
