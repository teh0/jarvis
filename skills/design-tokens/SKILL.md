---
name: design-tokens
description: Use when a project needs its design tokens — the one `tokens.json` that pages and code take every colour, size and font from, and the code's theme generated from it — asked alone (« fais-moi les tokens ») or as a step of `design`.
metadata:
  kind: step
---

# Write the design tokens

`.jarvis/design/tokens.json`: the design decisions as W3C design tokens, the contract every page and every line of the
app's style reads. The stack's theme is generated from it; nothing else holds a raw value.

Before your first page: [common.md](../design/common.md).

## Your bounds

You write the values that are decided, never a direction: they come from a chosen direction, a brand guide, a mockup's
export, an earlier design file or the code. None of these: say so before any value, and ask — the direction first
(`design-moodboard`, `design-directions`), or a minimal set with the full structure and neutral values, each marked
« À compléter ». The pages' hard-coded values are the components' work (`design-system`).

**The brand's tier is kept**: the `palette` and `font` set by `design-brand` are built on, never changed, renamed or
removed; a step a role needs is added beside, said.

## 1. Collect the values

Read every source: `.jarvis/design/` (`design.md`, `tokens.json`, `directions/<chosen>/tokens.json`), a brand guide,
a Figma file or its export ([figma.md](../design/figma.md)), an earlier design file (its variables), and the code
— the theme (CSS variables, Tailwind `@theme`, a Swift or JS theme) and every raw colour, size, radius, shadow and
font in the pages, counted. The values are **theirs**: near-duplicates (`#F6F1E7`, `#F7F2E9`) merged, each merge
said; every value added named with why. Done when each value you'll write has its source.

## 2. Write `tokens.json`

One file, in the DTCG format (2025.10): groups; each token a `$value`, its `$type` on it or its group; references as
`"{palette.sand.50}"`. Copy the shape of `templates/tokens.json` (its example fill replaced entirely):

- **raw values** first, in `palette`: ramps per hue (oklch with a hex fallback), the spacing unit, durations. Code
  and pages never read them.
- **roles**, the only names code and pages use, each a reference with a `$description` saying when to use it:
  `background`/`foreground`, `card`, `muted`, `primary`, `secondary`, `accent`, `destructive`, `success`,
  `warning` (each with its `-foreground`), `border`, `input`, `ring`, `muted-foreground`; then `space`, `radius`,
  `text` (≤ 6 typography tokens: display, title, heading, body, label, caption), `font`, `shadow`, `duration`/`ease`.
- **dark mode on the role itself**: `"$extensions": { "mode": { "dark": "{palette.ink.950}" } }`, same names.

A rule of the brand (« coral, never a button ») goes in its role's `$description`. Done when every role has both
modes and a source.

## 3. Check it

Run the canvas script: it writes `tokens.css` beside (`templates/tokens.css` shows what it derives); never write it by
hand. Compute every `x` / `x-foreground` pair and text on its ground, in both modes, against WCAG 2.2 AA (4.5:1; 3:1
for large text, borders and focus); each failure said with its fix — on a brand colour, proposed, the person
deciding. Done when every pair is listed with its ratio.

## 4. Show it

Declare `tokens.json` in `canvas.json`, `"deliverable": "tokens"`: the canvas draws its sheet. Then, before anything
goes into the code, an `ask` card: the sheet, the merges, the failures and their fixes, what is « À compléter ».
Done when the person answered it and, validated, it is committed, `design: tokens`.

## 5. Into the code

Once the app is coded, its theme is **generated** from `tokens.json` by Style Dictionary, never written by hand:
`node <this skill's folder>/generator/tokens.mjs init <project> --<output> <path>…` (run, never read) copies the
generator into `tool/tokens/`, writes its `config.json` and generates. Outputs, each where the architecture puts the
theme: `--dart` (Flutter), `--swift` with `--colorsets` (SwiftUI: an asset catalog), `--kotlin` (Compose, under
`java/` or `kotlin/`), `--css` (web: shadcn, Tailwind). The app reads it from its entry point, the starter's theme
removed; a value it lacks goes into `tokens.json`, then `node tool/tokens/tokens.mjs`. No code yet: say it is for after
the scaffold. Then the **design guard** into the project's tests: [guard.md](guard.md). Done when `--check` passes, the
guard runs with the project's tests, the app builds, and it is committed, `design: theme from the tokens`.

## Handing back

What the tokens came from, the merges, each contrast failure and its fix, what is « À compléter », the generated
theme's path and command. In the person's language, five lines at most.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "Faster to write the values straight into `globals.css`" | Then nothing else can read them. `tokens.json` first, the theme generated from it. |
| "While I'm at it, I'll move the pages to the new tokens" | That's the components' work, page by page, shown. |
| "I picked them to pass AA" | Picked isn't checked. Compute every ratio. |
| "The brand's green fails AA: I'll darken it" | It's the brand's. Say it, propose; they decide. |
| "They'll validate on the canvas, then I'll commit" | They answer a card, not your last line. Ask now, commit on their yes. |
