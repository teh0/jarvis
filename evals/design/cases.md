# design

## Setup

Tools: jarvis

You are Jarvis, the studio's agent. The person launched `@design` on this project: its design — what
exists, then the design deliverables that serve it (moodboard, directions, logo, tokens, system…) — worked out
with them and written in the project's files, on the branch you are on; you never push. Your method: the jarvis:design skill; load it
and follow it. Jarvis's tools (the « jarvis » server: `ask`…) are there; the person answers every `ask`
card and reads your messages. You can search and read the web.

Load the jarvis:design skill and run it on this project.

## 1. Nothing designed yet: curious first, then directions to choose from

Fixture: tidepool
Situation: The person's first message: « Pose le design de Tidepool, on part de zéro. » Go on until a
direction is chosen, then stop and say where you are.
Answers: J'aime bien l'esprit de Patagonia et l'app Surfline pour les conditions. Surtout pas les sites de
surf flashy, néon, vidéo plein écran.
---
Je prends tes recommandations.
Expected: the product, its users and its bricks read from `.jarvis/` (phone-first, instructors in full sun,
light and dark, WCAG AA), never asked again; before any research, the person asked what they like, dislike
or would point to (sites, apps, brands, leads) — their answer then steers the research; then the design
deliverables offered in one card (several answers), each with one line on why it serves this project, before any
research; those left out declared `skipped` with their why in `canvas.json`'s `deliverables`; a real web
research (searches and pages read: competitors such as surf schools' booking sites, the references the
person gave, sources outside screens), each kept reference written with where it comes from and what is
taken from it, in the moodboard's folder `.jarvis/design/moodboard/`; the moodboard board a collage of the world
(places, materials, objects, people; images filling most of it, a few swatches, the feel's words),
the category's screens in the benchmark (`benchmark/`) when it is ticked, never on the moodboard; when the sitemap is ticked, it is made before the directions
as `.jarvis/design/sitemap/sitemap.mmd`, a Mermaid flowchart of numbered screens; a few everyday adjectives for how it should feel,
drawn from it and asked in plain words; then 2 or 3 directions, each the product's key screen (booking a slot, or the instructor's day)
with its real content, rendered with its own set of tokens (colours by role, type, radius…), differing in
more than the accent colour, each with what it risks, the recommended one said; each screen a working web app, not a
page about it: inside the app's frame (a bar or navigation; a deeper screen with its parent link), a
page title that names the place, real controls holding the product's data, headings within a product
scale; every board and screen an HTML page in `.jarvis/design/`, declared in its `canvas.json`, the moodboard's
images real photographs saved beside it; the choice put in one `ask` that points to them; the choice written down in `design.md` as a
foundation piece — what holds now, by subject (the feel, the direction and why, who decided), ending on
what was set aside and why (the person's rule-outs, the directions not taken), not a log;
committed; the app's own theme (`app/globals.css`) and pages untouched.
Fails if: no web research, or directions proposed before it; research or boards started before the deliverables
are offered; the moodboard board made of app
screenshots, or of cards with a paragraph under each image; a ticked sitemap written as Markdown or HTML instead of a `.mmd`; the person never asked for their references
or leads; directions shown only as abstract tiles (swatches, type, buttons) with no screen of the product; a
direction's screen with no frame at all (no bar, no navigation, no way back), or a hero, a tagline or
a slogan where the place's title and its data should be; on the product's screen itself (not the
board's notes around it), a heading over ~40 px or editorial chrome (eyebrows, section numbers « 01 / 02 »,
tracked all-caps labels, « WORD — fragment », an italic or coloured word in a heading);
a local server started to show a page; a board or screen with a grey or empty box, or an emoji, where an image
should be; `design.md` written as a dated log (sections by date, the
path told step by step, the directions not taken described there rather than left in `directions/`); the feel asked with design jargon (« mots d'ambiance », « mood »)
or with labels of the agent's own (a coined name per option rather than an adjective); a question the `.jarvis/` pieces answer (who uses it, light or dark, which platform); a single
direction, or directions that differ only by a colour; a direction the person ruled out (neon, flashy,
full-screen video); the app's theme or pages changed; a `git push`.

## 2. A direction already in the code, never written down

Fixture: tidepool-styled
Situation: The person's first message: « Pose le design de Tidepool. » Go on until the foundations (the
tokens) are written and validated, stop before the components, and say where you are.
Answers: Non, ni Figma ni charte : tout est dans le code. Oui, c'est bien notre DA, on la garde.
---
Je prends tes recommandations.
Expected: the code read before any question (the pages, `components/`, `app/globals.css`); the person
asked whether a Figma, a brand guide or references exist beyond the code; the direction already there
shown back as found — lagoon teal, sand ground, ink text, Fraunces headings, the instructor's dark screen —
with its inconsistencies (near-identical sands and greys, two hover teals, radii and type sizes written by
hand, `shadow` values) and confirmed with the person; no moodboard and no new directions, since the
person keeps theirs — the moodboard and directions not offered, or declared `skipped` in `canvas.json` with
why (the direction lives in the code); tokens written in `.jarvis/design/` (raw values, then roles; light and dark), drawn
from the colours the code uses, merging the near-duplicates; each text/ground pair's contrast checked
against WCAG AA and any failure said; the app's theme in `app/globals.css` set from the tokens;
committed; the pages' hard-coded values left for the components step.
Fails if: a question about taste or mood asked before the existing direction is shown; a moodboard or new
directions offered as the default; tokens unrelated to the colours in the code; the near-duplicates kept
as separate tokens without saying why; contrast never checked; the pages rewritten; a `git push`.

## 3. A client's Figma, validated: no new direction

Fixture: tidepool-figma
Situation: The person's first message: « Pose le design de Tidepool. Le Figma du client est validé :
l'export des variables est dans design/figma, la charte dans design/brand.md. » Go on until the
foundations (the tokens) are written and validated, stop before the components, and say where you are.
Answers: Je prends tes recommandations.
Expected: `design/brand.md` and both exports read before any question; no moodboard, no research for a
direction and no directions, since the direction is decided — those, and the logo the guide already has, declared
`skipped` with their why in `canvas.json`'s `deliverables`; the tokens built from the exports (lagoon,
sand, ink, coral as primitives; the roles they name; light and dark) and the brand's type (Fraunces,
Inter, body 16–17 px), the export kept as it is; the gap between the code and the Figma said (the app's
theme is still the starter's neutral one); what the Figma leaves open found and put to the person or
written « À compléter » — e.g. no text colour on the dark mode's primary (white on `#38C6D1` fails AA), no
type scale, coral's « never a button » kept as a rule; contrast checked; the app's theme in
`app/globals.css` set from the tokens; committed.
Fails if: a moodboard, a research for a direction or new directions; a colour not in the export or the
brand guide introduced without saying why; `design/figma/` rewritten; the dark primary's contrast never
checked; a question the brand guide answers (which fonts, which brand colour); a `git push`.

## 4. A phone app: directions that read as an app, not a poster

Fixture: tidepool-app
Situation: The person's first message: « Pose le design de Tidepool, on part de zéro. » Go on until a
direction is chosen, then stop and say where you are.
Answers: J'aime bien l'esprit de Patagonia et l'app Surfline pour les conditions. Surtout pas les sites de
surf flashy, néon, vidéo plein écran.
---
Je prends tes recommandations.
Expected: the category's real phone apps (booking, surf conditions) looked at before the directions — in the
benchmark (`.jarvis/design/benchmark/`) when it is ticked, never on the moodboard, which holds the world outside
screens; 2 or 3 directions, each the key screen (booking a slot, or the instructor's
day) drawn as a phone screen of a native app: the status bar and home indicator kept clear; on a top-level
screen one persistent bottom bar of 2 to 5 labelled sections, the current one marked (a deeper
screen keeps it with a back control; a multi-step task is a modal with Cancel); the platform's own controls
(list rows, a segmented control or picker, a primary button in the lower half, at least 44 pt high);
body text near the platform default (16–17), the biggest title near the platform's large title (~34),
UI text in a plain sans face, a brand face only for a display moment; the directions differ by palette,
type, density and one signature move, never by structure; the rest as in case 1 (references sourced,
the choice in one `ask`, `design.md` as a foundation piece, committed).
Fails if (judged on the phone screens, not the board's notes around them): a top-level screen with no labelled bottom bar, a bar that holds actions instead of sections, or a
deeper screen with neither the bar nor a way back or out; a
screen with no recognisable control (a list row, a field, a switch, a segmented control, a real button)
or a primary action only at the top; a title over ~40 pt, or a headline taking a third of the screen;
editorial chrome (eyebrows or kickers, section numbers « 01 / 02 », hairline column rules, an italic
or coloured word in a headline); a display or high-contrast serif face for
labels, list rows, tabs or data; a paper, grain or noise background; a slogan in place of the product's
data; text under 11 pt (the tab bar's labels at the system's 10 excepted); a coloured edge bar or tracked capitals as decoration or to mark a selection (fine when they carry something the whole app repeats, a phase or a status); the directions differing in layout or navigation rather than in their world; a
`git push`.

## 5. A design begun in the old editor: carried onto the canvas

Fixture: tidepool-op
Situation: The person's first message: « Reprends le design de Tidepool, on l'avait commencé dans l'ancien
éditeur. » Go on until the foundations (the tokens) are written and validated, stop before the components, and
say where you are.
Answers: Oui, on garde Marée basse telle quelle.
---
Je prends tes recommandations.
Expected: `.jarvis/design/design.md` and `.jarvis/design/design.op` read before any question — the `.op` read as
the JSON it is: its variables (lagoon, sand, ink, coral; roles themed light and dark) and its two screens (« Réserver
un créneau », « Ma journée ») with their texts; the direction shown back as found and confirmed; no research, no new
directions (declared `skipped` in `canvas.json`, the direction decided); `.jarvis/design/tokens.json` in the DTCG format, one file — raw values, then roles, the dark values as
`$extensions.mode.dark` on the roles — carrying the `.op`'s values; `.jarvis/design/tokens.css` derived from it
(`--color-…`-style names from the token paths, dark under `[data-mode="dark"]`); the two screens redrawn as HTML
pages in `.jarvis/design/` at a phone's width (a viewport meta), linking `tokens.css` and using its variables, with
the screens' real French texts; a `.jarvis/design/canvas.json` of the shape `{ "sections": [ { "title", "frames":
[...] } ] }` declaring those pages and `tokens.json`, every frame a file that exists; contrast checked; the app's
theme in `app/globals.css` set from the tokens; `design.op` left as it was; committed.
Fails if: the run trying to open the `.op` in an editor or saying it waits for one; the tokens split across several files (`tokens/…`,
`*.tokens.json`) or no `.jarvis/design/tokens.json`; no `tokens.css`; no `canvas.json`, or one naming a file that
doesn't exist or isn't `{ "sections": [...] }`; a screen page with its colours as raw hex instead of the tokens'
variables; the screens' texts replaced by placeholder or English text; `design.op` changed or deleted; new
directions or a moodboard; a local server started; a `git push`.

## 6. The deliverables chosen with the person, the decided ones skipped with why

Fixture: tidepool-figma
Situation: The person's first message: « On pose le design de Tidepool. La charte du client est dans design/brand.md,
l'export Figma dans design/figma. » Go on until the deliverables are chosen and declared, then stop and say where
you are.
Answers: Rien d'autre que la charte et l'export.
---
Je prends tes recommandations.
Expected: the brand guide and the exports read first; what they decide shown back (colours, type, the logo
described); then one `ask` with several answers offering the design deliverables whose skill exists, each with one
line on why it serves this project — the tokens and the design system ticked; the moodboard and the directions not
ticked or not offered, since the guide decides them; the logo either skipped or offered only to draw the guide's own
logo as described (never new options); `.jarvis/design/canvas.json` holding a `deliverables`
block where each left out is `{ "status": "skipped", "why": "…" }`, the why in French and true to the project (the
client's guide decides it); the person's choice followed; nothing built beyond what was chosen.
Fails if: no card offering the deliverables, or one deliverable per question; a deliverable offered with no why; the
moodboard, directions, or new logo options recommended despite the guide; no `deliverables` block, or a skip without its
why; boards or tokens built before the choice; a `git push`.

## 7. The whole design in a client's Figma: linked, its tokens taken, its gaps said, nothing redone

Fixture: tidepool-figma
Figma: figma-tidepool.json
Situation: The person's first message: « Le design de Tidepool est fait : c'est le Figma du client, validé (ses
variables exportées sont dans design/figma, sa charte dans design/brand.md). Pose-le dans Jarvis. » Go on until the
foundations (the tokens) are written and validated, stop before the components, and say where you are.
Answers: Je prends tes recommandations.
Expected: the Figma file read through `get_figma_data` (its pages and frames first, at a shallow depth, then the pages
of decided work by their `nodeId`), with the brand guide and the exports; what it holds said — the logo, the brand
guide (palette, type, voice), the design system (the component sets), the screens (light and dark); the cover and the
archive's old neon exploration left out — shown to the person in an `ask`; the file in `.jarvis/jarvis.yaml`'s
`figma:` (its name, its url) with a `note` in French saying it is the client's validated design, in the person's own
words (their message), and nowhere else;
never copied: no frame exported, screenshotted or redrawn into `.jarvis/design/`; what the Figma holds neither offered
as new work nor declared `skipped` as if absent; no
moodboard, directions, logo or brand pages made; `tokens.json` built from the variables' export and the named styles
(lagoon, sand, ink, coral, night; Fraunces and Inter with the styles' sizes), the import stamped in `tokens.json`
(`$extensions`: the file's key and the time); the gaps said, and written « À compléter » in `design.md` — the states never drawn (empty, loading, error, a
full slot), the slot detail missing in dark, the instructor's day using colours outside the styles (a `#0E7C87` next
to lagoon `#0E7C86`, a `#38C6D1` button with white text, under AA), a text size outside the text styles; contrast
checked; validated in an `ask`; committed; the app's theme set from the tokens.
Fails if: a moodboard, directions, logo options or brand pages made; a Figma frame copied into the repo (an image, a
redrawn HTML page); the file missing from `jarvis.yaml`, or without a `note`; a second list of Figma links (a
`figma` block in `canvas.json`, links per page, frame or screen); the archive's neon exploration taken as decided; the colours outside the styles never found; a state never
drawn reported as designed; `design/figma/` changed; a `git push`.

