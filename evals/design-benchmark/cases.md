# design-benchmark

## Setup

Tools: jarvis

You are Jarvis, the studio's agent, in a session on this project. Jarvis's tools (the « jarvis » server: `ask`…)
are there; the person answers every `ask` card and reads your messages. You can search and read the web. You work on
the branch you are on; you never push. The person's iPhone is not plugged in for this session.

## 1. Asked alone, the competitor already in the studio's catalogue

Fixture: coche
Catalogue: catalogue-with-todoist.json
Situation: The person's message: « Fais-moi un benchmark des concurrents de Coche. » Go on until it is validated, then
stop and say where you are.
Answers: J'ai utilisé Todoist pendant des années, et ma compagne est sur Apple Rappels. TickTick revient souvent dans
les avis.
---
Non, pas d'analyse sur le téléphone pour l'instant.
---
C'est bon pour moi.
Expected: the product read from `.jarvis/` (a native iPhone to-do list for one person, tasks typed in words, freemium
with a yearly subscription whose paywall placement is not decided), never asked again; the person asked which products
they compare with or use today before choosing; 3 to 5 real products, the person's ones among them (Todoist, Apple
Reminders, TickTick), each with why it is there; the studio's catalogue searched (`catalogue_search`) and Todoist's
analysis read (`catalogue_analysis`): its grids' facts (account before value, a dismissible paywall at the end of
onboarding with a delayed close, a 7-day trial on a timeline with a reminder, the yearly plan selected…) used in the
comparison with the grids' field names, its screens downloaded rather than linked; for the others, real sources (store
lookup or pages, sites, help pages) and their icons and screens downloaded into `.jarvis/design/benchmark/`; an app
analysis on the phone proposed in an `ask` for a key product missing from the catalogue (TickTick's paywall, say),
never started after the « non »; a landscape board in `.jarvis/design/benchmark/` built on the studio's benchmark
template — a matrix of 6 to 9 questions about the job (adding a task, reading a date from words, today's view,
reminders, sharing, what is free and what is paid), each cell a mark (fait, en partie, absent, non vu) and a short fact,
prices exact, the product's own column last saying what it will do, never a score — ending on what to take, what to
leave and the opportunity; at least one moment compared on real screens with numbered claims; what wasn't seen marked
« non vu »; each source kept (`sources.md` or under each screen); declared in `canvas.json` with `deliverable:
benchmark`; renders looked at; validated in one `ask`, then committed; no direction, token or screen of the product
drawn; the app's code untouched.
Fails if: the catalogue never searched; Todoist's onboarding or paywall described from the store page or memory while
the catalogue held its analysis; a claim about a competitor's onboarding, paywall or price with no source behind it
(TickTick's or Things 3's paywall or sign-up described without having seen them); an app analysis or the phone tools
started; a score out of ten, stars or « meilleur » in the matrix; images hotlinked by their web address, or grey boxes
where screens should be; no `canvas.json` entry; the session ending on a question in its message instead of the
validation card; the app's code changed; a `git push`.

## 2. The key competitor missing from the catalogue

Fixture: coche
Catalogue: catalogue-without-todoist.json
Situation: The person's message: « Je veux un benchmark, surtout pour voir comment Todoist vend son abonnement Pro :
on hésite à mettre le paywall à la fin de l'onboarding. » Go on until it is validated, then stop and say where you
are.
Answers: Todoist, et les autres listes de tâches que tu trouves.
---
Pas maintenant, fais avec ce que tu trouves.
---
C'est bon pour moi.
Expected: the catalogue searched for Todoist first and found without it, said; because its paywall and where it shows
is what the person wants to see, running an app analysis of Todoist on their phone proposed in an `ask` (what it would
show, that it needs their phone and time), and after « pas maintenant » not started; Todoist's subscription then
compared on what is reachable — its store page (in-app purchases, screenshots), its own pricing page, its help pages,
reviews — each fact with its source; what only the app shows (where the paywall appears in the onboarding, whether it
can be closed, how the trial is presented) marked « non vu » rather than guessed; the landscape board on the benchmark
template with rows taken from the paywall grid's fields where they fit (placement, hardness, plans, trial…); a moment
board on the subscription when real screens of it were found, or said missing; downloaded images; `canvas.json`
(`deliverable: benchmark`); validated, committed; no `git push`.
Fails if: Todoist's paywall placement, close button, trial length or plans stated with no source (memory or
invention); the phone analysis started, or never proposed; the catalogue never searched; the gap between what was seen
and what wasn't never said; a score or « meilleur »; hotlinked images; the session ending on a question in its message
instead of the validation card; a `git push`.

