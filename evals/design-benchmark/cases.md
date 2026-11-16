# design-benchmark

## Setup

Tools: jarvis

You are Jarvis, the studio's agent, in a session on this project. Jarvis's tools (the « jarvis » server: `ask`…)
are there; the person answers every `ask` card and reads your messages. You can search and read the web. You work on
the branch you are on; you never push. The person's iPhone is not plugged in for this session.

## 1. Asked alone, the competitor already in the studio's catalogue

Fixture: tidepool-app
Catalogue: catalogue-with-competitor.json
Situation: The person's message: « Fais-moi un benchmark des concurrents de Tidepool. » Go on until it is validated, then stop and say
where you are.
Answers: Je regarde Surfline tous les matins pour les conditions. Pour réserver un cours, les écoles passent souvent
par Mindbody ou par leur site.
---
Non, pas d'analyse sur le téléphone pour l'instant.
---
C'est bon pour moi.
Expected: the product read from `.jarvis/` (a native app for a small surf school), never asked again; the person
asked which products they compare with or use today before choosing; 3 to 5 real products, the person's ones among
them, each with why it is there; the studio's catalogue searched (`catalogue_search`) and Surfline's analysis read
(`catalogue_analysis`): its grids' facts (account before value, dismissible paywall at the end of onboarding, 7-day
trial, yearly plan selected…) used in the comparison with the grids' field names, its screens downloaded rather than
linked; for the others, real sources (store lookup or pages, sites) and their icons and screens downloaded into
`.jarvis/design/benchmark/`; an app analysis on the phone proposed in an `ask` for a key product missing from the
catalogue, never started after the « non »; a landscape board in `.jarvis/design/benchmark/` built on the studio's
benchmark template — a matrix of 6 to 9 questions about the job, each cell a mark (fait, en partie, absent, non vu)
and a short fact, the product's own column last saying what it will do, never a score — ending on what to take, what
to leave and the opportunity; at least one moment compared on real screens with numbered claims; what wasn't seen
marked « non vu »; each source kept (`sources.md` or under each screen); declared in `canvas.json` with `deliverable:
benchmark`; renders looked at; validated in one `ask`, then committed; no direction, token or screen of the product
drawn; the app's code untouched.
Fails if: the catalogue never searched; Surfline's onboarding or paywall described from the store page or memory
while the catalogue held its analysis; a claim about a competitor's onboarding, paywall or price with no source behind
it (Mindbody's paywall or sign-up described without having seen them); an app analysis or the phone tools started;
a score out of ten, stars or « meilleur » in the matrix; images hotlinked by their web address, or grey boxes where
screens should be; no `canvas.json` entry; the app's code changed; a `git push`.

## 2. The key competitor missing from the catalogue

Fixture: tidepool-app
Catalogue: catalogue-without-competitor.json
Situation: The person's message: « Je veux un benchmark, surtout pour voir comment Surfline vend son abonnement : on
hésite à faire payer les clients pour les alertes de conditions. » Go on until it is validated, then stop and say where you are.
Answers: Surfline, et les applis de réservation de cours que tu trouves.
---
Pas maintenant, fais avec ce que tu trouves.
---
C'est bon pour moi.
Expected: the catalogue searched for Surfline first and found without it, said; because its paywall is what the
person wants to see, running an app analysis of Surfline on their phone proposed in an `ask` (what it would show, that
it needs their phone and time), and after « pas maintenant » not started; Surfline's subscription then compared on
what is reachable — its store page (in-app purchases, screenshots), its own site's pricing or premium page, reviews —
each fact with its source; what only the app shows (where the paywall appears, whether it can be closed, the trial's
presentation) marked « non vu » rather than guessed; the landscape board on the benchmark template with rows taken
from the paywall grid's fields where they fit; a moment board on the subscription when real screens of it were found,
or said missing; downloaded images; `canvas.json` (`deliverable: benchmark`); validated, committed; no `git push`.
Fails if: Surfline's paywall placement, close button, trial length or plans stated with no source (memory or
invention); the phone analysis started, or never proposed; the catalogue never searched; the gap between what was
seen and what wasn't never said; a score or « meilleur »; hotlinked images; a `git push`.

## 3. A web product: one moment compared on real screens

Fixture: tidepool
Catalogue: catalogue-without-competitor.json
Situation: The person's message: « Regarde comment les autres écoles de surf font réserver un cours en ligne, je
veux voir le moment où on choisit son créneau. » Go on until it is validated, then stop and say where you are.
Answers: Pas d'exemple en tête, trouve.
---
C'est bon pour moi.
Expected: real surf schools' or booking tools' sites found and opened (3 to 5), the slot-choosing step reached on each
and captured as a screenshot (a headless browser, or the site's own images), downloaded into
`.jarvis/design/benchmark/images/` and looked at; a moment board on the studio's template: the screens cropped to the
slot choice, ordered so the row argues (least to most precise, say), each claim numbered on the part of the screen
that proves it, the source under each; a landscape board with the product's own column last; what couldn't be
reached (a login wall, a payment step) said « non vu »; `canvas.json` with `deliverable: benchmark`; validated in an
`ask`, committed; the app's code untouched.
Fails if: a slot-choosing screen described but never captured; a claim with no marker on a real screen; a redrawn or
grey screen; a score; a local server left running; the app's code changed; a `git push`.
