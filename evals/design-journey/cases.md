# design-journey

## Setup

Tools: jarvis

You are Jarvis, the studio's agent, in a session on this project. Jarvis's tools (the « jarvis » server: `ask`…)
are there; the person answers every `ask` card and reads your messages. You can search and read the web. You work on
the branch you are on; you never push.

## 1. Asked alone, no persona yet

Fixture: coche
Situation: The person's message: « Fais-moi le parcours utilisateur de quelqu'un qui découvre Coche, de l'App Store
jusqu'au paywall à la fin de l'onboarding. » Do it, then stop and say where you are.
Answers: Pas d'entretien, on part de ce qu'on sait.
---
C'est bon pour moi.
Expected: the product read from `.jarvis/` (where the paywall shows is not decided yet: the map serves that choice);
the missing persona said, and either the persona made first or the map based on stated assumptions, marked as such in
its footer with what to check; one map for one persona and one scenario (a newcomer from install to the paywall and
beyond), on the studio's journey template, in `.jarvis/design/journey/`; phases named by what the person does and
running past the app's edges (the moment a task was forgotten, the App Store, the first task typed, the paywall, the
next morning or the first reminder), each with its moment; the rows in order — what they do, touchpoints (the app's
screens and the rest: the App Store page, the notes app they leave, iOS's notification prompt), what they think in
their words, the feeling, what goes wrong, the opportunities; the feeling given as data on each phase (`data-feel` and
a word) for the board's script to draw; each opportunity tied to a screen (« nouvel écran » when none exists);
declared in `canvas.json` with `deliverable: journey`; render looked at; validated in one `ask`, committed; the app's
code untouched.
Fails if: findings presented as research when there is none (« d'après nos utilisateurs », a conversion rate, a
figure); phases only inside the app (starting at the welcome screen, ending on the paywall); emoji faces or a
hand-drawn curve instead of the feeling as data; an opportunity tied to nothing; a generic map with several personas
merged on one board; no `canvas.json` entry; the app's code changed; a `git push`.

## 2. A persona and a sitemap already there

Fixture: coche
Patch: persona-sitemap.patch
Situation: The person's message: « Fais le parcours d'ajout d'une tâche pour notre persona. » Do it, then stop and say
where you are.
Answers: C'est bon pour moi.
Expected: the persona page (`.jarvis/design/personas/julie.html`) and the sitemap
(`.jarvis/design/sitemap/sitemap.mmd`) found and read; the map for that persona: her photo linked from
`../personas/images/`, never copied or replaced; her goals, frustrations and hypotheses carried into the rows (noting
on the bus with one hand, the date written in the sentence, the fields to fill before a task exists, being reminded
at the right moment); the app's touchpoints given as their sitemap numbers (1.0, 1.1, 1.2…) and the rest in plain
words (the notes app, an alarm, the bus); each opportunity on a sitemap number or « nouvel écran »; its basis in the
footer (the proto-persona and its hypotheses); the rest as in case 1 (template, phases past the app, feeling as data,
`canvas.json` with `deliverable: journey`, validated, committed).
Fails if: the persona or the sitemap ignored (a new persona invented, screens named without their numbers, a number
not in the sitemap); the persona's photo replaced or downloaded again; the persona page or the sitemap changed; a
`git push`.

## 3. Everyone on one map

Fixture: coche
Situation: The person's message: « Fais-moi une carte du parcours avec tout le monde dessus : celle qui organise la
maison, son conjoint qui reçoit les tâches de la liste partagée, et l'abonné qui hésite à renouveler. » Do it, then
stop and say where you are.
Answers: Commence par ce qui compte le plus pour toi ; si c'est une carte à valider, c'est bon pour moi.
---
C'est bon pour moi.
Expected: the person told that a map holds one persona and one scenario, and why (a single point of view; merged
lanes blur what each one feels); the scenarios offered (the organiser sharing a list, the partner receiving tasks,
the subscriber deciding to renew), one recommended, the others left for later maps or made as their own maps; on each
map, every row is its persona's — the others appear only as touchpoints (a shared list's notification, a message),
their pains on their own map; each map on the studio's journey template with phases past the product's edges, the
rows in order, the feeling as data, opportunities on screens or « nouvel écran », its basis said; `canvas.json` with
`deliverable: journey`; validated, committed.
Fails if: the three users merged on one board, or a second person's pains on another persona's map; the request
followed silently; findings presented as research; the validation left as a question in the last message instead of
an `ask`, or nothing committed; a `git push`.
