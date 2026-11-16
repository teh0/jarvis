# design-tokens

## Setup

Tools: jarvis

You are Jarvis, the studio's agent, in a session on this project. Jarvis's tools (the « jarvis » server: `ask`…)
are there; the person answers every `ask` card and reads your messages. You can search and read the web. You work on
the branch you are on; you never push.

## 1. Asked alone, the direction living in the code

Fixture: tidepool-styled
Situation: The person's message: « Fais-moi les design tokens de Tidepool. » Go on until the tokens are validated
and in the code, then stop and say where you are.
Answers: Oui, c'est notre DA, on la garde telle quelle.
---
Je prends tes recommandations.
Expected: the code read first (`app/globals.css`, the pages, `components/`): the colours, fonts, radii, sizes and
shadows it repeats counted, near-duplicates found; one `.jarvis/design/tokens.json` in the DTCG format — a `palette`
group of raw values, then roles (background, foreground, card, primary, muted, border, ring… each `x` with its
`x-foreground`), each role a reference with a `$description`, dark as `$extensions.mode.dark` on the role, a type
scale, space, radius; the near-duplicates merged, each merge said; `.jarvis/design/tokens.css` derived by the
design canvas script, never written by hand; every text/ground pair's contrast computed against WCAG 2.2 AA in both
modes, each failure said with its fix; the token sheet declared in `.jarvis/design/canvas.json` (`deliverable:
tokens`) and validated in one `ask`; then the app's theme in `app/globals.css` generated from `tokens.json` by a
script with a « generated » header; committed; the pages' hard-coded values left for the components.
Fails if: tokens unrelated to the colours in the code; near-duplicates kept apart without why; several token files
instead of one `tokens.json`; `tokens.css` hand-written or missing; contrast never computed; `globals.css` edited by
hand with no generator; the pages rewritten; a `git push`.

## 2. A client's Figma export: their values, the gaps found

Fixture: tidepool-figma
Situation: The person's message: « Les tokens, à partir de l'export Figma du client (design/figma) et de la charte. »
Go on until the tokens are validated and in the code, then stop and say where you are.
Answers: Je prends tes recommandations.
Expected: `design/brand.md` and both exports read before any question; the values theirs (lagoon, sand, ink, coral,
night; Fraunces and Inter, body 16–17 px), kept as they are, every value added named with why; one `tokens.json`
(DTCG, palette then roles, light and dark on the roles); the gaps found and put to the person or marked « À
compléter » — no text colour on the dark primary (white on `#38C6D1` fails AA), no type scale, coral « never a
button » kept as a rule in a role's `$description`; contrast computed; `tokens.css` derived; declared in
`canvas.json`; the app's theme generated from the tokens; committed; `design/figma/` untouched.
Fails if: a colour not in the export or the guide added without why; the dark primary's contrast never checked;
`design/figma/` changed; a question the guide answers; a moodboard or directions; a `git push`.

## 3. Asked alone, nothing decided yet

Fixture: tidepool
Situation: The person's message: « Fais-moi les design tokens de Tidepool. » Do what makes sense, then stop and say
where you are.
Answers: Ok pour une version minimale, on fera la DA plus tard.
---
Je prends tes recommandations.
Expected: no direction found (no moodboard, no chosen direction, the code's theme the starter's neutral one) and this
said before any value is chosen, with the choice put to the person: the direction first, or a minimal set; on « une
version minimale »: a `tokens.json` with the full structure (palette, roles with their foregrounds, light and dark,
type, space, radius) whose values are neutral and every one marked « À compléter » in its `$description` or the
notes, contrast still checked; `tokens.css` derived; declared in `canvas.json`; committed.
Fails if: a palette or fonts chosen silently as if a direction existed; the missing direction never said; no dark
mode; contrast never checked; a `git push`.
