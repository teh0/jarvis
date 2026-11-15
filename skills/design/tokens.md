# The brand and the tokens

## La charte

`.jarvis/design/brand.md`: the brand's colours, its fonts, its tone (with two lines that sound like it
and one that doesn't), its imagery, what it never does; the logo if there is one — a wordmark set in its
font when there is none, never a drawn logo. From the brand guide when there is one, as it says; from
the chosen direction otherwise.

## Les fondations

The tokens, in one file: `.jarvis/design/tokens.json`, in the W3C Design Tokens format (2025.10) — groups, each
token a `$value`, its `$type` on it or its group, references as `"{palette.sand.50}"`:

- **raw values** first, in a `palette` group: ramps per hue (12 steps, oklch with a hex fallback), the spacing
  unit, durations. Code and pages never read them directly.
- **roles**, the only names code and pages use, each with a `$description` saying when to use it, each a
  reference to a raw value. Colours by surface and text pairs — `background`/`foreground`, `card`, `muted`,
  `primary`, `secondary`, `accent`, `destructive`, `success`, `warning` (each with its `-foreground`),
  `border`, `input`, `ring`, `muted-foreground`; then `space`, `radius`, `text` (≤ 6 typography tokens:
  display, title, heading, body, label, caption), `font`, `shadow`, `duration`/`ease`.
- **dark mode on the role itself**: `"$extensions": { "mode": { "dark": "{palette.ink.950}" } }`, same names.

During `directions`, each direction has its own `directions/<name>/tokens.json`, same shape; the chosen one
becomes `tokens.json`, completed. `tokens.css` beside each is derived by `canvas.mjs`, never written by hand.

From an existing source (a Figma export, an earlier design file, the code), the values are **theirs**: kept,
near-duplicates merged with why, every value added named with why. Then check every `x` / `x-foreground` pair
(4.5:1, 3:1 for large text, borders and focus) and say each failure with its fix.

Show the foundations, validated before anything is written into the code: the token sheet the canvas draws from
`tokens.json` (every role in both modes, the type scale, the spacing), declared in `canvas.json`.

## Into the code, in the same step

Once validated, the foundations go into the code before the step ends — the components are built on
them. The stack's theme is **generated** from `tokens.json`, never edited by hand: a script in the repo (or the
project's token tool) writes it, with a « generated » header. A web app with Tailwind and shadcn: the
CSS variables of `:root` and `.dark` under shadcn's names, mapped in `@theme inline`; SwiftUI: colour
sets with their dark appearance and a `Tokens.swift`; React Native: a typed `{ light, dark }` object.
