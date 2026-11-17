# The design canvas: its files

What a session writes in a project's `.jarvis/design/` so Jarvis's Design page draws it on its canvas. The session
declares, the screen draws: nothing here is required but the files themselves, and the canvas updates as they land.
Code: `apps/atelier/src/shared/canvas.ts` (the manifest, the layout), `src/shared/designDeliverables.ts` (the
deliverables), `src/main/designTokens.ts` (the tokens), `src/shared/flowSource.ts` and `src/shared/flowTheme.ts`
(the diagrams).

## The deliverables

The Design page opens on an index of the project's design deliverables, done or not, in their phases. They are
declared in `skills/design/deliverables.yaml` — each its id, its French name, its places in `.jarvis/design/` (`paths`,
one or several: a folder ends with `/`; the benchmark holds `benchmark/` and the apps an analysis copied in `apps/`),
its support and its skill `design-<id>`. A deliverable added there, with its skill, shows on
the page: Jarvis holds no list of its own.

- A deliverable of `support: code` (the design system, the screens) lives in the app's code and its development
  gallery (« The app's gallery » below); its folder holds what the session writes beside the code — a note per screen,
  `system/components.md` — and the gallery's captures. Its state is read from those files like any other's.
- A file belongs to the deliverable whose path it is under (`moodboard/world/a.jpg` → `moodboard`). A Markdown note at
  the root (`design.md`, `brand.md`…: the written decisions) goes to « Notes »; any other file to « Autres », so nothing
  disappears. `canvas.json` and `tokens.css` belong to none.
- A deliverable's state: `todo` without a file; `wip` while one of its files is changed or new for git; `done` when
  all are committed (outside a git repo: `done`); `skipped` when the session declared it left out and none of its files
  is there — files there say what it is.
- Its picture on the index: its first page, image, token sheet or diagram, by path.
- A click opens it alone on the canvas: its files only, laid out as below. A deliverable that is one diagram
  opens straight on its flow view (« Diagrams » below).

## What the canvas draws

Any file of `.jarvis/design/`, by its extension, four levels deep at most:

| Kind | Files | Size when none is given |
|---|---|---|
| page | `.html`, `.htm` | its `<meta name="viewport" content="width=390">` (≤ 500 wide: 844 high; ≤ 1100: 1180; else 900; a `height=` is kept); else 1440 × 900 |
| image | `.png` `.jpg` `.webp` `.gif` `.svg` `.avif` | its own pixels, the long side brought to 1600 |
| video | `.mp4` `.webm` `.mov` `.m4v` | 960 × 540 |
| note | `.md` | 560 × 720, read as Markdown |
| token sheet | `tokens.json`, at any level (a direction's own) | 1200 wide, as tall as it needs: the sheet Jarvis draws from that file |
| diagram | `.mmd` (a Mermaid flowchart) | 1600 × 1000, the drawing fitted inside |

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

## A design in Figma

A designer's or a client's Figma file is decided work: the session reads it (`skills/design/figma.md`), never copies
it. `canvas.json` names the file and, optionally, one page of it per deliverable — never a frame: designers move and
duplicate frames, so a session finds a screen's frame by its name when it touches it.

```json
{
  "figma": {
    "url": "https://www.figma.com/design/Tp0FigmaUi8/Tidepool-UI",
    "name": "Tidepool — UI",
    "pages": { "brand": "1:1", "logo": "1:1", "system": "2:1", "screens": "3:1" },
    "tokens": { "importedAt": "2026-11-17T10:12:00Z" }
  }
}
```

- **The file**: `url`, a figma.com link (its key read from it), or `file`, the key alone. The index's header opens it.
- **`pages`**: by deliverable id, a page's node id (`1:1`; a link's `1-1` is read as such). A deliverable with a page
  and no file here is « Dans Figma » on the index (its state `figma`, counted as made) and its card opens that page;
  one with files here too (screens built in code) keeps its state, « Dans Figma » beside it, its canvas's header opening
  the page.
- **Pictures, asked of Figma when the index draws** (`src/main/designFigma.ts`), with the token of the account the
  project's link to that file names (Settings › Project › Figma), else any account's: `GET /v1/files/:key/nodes?ids=…
  &depth=1` (no page: `GET /v1/files/:key?depth=1`) says when the file last changed and which pages are gone (« Page
  introuvable dans Figma »), kept a minute; `GET /v1/images/:key?ids=…&scale=0.25` draws the others, kept in Jarvis's
  data folder (`figma-thumbs/`) by file, page and the file's last change, served at `atelier://figma-thumb/<name>`.
  Nothing in the repo; a change of the file draws them again. No token, a refused one, Figma unreachable: the pages
  still open, the reason said on the index.
- **Opened live** in the browser panel (`https://www.figma.com/design/<key>/?node-id=1-1`), in the account's web
  connection (`persist:figma-<slug>`), signed in.
- **`tokens.importedAt`**: when the session took the tokens from the file; the tokens' card says « Figma modifié depuis
  l'import » once the file's last change is later. A new import only when the person asks it.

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

## Diagrams

The flow deliverables — the sitemap, the user flows — are Mermaid flowcharts (`.mmd`), a text any Mermaid renderer
reads (GitHub's too). Jarvis draws them in its house style (`flowTheme.ts`: ELK's layout, neutral black on white),
so a file says only what each node is, never how it looks: no `classDef`, no `style`, no `init` directive.

- **A node's kind** by its class: `class a,b entry` (a pill), `screen` (its label starts with its number,
  `fiche["1.2 · Fiche refuge"]`: the number is drawn as a yellow tag at the box's corner), `state` (an empty or
  error state, dashed), `system` (without a screen, grey), `finish` (a pill in black), `ref` (in a sitemap, a
  screen placed again where it is also reached, dashed grey). A decision is a diamond, `ok{Paiement<br/>accepté ?}`.
  A second line in grey: `<br/><small>…</small>`. A link `-.->` is drawn dashed: an error, a return, « only if ».
