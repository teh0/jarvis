---
name: design-screens
description: Use when a project needs its screens — presentational code in the app on its components and mock data, each screen in all its states, with a short note of what it can't show — asked alone (« fais-moi les écrans », « l'écran d'accueil ») or as a step of `design`; the front built first, the backend plugged in after.
metadata:
  kind: step
---

# Build the screens

Each screen as presentational code in the app — its data given to it, no network, no backend — in every state on mock
data, shown in the app's development gallery; beside it, a note of what it can't show. The front stands as the
mockup; a mission later plugs the backend into it, reading the note.

Before your first screen: [common.md](../design/common.md) (`canvas.json`, `design.md`, commits),
[gallery.md](../design/gallery.md), then the file of the project's stack in `../design/gallery/`: `flutter.md`,
`swiftui.md`, `compose.md` or `web.md`. The screen's frame and controls: REQUIRED `ui`; what it shows first: `ux`.

## Your bounds

- **Its inputs first**: the theme generated from validated tokens, the components (`design-system`), and the sitemap's
  numbers (`design-sitemap`). One missing: say so in an `ask` — it made first, or a minimal version marked « À
  compléter » in `design.md`; on the answer, all in this turn. No app code yet: say so, the scaffold first.
- **Presentational only**: the screen takes one value holding what it shows and a callback per action; it never fetches,
  stores, navigates by itself nor reads a service. The wiring is the mission's.
- **Built from what is decided**: the project's Figma file (`jarvis.yaml`'s `figma`): its frame found by name, read
  then; the wireframes and flows when they exist (their layout, words, order), the components
  as they are — a piece the screen needs and the system lacks is added to the system, as `design-system` builds one.
- **A rule the product doesn't give** is never shown as decided: asked, or « À compléter » in the note.

## 1. Choose the screens

Read the sitemap, the flows, the wireframes, `.jarvis/` (the product's rules, its users, its glossary, the bricks:
offline, accessibility, payments) and `.jarvis/design/` (`design.md`, `system/components.md`). Take the screens asked
for, else those of the wireframed flows. For each, list its states: normal, empty, loading, error, offline when the
product works offline, a long text, and every state a rule of the product makes (a trial already taken, a full slot, a
late task). Done when each screen has its sitemap number and name, and its states each tied to what causes them.

## 2. Build each screen

In the code, where the architecture puts screens, named after it (`1-0-aujourdhui` → the screen's type and file in the
stack's naming): its data as one type whose cases or fields are its states, its actions as callbacks; built of the
system's components, every value a role of the theme; the platform's frame (title, navigation, tab bar) as `ui` sets
it. Done when every screen of step 1 builds, holds no raw colour, font size, space or radius, and fetches nothing.

## 3. The gallery and the notes

Each state an entry, `screens/<number>-<name>/<state>`, on mock data that reads like the product; the gallery's test
covering them. Beside each screen, `.jarvis/design/screens/<number>-<name>.md` — short, in the person's language:

- a first line: its code file and type, its gallery entries;
- **Ce que l'écran ne montre pas**: the rules (what each state depends on, the limits, the prices), the data (where
  it comes from, its order, its edge cases), what happens off screen (after each action, on success and failure), the
  accessibility (what is read aloud, what doesn't rest on colour alone);
- **À compléter**: each rule the product leaves open.

Declare `gallery`, one section per screen (`"deliverable": "screens"`, the note first, then its entries) in
`canvas.json`. Then the proof: build, analyzer, the gallery's test, the canvas script; a simulator at hand, the
captures, each looked at. Done when all pass and each screen has its entries and its note.

## 4. Validate

One `ask`: how to open the gallery, the screens and their states, each rule « À compléter ». Done when the person
validated and they are committed, `design: screens` — the code, the gallery and the notes together.

## Handing back

Made as the input of another deliverable: no handing back, return to that skill's step. Otherwise: the screens built,
their states, how to open the gallery, the proof run (the captures' paths, or why none), what is « À compléter ». In
the person's language, five lines at most.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "I'll fetch the data, it's one call" | The screen takes its data. The wiring is a mission's, read from the note. |
| "The screenshots are the screens" | A capture is a thumbnail. The deliverable is the code and its states. |
| "Normal, empty, error: that covers it" | The product's rules make states too. Read `.jarvis/`. |
| "No sitemap, I'll name it `home`" | The number ties code, wireframe and note. Get the sitemap first. |
