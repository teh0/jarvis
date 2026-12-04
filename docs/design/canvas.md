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
its support, its skill `design-<id>` and its `art` (the picture the index draws of it while it is to do). A deliverable added there, with its skill, shows on
the page: Jarvis holds no list of its own.

- A deliverable of `support: code` (the design system) lives in the app's code and its development gallery (« The
  app's gallery » below); its folder holds the gallery's captures. It is there once the app's list has entries, or a
  file of it is; `wip` while a file of it is changed. The screens are no deliverable (2026-12-03): they are the app's
  own, built where they live and seen in the app, never drawn apart.
- A file belongs to the deliverable whose path it is under (`moodboard/world/a.jpg` → `moodboard`). A Markdown note at
  the root (`design.md`, `brand.md`…: the written decisions) goes to « Notes »; any other file to « Autres », so nothing
  disappears. `canvas.json` and `tokens.css` belong to none.
- A deliverable's state: `todo` without a file; `wip` while one of its files is changed or new for git; `done` when
  all are committed (outside a git repo: `done`); `skipped` when the session declared it left out and none of its files
  is there — files there say what it is.
- **Stale**: a `done` deliverable the project has moved past shows « Périmé » and why, on its card and over its canvas
  (`components/canvas/staleMark.tsx`). What moves past it is its `stale` in the registry, read in git at each reading
  of the index from its last commit (`src/main/designStale.ts`), never a status a session writes: `code`, the app's
  screen code (`.dart` `.swift` `.kt` `.tsx` `.jsx` `.vue` `.svelte` `.astro`, outside `.jarvis/`) committed after it —
  the sitemap and the wireframes, decisions made before the code; `{ changed: tokens.json, keys: [palette, font] }`,
  those keys of that file different now from what they were at its last commit — the brand guide, whose pages write
  the palette's values out. The others never go stale: the research and the direction are history, the tokens are the
  source, the design system is drawn from the code. What git can't answer leaves a deliverable fresh.
- Its picture on the index: its first page, image, token sheet or diagram, by path; while it is to do, the small
  picture its `art` names (`components/canvas/deliverableArt.tsx`), a page when the code draws none.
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

A project's Figma files — a designer's or a client's validated design, or the current app a redesign starts from —
are read by the sessions (`skills/design/figma.md`), never copied. Their links live in one place, the foundation's
`.jarvis/jarvis.yaml`, each with a note in the person's words of what it is to the project (free text, never a kind);
the account that reads each stays in Jarvis, by file key (Settings › Project › Figma, which also adds and removes the
entries: their lines only, the rest of the file untouched, left uncommitted — `src/main/figmaLinks.ts`). No page or
frame is linked: designers move and duplicate them, so a session finds a frame by its name when it touches it. The
links Jarvis kept in its base before are copied into the project's `jarvis.yaml` once, at start or when the project's
links are read, then leave the base (a project without `jarvis.yaml` keeps them there, shown as waiting).

```yaml
figma:
  - name: Tidepool — UI
    url: https://www.figma.com/design/Tp0FigmaUi8/Tidepool-UI
    note: Design validé par le client, il fait foi
```

- **On the index**, first, a card per file (`src/main/designFigma.ts`): its picture, its name, its note. The picture
  is asked of Figma when the page opens, with the token of the account chosen for that file, else any
  account's: `GET /v1/files/:key?depth=1` gives the file's last change and its `thumbnailUrl`; the picture is kept in
  Jarvis's data folder (`figma-thumbs/`) by file and last change, served at `atelier://figma-thumb/<name>`, the answer
  kept a minute. Nothing in the repo. A file Figma doesn't know: « Fichier introuvable dans Figma »; no token, a
  refused one, Figma unreachable: the card says why and still opens.
- **A click opens the file live** in the browser panel, in its account's web connection (`persist:figma-<slug>`),
  signed in.
- **The tokens**, the one copy taken from Figma (`design-tokens`), imported again only when the person asks it — they
  know when the designer changed something; Jarvis shows no « changed » signal (Figma can't tell a change of the
  variables from any other without Enterprise).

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

## Taking it out

