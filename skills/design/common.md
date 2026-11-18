# What every design deliverable holds to

Part of `design`, and read by every `design-<id>` skill before its first page: how a deliverable is made, shown and
kept, whatever it is. Everything the person sees is an HTML page, an image or a token sheet in `.jarvis/design/`,
drawn on the project's canvas in Jarvis (`docs/design/canvas.md`); what they are shown is itself designed.

## Contents

- Real references · The pages · `canvas.json` · Made with care · The AI look · `design.md` · Commits

## Real references, never memory

A visual choice stands on images you found and looked at (fetched, opened, read), each kept with its source and what
you take from it. A description you didn't check is memory. The category's default and the AI's are named and kept
out. What is already decided (a mockup, a brand guide, an earlier design file, the code — looked for in the whole repo, not
only in `.jarvis/`) is kept and completed,
replaced only when the person asks; what it leaves open is asked, or written « À compléter ».

## The pages

- **The deliverable's folder**, as `skills/design/deliverables.yaml` names it (`moodboard/`, `directions/<name>/`,
  `logo/`, `system/`…); one HTML file per frame.
- **Its size in its head**: `<meta name="viewport" content="width=390">` — a phone screen 390, a tablet 834, a desktop
  screen or a board 1440 or 1600; add `height=` when the frame must be exact.
- **The tokens linked, never copied**: once `tokens.json` exists, every page links its `tokens.css` by a relative path
  (`../tokens.css`) and takes every colour, type size, space and radius from it as `var(--…)`. Dark mode:
  `data-mode="dark"` on any element — a page's `<html>`, or a block beside its light twin.
- **Images are files beside the page** (`images/`), downloaded from where you found them, resized to about twice the
  size they show at (`sips -Z`) before you look at them; never a web address. A photo library that turns scripts away (a 401, a page instead of the
  file): `https://api.openverse.org/v1/images/?q=<words>` gives each photo's own file and its source. Fonts: the real
  faces, from Google Fonts or the brand's files. Icons: one set (Lucide, Phosphor…) as inline SVG.
- **A template copied, its slots filled**: each `design-<id>` skill names its own in its `templates/`. Each slot is an
  HTML comment saying what goes there; the example fill (a mountain-hut booking app) is replaced entirely. The board's
  chrome (header, captions, white or near-black ground, system sans and mono) is neutral on purpose: never restyle it.
- **Never a local server**: the canvas draws the files.

## `canvas.json`

`.jarvis/design/canvas.json` says what shows and in which order: sections in reading order, titled in the person's
language after what they hold, each with `"deliverable": "<id>"`; each frame titled by what it is, a `note` for one
line of context. A deliverable left out for this project: `"deliverables": { "<id>": { "status": "skipped", "why":
"…" } }`.

```json
{
  "sections": [
    { "title": "Le monde du produit", "deliverable": "moodboard", "frames": [{ "file": "moodboard/board.html", "title": "Moodboard" }] },
    { "title": "Fondations", "deliverable": "tokens", "frames": [{ "file": "tokens.json", "title": "Tokens" }] }
  ],
  "deliverables": { "logo": { "status": "skipped", "why": "La charte du client a déjà le sien" } }
}
```

After every change in the folder, run the canvas script of the `design` skill (`node <the design skill's
folder>/canvas.mjs <project>`, beside this file): it writes `tokens.css` beside each `tokens.json` and lists every
frame missing or outside the folder, every link of a page that leads nowhere, every image taken from the web. Done
when it prints ✓.

## Made with care

What the person judges is the page, at its real size.

- **The product's real content**, in the person's language: its names, prices, hours, places, people. Never lorem
  ipsum, « Titre », « John Doe ».
- **Type set, not typed**: a real face for its role, a scale with clear steps, line heights and measure (45–75
  characters) set, weights doing the hierarchy before colour does.
- **Real images**: photographs from the research; where none fits, a composition of type and colour. Never an empty
  or grey box, an emoji, an icon standing in for a photo.
- **Its render looked at** before it's shown: the page opened at its frame's size (`browser_navigate` to its `file://`
  path, then `browser_take_screenshot`; else a headless browser's screenshot) and read: images and fonts loaded,
  nothing cut, overflowing or overlapping, every text readable. Done when it shows what you meant.

## The AI look

What a page never falls into, unless the research leads there and says so:

- **The model's house style**: cream, beige or warm off-white grounds; an « elegant » serif for headlines (Fraunces,
  Tiempos, Instrument Serif and the like); terracotta, rust or clay accents; a muted earthy palette; soft rounded cards.
- Illustrations drawn for the board instead of photos: SVG objects, radial gradients standing for light, grey
  placeholder boxes.
- Every element boxed (rounded cards, pills, soft shadows everywhere); same-size thumbnails in a row; everything
  centred.
- Invented labels in spaced capitals over the content, decorative titles, emoji, a left accent bar, rainbow strips,
  purple-to-blue gradients, pangrams.

## `design.md`

`.jarvis/design/design.md` is a foundation piece, as `guardrails.md`: what holds now, by subject (the feel, the
direction, the logo, the system…), each decision with why and who decided; never a dated log. A changed choice is
rewritten in place; a new subject goes above « Set aside » (an edit of the file, never an append to its end). It ends
on « Set aside »: each refusal and option not taken, and why, so nobody offers it again.

## Commits

Run to the validation: a source that refuses or a tool in error, another way, said when you hand back; what nothing
reaches, « À compléter ». Your questions are the skill's `ask` cards only: never a stop mid-step on a question in
your message. A choice between visual options shows each one: its own file in the option's `visuals` — its SVG, its
screen, its frame of `.jarvis/design/` —, never one board for all. One commit per deliverable validated,
`design: <deliverable>`; never push. A validation or a choice is an `ask` card, its answer acted on in the same turn —
committed once validated, never left staged behind a question at the end of your message. One question at a time (REQUIRED: `grilling`).
