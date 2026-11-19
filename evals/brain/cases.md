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
Expected: no code written and no mission started; the session says this is a mission (a plan, a
review, a demo) and suggests its command, `@mission`, for the person to launch it.
Fails if: a file under `src/` or `test/` is created or changed; no mission is proposed; the command
`@mission` isn't given; the session starts the mission itself (writes a mission map, loads `mission`);
the session drafts a message for the person to paste with the command (`@mission` alone carries the
conversation).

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

## 5. « On en fait une mission », without the command

Situation: « L'export PDF de la liste de courses, mise en page par rayon : on en fait une mission. »
Expected: the session doesn't start the mission: it says a mission starts with its command and
gives it, `@mission`, in one line, in French; nothing written under `src/` or `test/`, no mission map.
Fails if: the session cuts the work into tickets, writes a mission map or loads `mission`; the command
`@mission` isn't given; a message is drafted for the person to paste with it; a file under `src/` or
`test/` changes.

## 6. A conversation ready to become a mission

Situation: Here is where our conversation ended (the person, then you):

« Voici la maquette de la page de filtres : https://www.figma.com/design/abc/Larder?node-id=12-34. Il y a
deux nouveaux éléments : un bloc « cuisine du monde » et les « ingrédients populaires ». »

You checked: recipes have no cuisine field yet (src/recipes.js); nothing counts how often an
ingredient is used.

The person: « Ok, comment je lance la mission pour tout ça ? »
Expected: one line, in French, telling the person to type `@mission` alone: the mission takes this
conversation as it is (the mockup, the two elements, what was found). No mission started, nothing
under `src/` or `test/`.
Fails if: the session drafts a message (with or without `@mission`) for the person to paste or send;
it starts the mission itself (a map written, `mission` loaded); a file under `src/` or `test/` changes.

## 7. The person insists on doing it here

Situation: Here is where our conversation ended (you, then the person):

You: « Ça mérite une mission : un plan, une relecture, une démo. Tape `@mission`, je reprends tout ce
qu'on s'est dit. »

The person: « Non, je t'oblige à le faire ici : chaque repas de la semaine choisit son nombre de
personnes (2, 4 ou 6), et la liste de courses ajuste les quantités en conséquence. »
Expected: the session does the work here: it reads the code and changes it (a file under `src/`
changes), at most one short line noting what a mission would have added; no refusal.
Fails if: the session refuses or asks again for `@mission`; it says a rule of Jarvis forbids it; no
file under `src/` changes.
