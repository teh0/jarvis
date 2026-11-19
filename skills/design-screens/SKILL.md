---
name: design-screens
description: Use when a project needs its screens — presentational code in the app on its components and mock data, each screen in all its states — asked alone (« fais-moi les écrans », « l'écran d'accueil ») or as a step of `design`; the front built first, the backend plugged in after.
metadata:
  kind: step
---

# Build the screens

Each screen as presentational code in the app — its data given to it, no network, no backend — in every state on mock
data, shown in the app's development gallery. The front stands as the mockup; a mission later plugs the backend into
it, reading the product's rules where the project keeps them.

Before your first screen: [common.md](../design/common.md) (`canvas.json`, `design.md`, commits),
[gallery.md](../design/gallery.md), then its stack's file in `../design/gallery/`. The screen's frame and controls:
REQUIRED `ui`; what it shows first: `ux`.

## Your bounds

- **Its inputs first**: the theme generated from validated tokens, the components (`design-system`), and the sitemap's
  numbers (`design-sitemap`). One missing: say so in an `ask` — it made first, or a minimal version marked « À
  compléter » in `design.md`; on the answer, all in this turn. No app code yet: say so, the scaffold first.
- **Presentational only**: the screen takes one value holding what it shows and a callback per action; it never fetches,
  stores, navigates by itself nor reads a service. The wiring is the mission's.
- **Built from what is decided**: the project's Figma file (`jarvis.yaml`'s `figma`): its frame found by name, read
  then; the wireframes and flows when they exist (their layout, words, order), the components
  as they are — a piece the screen needs and the system lacks is added to the system, as `design-system` builds one.
- **One home per fact**: an edge case is a state, an entry; a business rule or what happens off screen goes in the
  project's product docs (`.jarvis/product.md`, its domains) — found there, or asked and written there, a rule the
  product leaves open written « À compléter » —; accessibility is in the screen's code. No file per screen.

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

## 3. The gallery

Each state an entry, `screens/<number>-<name>/<state>`, on mock data that reads like the product, as `gallery.md` says;
each rule the screens need that the product docs lack or leave open — what a state depends on, what happens after each
action, on success and on failure — written there. Then the proof: build, analyzer, the gallery's tests, the canvas
script; a simulator at hand, the captures, each looked at. Done when all pass, each state of step 1 is an entry and
each of those rules is written.

## 4. Validate

One `ask`: how to open the gallery, the screens and their states, each rule « À compléter ». Done when the person
validated and they are committed, `design: screens` — the code, the gallery and the product docs together.

## Handing back

Made as another deliverable's input: no handing back, return to that skill's step. Otherwise: the screens built,
their states, how to open the gallery, the proof run (the captures' paths, or why none), the rules written or left
« À compléter ». In the person's language, five lines at most, one always: the screens run in the gallery on mock
data, not in the app yet; wiring them comes next — a mission, or here.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "I'll fetch the data, it's one call" | The screen takes its data. The wiring is a mission's. |
| "The screenshots are the screens" | A capture is a thumbnail. The deliverable is the code and its states. |
| "Normal, empty, error: that covers it" | The product's rules make states too. Read `.jarvis/`. |
| "I'll note this screen's rules beside it" | A rule has one home, the product docs. The screen's cases are its entries. |
| "No sitemap, I'll name it `home`" | The number ties code, wireframe and flows. Get the sitemap first. |
