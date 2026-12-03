---
name: design-system
description: Use when a project needs its design system — its components built in the app's code on the theme generated from the tokens, each in all its states, shown in the app's development gallery — asked alone (« fais-moi le design system ») or as a step of `design`; also to formalise the components a codebase already has.
metadata:
  kind: step
---

# Build the design system

The components, real code in the app on its generated theme, each in every state on mock data, shown in a gallery the
app has in development only. A fresh agent builds any screen from them.

Before your first entry: [common.md](../design/common.md) (`canvas.json`, `design.md`, commits),
[gallery.md](../design/gallery.md), then the file of the project's stack in `../design/gallery/`: `flutter.md`,
`swiftui.md`, `compose.md` or `web.md`. Components: REQUIRED `ui` for the platform's controls and sizes.

## Your bounds

- **Every value is a role of the generated theme.** No `tokens.json` validated, or no theme generated from it: say so,
  and do that first — REQUIRED: `design-tokens`, its step « Into the code », committed on its own — before any
  component.
- **No app code yet** (nothing scaffolded): say so in an `ask` — the scaffold first (`scaffold`), the system after:
  components drawn apart from the app are a copy that drifts from it.
- Existing components are kept and completed, never replaced.
- A component here, never a whole screen: screens are the app's, built on these components where they live.

## 1. Take stock

Read `.jarvis/design/` (`tokens.json`, `design.md`, the chosen direction, the wireframes, the Figma file's
components), the architecture and the code: its components and the pieces its pages repeat. List the
components the product needs on its platform: the platform's own controls first, as `ui`'s guide for it names them,
then the product's own (a row of its main item, its input, buttons, an empty state, an error, a loading state) —
each marked existing (its file) or new, with its states: every look it takes (selected, done, disabled, error, busy,
a long text, a missing value). Pressed and focus come from the platform and are seen by touching. Done when the list
exists and every control of the platform the product uses is on it.

## 2. Build them

Each component where the architecture puts presentation, its states driven by its parameters, every
colour, text style, space and radius a role of the generated theme; a value the theme lacks goes into `tokens.json`
first, then the theme is regenerated. An existing component: its raw values become roles, its missing states added,
each change said. Touch targets and text as `ui` sets them; the system's text size honoured. Done when every
component of the list exists and its file holds no raw colour, font size, space or radius.

## 3. The gallery

As `gallery.md` and the stack's file say: each state an entry on mock data, `gallery` declared in `canvas.json`. The
gallery is the list of components: no file lists them by hand. Then the proof:
the build and analyzer, the gallery's test, the theme's check (`node tool/tokens/tokens.mjs --check`), the
canvas script; a simulator at hand, the captures, each looked at. Done when all pass and every component's
state is an entry.

## 4. Validate

One `ask`: how to open the gallery (the command for their simulator, the captures on the canvas), what is new, what was
added to existing components, what is « À compléter ». Done when the person validated and it is committed, `design:
system` — the components and the gallery together.

## 5. Keep it held

A line in `.jarvis/guardrails.md`: components and screens take the theme's roles only, a new value is a new token. A
check run with the tests that refuses a raw colour in the components' folder (a test that reads its files), if the
project has none. Done when the check passes and it is committed.

## Handing back

The components built, what changed in existing ones, how to open the gallery, the proof run (the captures' paths, or
why none), what is « À compléter ». In the person's language, five lines at most.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "I'll draw them in HTML first, code them after" | The gallery renders the real components. No app yet: the scaffold first. |
| "The capture shows it, it's done" | A capture is a thumbnail. The deliverable is the code, every state an entry. |
| "The missing colour, I'll type it here for now" | A value the theme lacks is a token first, then regenerated. |
| "No simulator, so no proof" | The build, the analyzer and the gallery's test are. Say the captures wait. |
