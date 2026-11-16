---
name: design-system
description: Use when a project needs its design system — every component drawn from the tokens in all its states, then built in the code on those tokens — asked alone (« fais-moi le design system ») or as a step of `design`; also to formalise the components a codebase already has.
metadata:
  kind: step
---

# Draw and build the design system

The components, each in every state, light and dark, drawn on one sheet from the tokens; then the same components in
the code, using roles only. A fresh agent builds any screen from them without guessing.

Before your first page: [common.md](../design/common.md) (pages, `canvas.json`, `design.md`, commits). Components:
REQUIRED `ui` for the platform's controls and sizes.

## Your bounds

Every value comes from `.jarvis/design/tokens.json`. None yet: say so, and do the tokens first (`design-tokens`) from
what is decided — a design file, a brand guide, the code — before any component. Existing components are kept and
completed, never replaced by invented ones.

## 1. Take stock

Read `.jarvis/design/` (`tokens.json`, `design.md`, the chosen direction's key screen) and the code: its components
library (shadcn, SwiftUI views, React Native components) and the pieces the pages repeat. List the components the
product needs on its platform: the platform's own controls first, as `ui`'s guide for it names them (a native app:
navigation bar, tab bar, list row, segmented control, switch, text field, sheet, alert; the web: header, fields,
select, menus), then buttons, a card, a badge, an empty state, an error, a loading state — each marked existing (its
file) or new. Done when the list exists and every control of the platform the product uses is on it.

## 2. The sheet

Copy `templates/system.html` into `.jarvis/design/system/system.html`, its `tokens.css` link pointing to the project's
(`../tokens.css`). It prints the roles, palette, type, measures and motion from `tokens.css` by itself: fill only its
type samples and its components, with the product's real words. Each component in each state — default, hover or
pressed (pressed on touch), focus, disabled, error — every colour, font size, space and radius a `var(--…)`; a value
the tokens lack is added to `tokens.json` first. Its dark mode is a second frame
(`system.html?mode=dark` or a copy with `<html data-mode="dark">`). Raise the viewport height if the content is more.

Declare both frames in `canvas.json`, `"deliverable": "system"`. Done when the canvas script prints ✓, the renders are
looked at, and the components' styles hold no raw value (no `px` nor `#` outside the template's own chrome).

## 3. The notes

`.jarvis/design/system/components.md`: each component, when to use it, its variants and states, its file in the code.
Done when every component of the sheet has its line.

## 4. Validate

One `ask`: the sheet, what was added to existing components (a missing state), what is new, what is « À compléter ».
Done when the person validates; committed, `design: system`.

## 5. Into the code

On the project's own library, the components built or brought to the roles: a raw colour, size or radius becomes its
role; a new value is a new token first (`design-tokens`). A project with pages: its repeated pieces become components
and its raw values roles, page by page, each change said. Then:

- a check run with the tests: a lint that refuses raw values in the code, and the generated theme compared with
  `tokens.json`;
- a line in `.jarvis/guardrails.md`: the code uses the tokens' roles, a new value is a new token;
- a styleguide page in the app (in development only) rendering the components from the code.

Done when the check passes and each piece is committed on its own.

## Handing back

The components drawn and built, what changed in the code, the check's command, what is « À compléter ». In the
person's language, five lines at most.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "A Markdown spec of the components is enough" | The person judges states they can see. Draw the sheet. |
| "The missing colours, I'll derive them when coding" | A value the sheet needs is a token first (`design-tokens`). |
| "One « oui » covers my three questions" | One question at a time; each gap asked or « À compléter ». |
