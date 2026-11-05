# The components, the test, the handoff

## Les composants

First a **sheet**: one page with every element in the chosen style — buttons, fields, selects,
toggles, a card, a list row, a badge, a tab bar or a header, an empty state, an error, a loading
state — each in every state (default, hover or pressed, focus, disabled, error), light and dark; in the
design file when the `jarvis-design` tools are there, bound to its variables as the foundations are. Then the
components in the code, on the project's own library (shadcn, SwiftUI views…), using roles only. A
project with code: its repeated pieces become components and its raw values become roles, page by page,
each change shown.

`.jarvis/design/components.md`: each component, when to use it, its variants and states.

## Ton test

Write a five-minute script for the person to run with 3–5 people who look like the users: show the
sheet and a screen for five seconds, then ask what it is for, which words fit it (the mood words among
others), what they'd tap first; in the real conditions when they matter (a phone outdoors). Put the
script to the person; write what came back in `design.md`, and what it changes.

## La remise au code

- the check: a lint that refuses raw values (colours, sizes, radii) in the code, and the generated theme
  compared with the tokens — both run with the tests;
- a line in `.jarvis/guardrails.md`: the code uses the tokens' roles, a new value is a new token;
- a styleguide page in the app (in development only) rendering the components from the code;
- a fresh agent (`investigator`) reads `.jarvis/design/` and lists what it would have to guess to build a
  screen: each answer goes in the right piece.