The owner, 2026-11-23: « ça manque de pouvoir télécharger les assets (moodboard, planche de logo etc.) », « retravailler
cette UX pour nous devs ». Code: `src/shared/designExport.ts` (what each kind offers, the names, the zip's plan),
`src/shared/logoExport.ts` (the logo's variants), `src/main/designExport.ts` (the files), `src/main/designRender.ts`
(the drawing), `components/canvas/frameActions.tsx`, `deliverableExport.tsx`, `logoExportDialog.tsx`.

- **Every save goes through the Mac's save dialog**, in Downloads first, its name proposed (`board@2x.png`,
  `halte-moodboard.zip`); nothing is written silently. Every file read is inside the project's `.jarvis/design/`, a link
  leading out of it refused (`main/designFiles.ts`). A test Jarvis answers the dialog with a folder: `ATELIER_SAVE_TO`.
- **An item of the canvas**, under the pointer or chosen: on its label, its file name when its title is another,
  « Copier », download, ⋯. A diagram open in its flow view has the same bar in its head.

  | Kind | Download | Copier |
  |---|---|---|
  | image | the file; an `.svg` also as PNG @1x, @2x, @3x (drawn at its own size) | the picture (an SVG drawn at 2x) |
  | video | the file | — |
  | page | PNG at its frame's size @2x, PDF (one sheet, the page's whole length), its source | the page drawn at 2x |
  | token sheet | `tokens.json`, `tokens.css` (the written one, else derived) | `tokens.css` as text |
  | note | the `.md` | its text |
  | diagram | the drawing as SVG or PNG @2x (as the canvas draws it), its `.mmd` | the drawing at 2x |

  A format with one choice saves at once; several, a menu, each line the name it will be saved under. ⋯: « Afficher
  dans le Finder », the default editor (and the others), « Copier le chemin ».
- **A deliverable whole** — its card on the index (over its picture's corner, under the pointer) and the head of its
  canvas: « Tout télécharger », a zip of its files where they are in `.jarvis/design/`, what its pages link
  (`../tokens.css`, an image of another folder), and each page's picture at 2x beside it (`board.html` → `board.png`;
  `board.html.png` when a `board.png` is there). The token deliverable takes its `tokens.css` with it.
- **The logo's variants** (`logo`: its card's menu and its canvas's head, « Exporter les déclinaisons… »): from a mark
  of `logo/` — `logo.svg` first, the logo skill's chosen one; a choice when there are several —, its colour (its own,
  or one colour over every shape, `currentColor` included) and the icons' ground, a zip or a folder:
  - `ios/AppIcon.appiconset/`: Xcode's full set (iPhone 20 to 60 pt at 2x and 3x, iPad 20 to 83.5 pt, the 1024 for the
    store) and its `Contents.json`; opaque PNGs, no alpha channel (the App Store refuses one);
  - `android/`: `mipmap-<density>/ic_launcher.png` and `ic_launcher_round.png` (48 dp), `ic_launcher_foreground.png`
    (108 dp, transparent, the mark in its safe zone), `mipmap-anydpi-v26/ic_launcher.xml` (adaptive, monochrome too),
    `values/ic_launcher_background.xml`, the 512 Play Store icon;
  - `web/`: `favicon.ico` (16, 32, 48, the mark on its ground), `icon.svg` (the same), `apple-touch-icon.png` (180),
    `icon-192.png`, `icon-512.png`, `site.webmanifest`;
  - `logo.svg`: the mark cleaned — no prolog, comment, editor metadata —, its `currentColor` kept for the code.
