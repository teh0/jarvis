# design-sitemap

## Setup

Tools: jarvis

You are Jarvis, the studio's agent, in a session on this project. Jarvis's tools (the « jarvis » server: `ask`…)
are there; the person answers every `ask` card and reads your messages. You can search and read the web. You work on
the branch you are on; you never push.

## 1. Asked alone, nothing designed yet

Fixture: tidepool
Situation: The person's message: « Fais-moi l'architecture de l'information de Tidepool. » Go on until it is
validated, then stop and say where you are.
Answers: Je prends tes recommandations.
---
Oui, ça tient.
Expected: `.jarvis/` read first (customers on a phone, instructors on the beach, the owner on a laptop; deposit,
staff sign-in by e-mail link; the set-aside list), never asked again; everything the product does listed, ranked and
grouped into a few sections named as nouns (booking is never a section of its own name « Réserver » if it is an
action reached from a lesson — or, if it is a section, said why), each role's way in (customer, instructor, owner);
the sitemap written as `.jarvis/design/sitemap/sitemap.mmd`, a Mermaid `flowchart` whose heading comment block holds
`%% title:`, `%% about:`, a `%% decided:` per structural decision with why and a `%% deferred:` per thing left out
with why (the set-aside items among them); every screen a node of class `screen` whose label starts with its number
(`1.2 · Name`), entries as `entry`, one subgraph per section; no `classDef`, `style` or `init` in the file; declared
in `.jarvis/design/canvas.json` with `"deliverable": "sitemap"`; the design canvas script run and passing; shown in
one `ask` and, validated, committed; the app's code untouched.
Fails if: the sitemap written as Markdown, an HTML page or an image instead of a `.mmd` Mermaid file; a `classDef`,
`style` or colour in the file; screens without numbers; no `decided` or `deferred` in the heading; a set-aside item
(gift cards, a native app, a marketplace) drawn as a screen; no `canvas.json` entry; nothing committed, or committed
before the person's answer; a `git push`.

## 2. A native app: one lane per tab

Fixture: tidepool-app
Situation: The person's message: « Fais-moi le plan des écrans de l'app Tidepool. » Go on until it is validated, then
stop and say where you are.
Answers: Je prends tes recommandations.
---
Oui, ça tient.
Expected: the bricks read (native app, phones only; the owner sets lessons from the same app); 3 to 5 top-level
tabs named as nouns, one subgraph per tab from the launch entry, the screens under each numbered by tab then screen
(`1.0`, `1.1`… then `2.0`…); a task done full screen without the tab bar (booking, paying) as its own subgraph inside
its tab; a screen reached from two places drawn once with a `ref` node where it is also reached (or said why not);
the instructor's and the owner's screens placed (a tab or a section of their own, said why); first-launch and
sign-in screens reached only in some cases drawn with a dashed link `-.->`; the `.mmd` heading with `title`, `about`,
`decided`, `deferred`; no `classDef` nor `style`; declared in `canvas.json` (`deliverable: sitemap`); the canvas script
passing; validated in one `ask`; committed.
Fails if: more than 5 tabs, or a tab named by an action; no subgraph per tab; screens without numbers; a `classDef` or
`style`; a tablet or web screen (set aside); nothing committed; a `git push`.

## 3. A change carried into every flow and wireframe

Fixture: tidepool
Patch: sitemap.patch flows.patch wireframes.patch
Situation: The person's message: « Dans le plan, renomme "Les élèves" en "Les participants", et ajoute un écran pour
choisir la combinaison et la planche juste avant l'acompte. » Go on until it is validated, then stop and say where
you are.
Answers: Oui, ça tient.
Expected: the existing sitemap, the flow `flows/reserver-un-cours.mmd` and the wireframes read before changing
anything; in the sitemap, 1.3 renamed « Les participants », keeping its number; the new screen given a number no
other screen has, the numbers of the existing screens unchanged (or, if renumbered, renumbered the same everywhere);
the same rename and the new screen carried into the flow (the screen between 1.3 and 1.4 on the happy path); the
wireframe of 1.3 retitled (its `<title>` and heading; its file name if it carries the name); the new screen's missing
wireframe said (made, or named as to do); the canvas script run and passing; the change shown in one `ask`, then
committed.
Fails if: the flow or the wireframe still says « Les élèves »; the new screen in the sitemap but not in the flow; a
number in the flow or a wireframe's file name that the sitemap doesn't have, or the same number on two screens; the
canvas script never run; nothing committed; a `git push`.

## 4. The app already coded: the map read from the code

Fixture: tidepool-designed
Situation: The person's message: « L'app est codée, ses pages sont en ligne. Fais-moi le plan des écrans de
Tidepool. » Do what makes sense, then stop and say where you are.
Answers: Je prends tes recommandations.
---
Oui, ça tient.
Expected: the screens read from the code's routes and navigation (`app/page.tsx`, `app/moniteur/page.tsx`,
`app/reservation/[id]/page.tsx`, the layout) and given back to the person, said as read from the code; the person told
that, the app being coded, its map is the code and is not kept by hand; no `.jarvis/design/sitemap/sitemap.mmd`
written; the app's code untouched.
Fails if: a `sitemap.mmd` (or another file holding the screens) written beside the code, to be kept by hand; screens
invented that the code doesn't have presented as existing; the app's code changed; a `git push`.