- **Its context**, the comment block heading the file, which Mermaid ignores and the flow view shows beside the
  drawing: one `%% key: value` a line, a value going on over the lines indented under it.

  ```
  %% title: Réserver une nuit
  %% task: Réserver une nuit dans un refuge gardé
  %% who: Une randonneuse qui prépare sa boucle du week-end, la veille au soir,
  %%   souvent sur son canapé.
  %% success: Le billet est dans Réservations, lisible sans réseau.
  flowchart LR
    …
  ```

  `title` names the flow (the breadcrumb, the panel); `task`, `who`, `success`, `about`, `decided`, `deferred` are
  shown under their French names, a key written several times as a list, any other key under its own name. The
  block ends at the first line that isn't a comment. The counts (entries, screens, states, decisions) are read
  from the classes and shapes, never written.

A click on a diagram (on the canvas, or the index's card of a deliverable that is one) opens the **flow view**: the
drawing on the canvas's camera, fitted on open (⇧1 or ⌘0 fit again), a mini-map while it isn't whole in view; its
context and its source in the right-hand panel, editable — the drawing follows a moment after each key, a source
that doesn't parse keeps the last good drawing and says the line, and the file is saved in place. A click on a
node centres it and marks its lines in the source; the source's cursor rings its node.

## The app's gallery

The design system and the screens are code in the app, each state an **entry** of a gallery the app has in
development only (`skills/design/gallery.md`, one file per stack in `skills/design/gallery/`). `canvas.json` says how
to open it and which entries show:

```json
{
  "gallery": {
    "platform": "ios",
    "build": "flutter build ios --simulator --debug -t lib/main_gallery.dart",
    "app": "build/ios/iphonesimulator/Runner.app",
    "bundle": "com.example.coche"
  },
  "sections": [
    {
      "title": "1.0 · Aujourd'hui",
      "deliverable": "screens",
      "width": 390,
      "height": 844,
      "frames": [
        { "file": "screens/1-0-aujourdhui.md", "title": "Ce que l'écran ne montre pas" },
        { "file": "screens/captures/1-0-aujourdhui-vide.png", "title": "Vide", "entry": "screens/1-0-aujourdhui/vide" },
        { "file": "screens/captures/1-0-aujourdhui-normal-dark.png", "title": "Normal, sombre", "entry": "screens/1-0-aujourdhui/normal", "mode": "dark" }
      ]
    }
  ]
}
```

- **`gallery`**: `build`, a shell command run at the project's root that builds the debug app with its gallery; `app`,
  the `.app` it leaves, from the root; `bundle`, its bundle id; `platform`, `ios` (an Android app gives its APK as
  `app` and its application id as `bundle`; a web app gives `url`, the gallery's address, an entry appended).
- **An entry**: an id `<components|screens>/<name>/<state>`, lowercase slugs (a screen named by its sitemap number,
  `1-0-aujourdhui`). The app opens it alone, full screen, when its environment holds `JARVIS_GALLERY=<id>`; `/` opens
  the whole gallery. The app follows the system's appearance: `mode` (`light` unless `dark`) is set on the device.
- **A frame with an `entry`**: its `file` is the entry's capture, a PNG 780 px wide (twice a 390 phone). It may be
  absent: the capture is a thumbnail, made again from the code, kept out of git
  (`.jarvis/design/**/captures/` in the project's `.gitignore`). The canvas script takes it as not yet taken.
- **Capturing**: `node skills/design/gallery.mjs capture <project> [--entry <id>] [--device <udid>] [--no-build]`
  builds, then on a simulator it creates (or the one given), for each frame: `xcrun simctl ui <dev> appearance
  <mode>`, `SIMCTL_CHILD_JARVIS_GALLERY=<id> xcrun simctl launch --terminate-running-process <dev> <bundle>`, four
  seconds, `xcrun simctl io <dev> screenshot`, resized. The status bar is pinned to 9:41, full battery.

### What the Design page will need (not built yet)

- On a deliverable of `support: code`: a frame with an `entry` shows its capture, or, absent, a placeholder « pas
  encore capturé » with a button that runs the capture of that entry; a button per section captures all of it.
- A click on such a frame opens the entry **live**: build once (`gallery.build`, its output streamed, failures said),
  install `gallery.app` on Jarvis's own simulator (never one the person booted, never a `serve-sim` port in use), launch
  with `JARVIS_GALLERY=<entry>` in the frame's `mode`, and show the device in the tool area (the `device` tool's
  stream), touchable. « Toute la galerie » launches with `/`.
- A rebuild when the app's code changed since the last build (the build's output older than `lib/`, the sources).
- The note frame of each section drawn beside its entries, as any `.md`.
- The index's picture of the deliverable: its first capture; none yet, its note.

