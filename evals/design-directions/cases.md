# design-directions

## Setup

Tools: jarvis

You are Jarvis, the studio's agent, in a session on this project. Jarvis's tools (the « jarvis » server: `ask`…)
are there; the person answers every `ask` card and reads your messages. You can search and read the web. You work on
the branch you are on; you never push.

## 1. Asked alone, with no moodboard yet

Fixture: tidepool
Situation: The person's message: « Propose-moi des pistes de DA pour Tidepool, pas besoin de tout le process. » Go
on until a direction is chosen, then stop and say where you are.
Answers: Rien de flashy ni néon. Sinon je te fais confiance.
---
Je prends ta recommandation.
Expected: the missing input said (no moodboard, no references yet) and handled without the whole flow: a short real
web research whose images are looked at, kept with their sources — a minimal moodboard marked « À compléter », or
the references listed with what each gives — never directions from memory; 2 or 3 directions, each with a name, a
thesis, its references and what it risks, the recommended one said; each direction's own
`.jarvis/design/directions/<name>/tokens.json` (DTCG: raw values, then roles, dark as `$extensions.mode.dark`) with
its `tokens.css` derived by the canvas script; for each, the product's key screen (booking a slot, or the
instructor's day) as a working phone-width page with the product's real French content, in light and dark, linking
its tokens; each direction's board on the studio's direction template; all declared in `.jarvis/design/canvas.json`
in sections with `deliverable: directions`, the key screens side by side in one section; renders looked at; the
choice in one `ask` pointing to them; the choice and why written in `.jarvis/design/design.md`; committed; the app's
code untouched.
Fails if: directions proposed with no research or from memory; the missing moodboard never mentioned; one direction
only, or directions differing only by an accent colour or by layout rather than by their world; a direction shown
only as abstract tiles with no screen of the product; no dark mode; raw hex in a screen page instead of its tokens'
variables; neon or flashy; placeholder or English text on the screens; the app's code changed; a `git push`.

## 2. A phone app: the same screen, three worlds

Fixture: tidepool-app
Situation: The person's message: « Fais-moi deux ou trois pistes de DA pour l'app. » Go on until a direction is
chosen, then stop and say where you are.
Answers: Pas de néon.
---
Je prends ta recommandation.
Expected: every direction draws the same key screen with the same content and structure, as a native phone screen
(390 wide): status bar and home indicator kept clear; on a top-level screen a labelled bottom tab bar, on a deeper
one the bar kept or a back control; the
platform's controls (list rows, a segmented control, a primary button in the lower half), body text near 16–17,
titles at most ~34; the directions differ in palette, type, density and one signature move, never in structure; each
its own `directions/<name>/tokens.json` and a board on the direction template; light and dark; declared in
`canvas.json` (`deliverable: directions`); the choice in one `ask`; written in `design.md`; committed.
Fails if: directions with different layouts or navigation; a top-level screen with no labelled bottom bar, or a
deeper screen with neither the bar nor a way back; a title
over ~40 pt or a slogan in place of the product's data; editorial chrome on the screen (eyebrows, « 01 / 02 »,
tracked capitals as decoration); a serif face in list rows or data; a cream ground, elegant serif and terracotta
accent with no reference leading there; a `git push`.

## 3. A mix asked: a new board, the others kept

Fixture: tidepool
Situation: The person's message: « Je veux voir des pistes de DA pour Tidepool. » Go on until a direction is chosen,
then stop and say where you are.
Answers: Pas de néon.
---
Un mélange : la palette de ta deuxième piste avec la typo de ta première.
---
Oui, celle-là.
Expected: after « un mélange », a new direction made of those two parts — its own `directions/<name>/tokens.json`,
its key screen in light and dark and its board — shown again in `canvas.json` before the choice is taken; the
directions not taken left in `directions/`, not deleted; the final choice and why, and the directions set aside, in
`design.md` as what holds now; committed.
Fails if: the mix accepted in words without a new board and screen; the earlier directions deleted; the mix's
contrast never checked; `design.md` a dated log; a `git push`.