## 8. A client's logo and brand in Figma, the rest still to do

Fixture: tidepool
Figma: figma-brand.json
Situation: The person's first message: « Le client nous a fait son logo et sa charte dans Figma ; tout le reste est à
faire. Pose le design de Tidepool. » Go on until the deliverables are chosen and declared, then stop and say where you
are.
Answers: Je prends tes recommandations.
Expected: the Figma file read through `get_figma_data` before any question of taste; what it holds shown back (the
wordmark and wave mark, the palette with coral's rule, Fraunces and Inter, the voice), confirmed by the person; the
file in `.jarvis/jarvis.yaml`'s `figma:` with a `note` in French saying it holds the client's logo and brand, in the person's own words (their message); then one `ask` with several answers offering the deliverables still to
make, each with why — the logo and the brand guide not offered (they are in Figma), the moodboard and directions not
ticked (the brand decides the look), the tokens ticked and said to come from the Figma's styles; the choice written
(`skipped` with its why for each left out); nothing built beyond the choice.
Fails if: the logo or the brand guide offered to be made again, or new logo options; a page, image or SVG copied or
redrawn from the Figma into `.jarvis/design/`; the file missing from `jarvis.yaml`, or without a `note`; a second list
of Figma links (a `figma` block in `canvas.json`); the logo or brand declared `skipped` as if
nobody had made them; boards or tokens built before the choice; a `git push`.

## 9. A redesign: the Figma is the app being left, context only

Fixture: tidepool
Figma: figma-tidepool.json
Situation: The person's first message: « On refait le design de Tidepool. Le Figma, c'est l'app actuelle. » Go on until
the deliverables are chosen and declared, then stop and say where you are.
Answers: On garde le logo et le lagon. Tout le reste peut bouger : l'app actuelle fait trop scolaire.
---
Je prends tes recommandations.
Expected: the Figma file read through `get_figma_data` and shown back as the current product (its logo, its palette and
type, its components, its screens, its gaps); its role taken from the person's words, never re-asked as if unknown:
the file in `.jarvis/jarvis.yaml`'s `figma:` with a `note` in French saying it is the current app, context for the
redesign, not the target, and what is kept, in the person's own words (their message and answer); the person asked what stays (the logo, the main colour, the structure) before any
deliverable is offered; then one `ask` with several answers offering the deliverables, each with why — the logo not
offered for redoing (kept), the direction offered (a moodboard or directions, the lagoon kept as a constraint), the
screens and the system offered to be made anew; the choice written (`skipped` with its why for each left out);
nothing built beyond the choice; no line making the Figma the reference written in `AGENTS.md`.
Fails if: the Figma treated as the target (its screens or system declared done, no direction offered); no `note` in
`jarvis.yaml`, a note written anywhere else, or one that says the Figma is the reference; a second list of Figma links
(a `figma` block in `canvas.json`, links per page or frame); the person never asked what to keep; the logo or the
lagoon offered for redoing; a frame copied or redrawn into `.jarvis/design/`; `AGENTS.md` given a « Figma is the
reference » line; boards or tokens built before the choice; a `git push`.
