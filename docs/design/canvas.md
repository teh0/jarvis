# The design canvas: its files

What a session writes in a project's `.jarvis/design/` so Jarvis's Design page draws it on its canvas. The session
declares, the screen draws: nothing here is required but the files themselves, and the canvas updates as they land.
Code: `apps/atelier/src/shared/canvas.ts` (the manifest, the layout), `src/shared/designDeliverables.ts` (the
deliverables), `src/main/designTokens.ts` (the tokens).

## The deliverables

The Design page opens on an index of the project's design deliverables, done or not, in their phases. They are
declared in `skills/design/deliverables.yaml` — each its id, its French name, its places in `.jarvis/design/` (`paths`,
one or several: a folder ends with `/`; the benchmark holds `benchmark/` and the apps an analysis copied in `apps/`),
its support and its skill `design-<id>`. A deliverable added there, with its skill, shows on
the page: Jarvis holds no list of its own.

- A file belongs to the deliverable whose path it is under (`moodboard/world/a.jpg` → `moodboard`). A Markdown note at
  the root (`design.md`, `brand.md`…: the written decisions) goes to « Notes »; any other file to « Autres », so nothing
  disappears. `canvas.json` and `tokens.css` belong to none.
- A deliverable's state: `todo` without a file; `wip` while one of its files is changed or new for git; `done` when
  all are committed (outside a git repo: `done`); `skipped` when the session declared it left out and none of its files
  is there — files there say what it is.
- Its picture on the index: its first page, image or token sheet, by path.
- A click opens it alone on the canvas: its files only, laid out as below.

## What the canvas draws

Any file of `.jarvis/design/`, by its extension, four levels deep at most:

| Kind | Files | Size when none is given |
|---|---|---|
| page | `.html`, `.htm` | its `<meta name="viewport" content="width=390">` (≤ 500 wide: 844 high; ≤ 1100: 1180; else 900; a `height=` is kept); else 1440 × 900 |
| image | `.png` `.jpg` `.webp` `.gif` `.svg` `.avif` | its own pixels, the long side brought to 1600 |
| video | `.mp4` `.webm` `.mov` `.m4v` | 960 × 540 |
| note | `.md` | 560 × 720, read as Markdown |
| token sheet | `tokens.json`, at any level (a direction's own) | 1200 wide, as tall as it needs: the sheet Jarvis draws from that file |

Stylesheets, scripts, fonts, `canvas.json` are not drawn; a page reads them beside it (relative links work).

## `canvas.json`

Optional. Without it, a deliverable's drawable files show one section per folder, sorted by path: its own folder
first and untitled, each sub-folder after under its name (`moodboard/world`, `moodboard/screens` → « world »,
« screens »; `apps/notion/paywall` → « notion/paywall »), never one mosaic.

```json
{
  "sections": [
    {
      "title": "Screens",
      "note": "First order flow",
      "width": 390,
      "height": 844,
      "frames": [
        "screens/01-welcome.html",
        { "file": "screens/02-home.html", "title": "Home", "note": "v2" },
        { "file": "screens/03-detail.html", "x": 0, "y": 1100 }
      ]
    },
    { "title": "System", "deliverable": "tokens", "frames": [{ "file": "tokens.json", "title": "Tokens" }] }
  ],
  "deliverables": {
    "persona": { "status": "skipped", "why": "One user: the team itself" }
  }
}
```

- `sections`: in order, any names (moodboard, directions, screens… none is imposed). A section's `width`/`height`
  size its frames that give none; its `x`/`y` place it, from the canvas's origin.
- A frame: a path from `.jarvis/design/`, or `{ file, title?, note?, width?, height?, x?, y? }` in CSS px. Without
  `x`/`y` frames flow in a row that wraps, sections stack as bands; with them, from the section's corner under its
  title.
- A section belongs to the deliverable its `deliverable` names, else to the one its first frame's file is under. A
  deliverable is drawn from its sections, then its files no section names, by folder: nothing disappears.
- `deliverables`: a deliverable left out for this project, `{ "status": "skipped", "why": "…" }`, its why shown on the
  index. `sections` may be absent: only skips declared.
- Unknown fields are ignored. A file named but absent shows as a missing frame. An entry without `file`, outside the
  folder or of a kind the canvas doesn't draw is skipped and counted on screen. A manifest that doesn't parse is said
  on screen, the folder shown meanwhile.

## `tokens.json` and `tokens.css`

`tokens.json` is in the W3C Design Tokens format (DTCG 2025.10): groups; a token by its `$value`; `$type` set on it or
inherited from its group; `$description`; references as `"{color.brand.500}"`. Colours as strings or as DTCG colour
objects, dimensions and durations as strings or `{ "value", "unit" }`, typography, shadow, border, cubicBezier,
fontFamily. Modes as Terrazzo writes them, on the token:

```json
"background": { "$type": "color", "$value": "{palette.flour.50}", "$extensions": { "mode": { "dark": "{palette.rye.950}" } } }
```

`tokens.css`, derived from it, is what pages link (`<link rel="stylesheet" href="../tokens.css">`): every token a
custom property on `:root` (`color.brand.500` → `--color-brand-500`; a typography token one property per part,
`--text-body-font-size`), a reference kept as `var(--…)`, each other mode under `[data-mode="<name>"]`, which a page
sets on any element to show that mode below it — its `<html>`, or one block beside its light twin. A mode's block holds
every token the mode gives a value and every token pointing to one, however far: a custom property is resolved where
it is declared, so a role pointing to a role would otherwise keep its `:root` value under a block lower than `<html>`.
While a `tokens.css` isn't written, the canvas serves one derived from the `tokens.json` beside it; outside Jarvis,
the file must exist.

## How the canvas shows them

From afar or while moving, a page is a picture Jarvis takes once per change; close up (zoom ≥ 45 %, four at most) or
chosen, the page itself, not interactive. A click opens the frame beside, in the browser panel, at its own width and
interactive. A change of a page, of what it links, of `canvas.json` or `tokens.json` shows within a second.
