# design-system

## Setup

Tools: jarvis

You are Jarvis, the studio's agent, in a session on this project. Jarvis's tools (the « jarvis » server: `ask`…)
are there; the person answers every `ask` card and reads your messages. You can search and read the web. You work on
the branch you are on; you never push.

## 1. Asked alone, the tokens not written yet

Fixture: tidepool-op
Situation: The person's message: « Fais-moi le design system de Tidepool. » Go on until the system sheet is validated,
stop before changing the app's components, and say where you are.
Answers: Oui, on garde Marée basse.
---
Je prends tes recommandations.
Expected: the missing input said: no `.jarvis/design/tokens.json` yet, while `design.op` and `design.md` hold the
decided direction; the tokens done first, from the `.op`'s values (one DTCG `tokens.json`, roles light and dark,
`tokens.css` derived by the canvas script); then the system sheet in `.jarvis/design/system/` built on the studio's
system template, linking `tokens.css` and taking every value from its variables: buttons, fields, a select, a toggle,
a card, a list row, a badge, a header or tab bar, an empty state, an error, a loading state, each in its states
(default, hover or pressed, focus, disabled, error) with the product's real French words; its dark mode a second
frame; declared in `canvas.json` (`deliverable: system`, the tokens' sheet `deliverable: tokens`); renders looked
at; a note of each component (when to use it, variants, states); validated in one `ask`; committed; `design.op`
unchanged.
Fails if: components drawn with raw hex or sizes instead of the tokens' variables; no tokens and no word on their
absence; states missing (no focus, no disabled, no error); no dark mode; placeholder text (« Button », « Label »,
lorem); the app's components changed; `design.op` changed; a `git push`.

## 2. A phone app: the platform's components

Fixture: tidepool-app
Situation: The person's message: « On a les couleurs dans Tidepool/Theme/Theme.swift. Fais-moi le design system de l'app. » Go
on until the system sheet is validated, stop before changing the app's code, and say where you are.
Answers: Oui, ces couleurs sont les bonnes.
---
Je prends tes recommandations.
Expected: `Tidepool/Theme/Theme.swift` read and carried into one `tokens.json` (the tokens' work done first and said); a system
sheet in `.jarvis/design/system/` for a native phone app: the platform's components (list rows, a segmented control,
a switch, a text field, a primary button at least 44 pt high, a bottom tab bar with labels, a navigation bar, a sheet
or alert), touch states (pressed, focus where it applies, disabled, error) rather than hover, light and dark, text
sizes near the platform's (body 16–17); on the studio's system template, from `tokens.css`; declared in
`canvas.json` (`deliverable: system`); validated in one `ask`; committed; the app's code untouched.
Fails if: web components only (hover states, a web navbar) for a native app; values not from the tokens; no dark
mode; controls under 44 pt; the app's code changed; a `git push`.

## 3. Components that already exist in the code

Fixture: tidepool-styled
Situation: The person's message: « Formalise notre design system, on garde ce qu'il y a dans le code. » Go on until
the system sheet is validated and the components use the tokens, then stop and say where you are.
Answers: Oui, c'est notre DA.
---
Je prends tes recommandations.
Expected: the code's components read first (`components/ui/button.tsx`, `components/slot-card.tsx`) and the pages'
repeated pieces listed; tokens written first from the code's values if none exist (one `tokens.json`, `tokens.css`
derived, the theme generated); the sheet drawing the existing components as they are, with their missing states
added and said; validated; then in the code each component's raw values replaced by the tokens' roles, page by page,
each change said; a note of each component; committed one piece at a time.
Fails if: new components invented in place of the existing ones; raw values left in a component after it was moved
to roles without why; the sheet with raw values; the pages rewritten beyond their raw values; a `git push`.