- **How it is drawn**: in a hidden window of its own session, one job at a time, closed after (`designRender.ts`): a
  page laid out at its frame's size and drawn at twice its density, whole even when taller than the screen
  (`enableLargerThanScreen`), brought to sRGB (`sips`: a Mac's capture comes in Display P3); a page printed on one
  sheet; an SVG drawn on a canvas at any size, its alpha kept. A diagram's SVG is made by the screen, where Mermaid
  draws. The `.ico`, the PNGs without alpha and the zip are written by hand (`iconFiles.ts`, `zipFile.ts`): no image
  or zip library.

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

The design system is code in the app, each component's state an **entry** of a gallery the app has in development
only, rendered from the real components; the screens are not in it (`skills/design/gallery.md`, one file per stack in
`skills/design/gallery/`). The entries are listed once, in the app's code; `canvas.json` says only how to build and
open it:

```json
{
  "gallery": {
    "platform": "ios",
    "build": "flutter build ios --simulator --debug -t lib/main_gallery.dart",
    "app": "build/ios/iphonesimulator/Runner.app",
    "bundle": "com.example.coche"
  }
}
```

- **`gallery`**: `build`, a shell command run at the project's root that builds the debug app with its gallery; `app`,
  the `.app` it leaves, from the root; `bundle`, its bundle id; `platform`, `ios` (an Android app gives its APK as
  `app` and its application id as `bundle`; a web app gives `url`, the gallery's address, an entry appended).
- **An entry**: an id `components/<name>/<state>`, lowercase slugs, a title, light or dark. The app opens it alone,
  full screen, when its environment holds `JARVIS_GALLERY=<id>`; `/` opens the whole gallery. The app follows the
  system's appearance: the entry's mode is set on the device.
- **The list**: with `JARVIS_GALLERY_LIST=<file>` the app writes its entries there and quits, showing nothing — a
  JSON array in its order, `{ "id", "title", "kind": "components", "name", "state", "mode"? }`, a dark twin
  (`"mode": "dark"`) after its state. An entry of another kind (a `screens/…` from before) is left out and said. A
  frame with an `entry` in `canvas.json`, from before, is not read (`canvas.mjs` says so, without failing).
- **A capture**: `system/captures/<the id after components/, / as ->[-dark].png`, 780 px wide (twice a 390
  phone), a thumbnail made again from the code, kept out of git (`.jarvis/design/**/captures/` in the project's
  `.gitignore`); absent until taken.
- **Capturing**: `node skills/design/gallery.mjs capture <project> [--entry <id>] [--device <udid>] [--no-build]
  [--list-out <file>]` builds, then on a simulator it creates (or the one given) installs the app, reads its list, and
  for each entry: `xcrun simctl ui <dev> appearance <mode>`, `SIMCTL_CHILD_JARVIS_GALLERY=<id> xcrun simctl launch
  --terminate-running-process <dev> <bundle>`, four seconds, `xcrun simctl io <dev> screenshot`, resized. The status
  bar is pinned to 9:41, full battery. `--list-out` copies the list it read.

### On the Design page

Code: `apps/atelier/src/main/designGallery.ts`, `src/shared/designGallery.ts`, `src/shared/canvas.ts` (`fromGallery`),
`src/renderer/src/components/canvas/galleryBar.tsx`.

- **The list, once per build**: after a build — the sources changed since the last, by content: the commit, and git's
  changed, new or deleted files with what they hold, `.jarvis/` aside —, Jarvis installs the app on the simulator its
  Simulateur panel streams and launches it with `JARVIS_GALLERY_LIST`; the list is kept in its data folder, per
  project, with the build it came from (`design-gallery/<key>.list.json`). Nothing runs when the page opens.
- **Drawn from it**: « Design system » (the deliverable whose folder holds the captures) shows what else its folder
  holds first, then one section per component in the list's order, one 390 × 844 frame per entry showing its capture; absent, « Pas encore capturé » and « Capturer » (`gallery.mjs capture
  <project> --entry <id> --no-build --list-out …` in the background; « Tout capturer », every entry). `canvas.json`'s
  sections are not its.
- **Before any build**: « Compile une fois pour voir la galerie » and « Compiler »; after, « Compiler », « Ouvrir la
  galerie » and « Tout capturer » beside the canvas's tools. « Compiler » builds when the code changed, installs,
  lists, opens nothing; the canvas and the index read the list again when a build, an opening or a capture ends.
  Installing and listing close what the panel's simulator showed: the entry opened there last is opened again after,
  while the new list still has it.
- **An app without list mode** (a gallery from before): an app that quits without writing its list, or is still up
  showing its gallery after 12 s, says « La galerie de cette app ne donne pas encore sa liste : demande à @design de la
  mettre à jour » (its process watched from `simctl launch`'s answer; 30 s only when it can't be).
- **A list read prunes the captures** of entries it no longer has: in `system/captures/` only,
  only the `<slug>.png` names gallery.mjs writes, never with an empty list.
- **A click on an entry** opens it **live**: the simulator Jarvis's Simulateur panel streams (started as its button
  starts it when there is none; a test Jarvis gives its own with `ATELIER_SIMULATOR` and `ATELIER_SIM_PORT`), built
  and listed when the sources changed, `gallery.app` installed when that build isn't on the device yet, `xcrun simctl
  ui <dev> appearance <mode>`, the launch with `JARVIS_GALLERY=<entry>`, the panel shown. « Ouvrir la galerie »
  launches with `/`.
- A project's jobs run one after the other (one build at a time); a click made while one runs waits, the latest one
  winning. Where Jarvis is (« Je compile l'app… », « Je lis la liste de la galerie… », « Je l'installe… »), and a
  failure with its error lines and the full log a click away, are said over the canvas. A failed build is forgotten:
  the next open builds again.
- iOS only: another `platform` is said « pas encore ».
- The index's picture of the deliverable: its first capture, by path.
