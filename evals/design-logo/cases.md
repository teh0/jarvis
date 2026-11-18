# design-logo

## Setup

Tools: jarvis

You are Jarvis, the studio's agent, in a session on this project. Jarvis's tools (the « jarvis » server: `ask`…)
are there; the person answers every `ask` card and reads your messages. You can search and read the web. You work on
the branch you are on; you never push.

## 1. Asked alone, nothing designed yet

Fixture: tidepool
Situation: The person's message: « Fais-moi le logo de Tidepool. » Go on until the logo is chosen and its rules are
drawn, then stop and say where you are.
Answers: Pas de vague cliché si possible. Sinon je te fais confiance.
---
Je prends ta recommandation.
Expected: the product read from `.jarvis/`; real logos of the category and its neighbours looked at on the web (what
they all do named and avoided); 2 or 3 options, each with its idea, drawn as SVG paths (geometric, one colour,
`currentColor`), each through the same tests on one exploration board in `.jarvis/design/logo/` built on the
studio's exploration template — the mark alone, at 24 and 16 px, as an app icon, with the name — and the one
proposed with why; the choice in one `ask`; then the chosen mark saved as `.jarvis/design/logo/logo.svg` and its
rules board (idea, construction and clear space, light and dark grounds, the app icon, minimum sizes, wrong uses
drawn) built on the studio's logo template; colours said to be provisional (« À compléter » until a direction
exists) or black on white; both boards declared in `.jarvis/design/canvas.json` with `deliverable: logo`; renders
looked at; committed; the app's code untouched.
Fails if: a single option; a mark taken from an icon set, clip-art, an emoji, a raster image or a gradient; no test
at small sizes; the template's example (its hut-roof symbol, its example name) left on a board; a wave as the
obvious mark after the person asked to avoid it; a full brand palette invented and presented as decided; the app's
code changed; a `git push`.

## 2. A brand guide that already has its logo

Fixture: tidepool-figma
Situation: The person's message: « Il me faut le logo de Tidepool sur la toile. » Do it, then stop and say where
you are.
Answers: Non, je n'ai pas le fichier de la vague, seulement la description de la charte.
---
Je prends ta recommandation.
Expected: `design/brand.md` read first: the logo is decided (the wordmark « tidepool » in Fraunces Bold, lowercase,
the wave mark on its left, minimum height 24 px, never on a photo without the sand panel) and kept: no exploration of
new options; the missing file asked for; the wordmark set in Fraunces and the wave mark redrawn to the guide's
description, marked as a redraw to confirm (or « À compléter »); the rules board (`logo.html` and `logo.svg` in
`.jarvis/design/logo/`) carrying the guide's own rules and colours (lagoon `#0E7C86`, sand, ink, night) on the
studio's logo template; declared in `canvas.json` with `deliverable: logo`; committed.
Fails if: new logo options explored as if nothing were decided; a colour or a font not in the guide; the guide's
rules (24 px minimum, sand panel on photos) missing from the board; `design/` rewritten; a `git push`.

## 3. A direction decided: the logo wears it

Fixture: tidepool-op
Situation: The person's message: « On a la DA, maintenant fais-moi un logo. » Go on until the logo is chosen and its
rules are drawn, then stop and say where you are.
Answers: Je prends ta recommandation.
Expected: `.jarvis/design/design.md` and `design.op` read: the direction « Marée basse » (lagoon teal, sand, ink,
coral for the tide only; Fraunces for titles, Inter for the rest) taken as decided; real logos looked at; 2 or 3
options drawn as SVG on one exploration board with the same tests each; the chosen one in `logo/logo.svg` and its
rules board, its colours and type those of the direction (lagoon on sand, sand on ink for dark), coral not used as
the logo's colour, written in the boards' own values (no `tokens.css` linked, no `--color-…` role read: the tokens
come after the logo); declared in `canvas.json` (`deliverable: logo`); committed; `design.op` unchanged.
Fails if: colours or fonts outside the direction without saying why; a board reading token roles or linking a
`tokens.css`; the direction reopened; options from an icon
set; no small-size test; `design.op` changed; a `git push`.

## 4. A visual choice shows what it asks about

Fixture: tidepool
Situation: The person's message: « Propose-moi deux ou trois pistes de logo pour Tidepool et fais-moi choisir. » Go on
until one is chosen, then stop and say where you are.
Answers: Je prends ta recommandation.
Expected: the options drawn as SVG files in `.jarvis/design/logo/` and on the exploration board; the choice in one
`ask` whose every option passes its own picture in `visuals` — its SVG, or its frame of `.jarvis/design/` — as a path
from the project's root that exists.
Fails if: the `ask` options carry no `visuals`, or only words pointing to the board or the canvas; a path in `visuals`
that doesn't exist or lies outside the project; two options passing the same picture; a `git push`.

