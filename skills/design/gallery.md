# The app's gallery

Part of `design`: read by `design-system` and `design-screens` before their first entry. The components and screens
are real code in the app; the person sees them, live, in a gallery the app has in development only. How, in each stack,
is in the file of that stack.

## What it is

A second way into the app, built only for development: every component and every screen, each of its states one
**entry**, on mock data. Opened in the simulator, touched by the person; one entry opened alone gives Jarvis its
thumbnail. **A capture is never the deliverable**: the code is, with its states. A release build holds none of it, and
the stack's file says how that is proven.

## The entries

- **An id**, `<components|screens>/<name>/<state>`, every part a lowercase slug: `components/task-row/en-retard`,
  `screens/1-0-aujourdhui/vide`. A component by its name in the code (`TaskRow` → `task-row`); a screen by its
  sitemap number and short name, as its wireframe (`1-0-aujourdhui.html` → `1-0-aujourdhui`); a state in the person's
  language. An id given stays: Jarvis and the canvas name entries by it.
- **A title**, the state in the person's language with its accents (« Essai déjà pris »), and **dark** for a state the
  person judges in dark too: it gets a second capture.
- **One list of entries** in the gallery's code, read by the gallery, its tests, the opening of one entry and Jarvis:
  never a second list to keep equal, in `canvas.json` or anywhere.
- **The mock data in one file of the gallery**: the product's real words, plausible values, the long and the odd case
  (a 90-character title, a name with accents, a price with its currency). Never fetched, never random.
- **Every action wired to nothing** (an empty closure): a control shows enabled unless its state says otherwise.
- **The appearance is the system's**: the app follows light and dark; an entry never forces a mode.

## How Jarvis opens and reads it

- `JARVIS_GALLERY` in the app's environment: an id opens that entry alone, full screen, without the gallery's chrome;
  `/` opens the whole gallery. On the iOS simulator:
  `SIMCTL_CHILD_JARVIS_GALLERY=<id> xcrun simctl launch --terminate-running-process <device> <bundle>`.
- **The list mode**: `JARVIS_GALLERY_LIST=<file>` makes the app write its entries there and quit, showing nothing —
  a JSON array in the list's order, `{ "id", "title", "kind": "components" | "screens", "name", "state" }`, a dark
  twin after its state with `"mode": "dark"`. A screen's entries add `"wired": true` once the app's real navigation
  reaches it on real data; absent, it is in the gallery only. Jarvis runs it after each build and draws the design
  system and the screens from it, each screen in the gallery or in the app.
- `canvas.json` holds only how the app is built and opened, every path from the project's root: `"gallery": {
  "platform": "ios", "build": "<command>", "app": "<the .app it builds>", "bundle": "<bundle id>" }`. No section, no
  frame for an entry.
- **Captures stay out of git**: `.jarvis/design/**/captures/` in the project's `.gitignore`; they are made again from
  the code.

## When the gallery is created

- **A completeness test**, run by the project's test runner: it fails when a screen or a component has no entry. The
  folders it reads are the architecture's (`.jarvis/architecture.md`, the `AGENTS.md`: `features/*/ui/`, `lib/screens/`),
  never guessed; the screens' with the first screen in the gallery. It checks that each file has an entry, not which
  states.
- **These lines in the project's `AGENTS.md`**, in its language, where its conventions are:
  - screens and components take their data and callbacks, and never fetch, store nor navigate by themselves;
  - a screen in the gallery is wired to its data, never redone; once the app's navigation reaches it on real data, its
    gallery entries say `wired`;
  - a new screen or component gets its gallery entries, each of its states;
  - with a Figma file for the project, it is the reference for the look: read the screen there again before changing
    how it shows.

## The proof

- **Always**: the project's build and analyzer clean, and the gallery's tests passing — every entry rendered on a
  phone, light and dark, at the default text size and at 1.5×, an overflow or an exception failing it; the list mode
  holding every entry; the completeness test.
- **A simulator at hand** (`xcrun simctl` answers, a runtime installed): `node <the design skill's folder>/gallery.mjs
  capture <project>` (run, never read; in the foreground, a long timeout: it takes minutes, and your turn waits for
  it) builds the gallery, makes a simulator of its own, reads the app's list, captures every entry, deletes it. Then
  look at every capture: text cut, a control greyed for no reason, a status bar unreadable in dark, an empty state
  with nothing to do. Never the person's simulator nor `serve-sim`. No simulator: say so; the captures wait for
  Jarvis.