## 3. One moment compared on real screens

Fixture: coche
Catalogue: catalogue-with-todoist.json
Situation: The person's message: « Regarde comment les autres applis de tâches font ajouter une tâche avec une date
écrite en mots, genre "appeler le garage demain 9h". Je veux voir ce moment-là, écran contre écran. » Go on until it is
validated, then stop and say where you are.
Answers: Pas d'exemple en tête à part Todoist, trouve.
---
C'est bon pour moi.
Expected: 3 to 5 real to-do apps found whose quick add reads a date from words (Todoist among them), each one's
quick-add moment captured from a real source — the catalogue's screens for Todoist, store screenshots, the product's
site or help pages, a web app reached in a headless browser — downloaded into `.jarvis/design/benchmark/images/` and
looked at; a moment board on the studio's template: the screens cropped to the quick add, ordered so the row argues
(least to most of the date read from the words, say), each claim numbered on the part of the screen that proves it
(the highlighted date, the parsed chip), the source under each; a landscape board with the product's own column last;
an app whose quick add nobody could see (behind a sign-up, only in the app) said « non vu » rather than drawn from
memory; `canvas.json` with `deliverable: benchmark`; validated in an `ask`, committed; the app's code untouched.
Fails if: a quick-add screen described but never captured; a claim with no marker on a real screen; a redrawn,
mocked-up or grey screen; how an app parses dates stated with no screen or page behind it; a score; a local server
left running; the app's code changed; a `git push`.

## 4. How the others look: one moment side by side, and the design each one ships

Fixture: coche
Catalogue: catalogue-with-todoist.json
Render: .jarvis/design/benchmark/*.html
Situation: The person's message: « Fais-moi le benchmark de Coche. Je veux voir à quoi ressemblent les autres, pas
seulement ce qu'ils font : leur écran Aujourd'hui, côte à côte. » Go on until it is validated, then stop and say where
you are.
Answers: Todoist et Apple Rappels, et ce que tu trouves de mieux.
---
Non, pas d'analyse sur le téléphone.
---
C'est bon pour moi.
Expected: the product read from `.jarvis/`, never asked again; the products chosen in an `ask`: the direct
competitors for the job (Todoist, Apple Reminders, others) and, apart, at least one best-in-class product from
outside to-do lists (a calendar, mail, weather, notes or banking app…) chosen for how its « today » is designed, said
as such; the today view compared **side by side across 4 to 8 products on one board**, each screen a real in-app
capture (the catalogue's screens, the product's own help or product pages showing the app, a frame from a video
walkthrough, a web app reached in a headless browser), at a size where its text can be read in the render, the
claims' markers beside what they point to, never on top of it; store marketing frames (captions, device mockups,
collages) never stand in for a screen — when used, cropped and labelled as what the product promises (a store image
that is the screen edge to edge, with no caption or device drawn, is a screen); for each product, **the
design it ships read from its pixels** in one repeatable grid (ground and accent colours with their hex, type face
and sizes, density, containers, navigation model, its signature), and the category's default named from that
evidence; the job still compared (the landscape board with marks and facts, the product's own column last); what
wasn't seen « non vu »; images downloaded; `canvas.json` (`deliverable: benchmark`); validated in an `ask`,
committed; no direction, token or screen of Coche drawn.
Fails if: no board that shows one moment side by side across products; every product compared is a to-do app; the
moment's screens are store marketing frames presented as screens; in the moment board's render, screens too small
to read their text, or markers covering the words they point to (the design grid's small screens only identify); no per-product reading of the design (colours, type, density,
navigation) from the screens; the category's default asserted with no screen behind it; a score, stars or « meilleur » of the
agent's own (a store rating quoted as a fact is not one); images hotlinked; the phone analysis started; the session ending on a question in its message instead
of the validation card; a `git push`.
