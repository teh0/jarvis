# The app's gallery

Part of `design`: read by `design-system` and `design-screens` before their first entry. The components and screens
are real code in the app; the person sees them, live, in a gallery the app has in development only. How, in each stack,
is in the file of that stack.

## What it is

A second way into the app, built only for development: every component and every screen, each of its states one
**entry**, on mock data. Opened in the simulator, touched by the person; one entry opened alone gives Jarvis its
thumbnail. **A capture is never the deliverable**: the code is, with its states and its notes. A release build holds
none of it, and the stack's file says how that is proven.

## The entries

- **An id**, `<folder>/<name>/<state>`, every part a lowercase slug: `components/task-row/en-retard`,
  `screens/1-0-aujourdhui/vide`. A component by its name in the code (`TaskRow` → `task-row`); a screen by its
  sitemap number and short name, as its wireframe (`1-0-aujourdhui.html` → `1-0-aujourdhui`); a state in the person's
  language. An id given stays: Jarvis and the canvas name entries by it.
- **One list of entries** in the gallery's code, read by the gallery, its test and the opening of one entry: never
  two lists to keep equal.
- **The mock data in one file of the gallery**: the product's real words, plausible values, the long and the odd case
  (a 90-character title, a name with accents, a price with its currency). Never fetched, never random.
- **Every action wired to nothing** (an empty closure): a control shows enabled unless its state says otherwise.
- **The appearance is the system's**: the app follows light and dark; an entry never forces a mode.

## Opening one entry

`JARVIS_GALLERY` in the app's environment: an id opens that entry alone, full screen, without the gallery's chrome;
`/` opens the whole gallery. On the iOS simulator:
`SIMCTL_CHILD_JARVIS_GALLERY=<id> xcrun simctl launch --terminate-running-process <device> <bundle>`.

## In `canvas.json`

- **`gallery`**, how the debug app with its gallery is built and opened, every path from the project's root:
  `{ "platform": "ios", "build": "<command>", "app": "<the .app it builds>", "bundle": "<bundle id>" }`.
- **One frame per entry** in its deliverable's section (`system`, `screens`): `{ "file":
  "<deliverable>/captures/<the id after its folder, / as ->.png", "title": "<its state, in the person's language>",
  "entry": "<id>" }`; a `"mode": "dark"` twin (`…-dark.png`) for the states the person judges in dark too. Before the
  entries, the note frame (`screens/1-0-aujourdhui.md`, `system/components.md`).
- **Captures stay out of git**: `.jarvis/design/**/captures/` in the project's `.gitignore`; they are made again from
  the code. The canvas script takes a capture not yet taken as normal.

## The proof

- **Always**: the project's build and analyzer clean, and the gallery's test passing — every entry rendered on a
  phone, light and dark, at the default text size and at 1.5×; an overflow or an exception fails it.
- **A simulator at hand** (`xcrun simctl` answers, a runtime installed): `node <the design skill's folder>/gallery.mjs
  capture <project>` (run, never read; in the foreground, a long timeout: it takes minutes, and your turn waits for
  it) builds the gallery, makes a simulator of its own, captures every declared entry, deletes it. Then look at every capture: text cut, a control greyed for no reason, a status bar unreadable in
  dark, an empty state with nothing to do. Never the person's simulator nor `serve-sim`. No simulator: say so; the
  captures wait for Jarvis.
