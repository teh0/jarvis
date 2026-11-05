# The brand and the tokens

## La charte

`.jarvis/design/brand.md`: the brand's colours, its fonts, its tone (with two lines that sound like it
and one that doesn't), its imagery, what it never does; the logo if there is one — a wordmark set in its
font when there is none, never a drawn logo. From the brand guide when there is one, as it says; from
the chosen direction otherwise.

## Les fondations

The tokens, in the W3C Design Tokens format (2025.10), in `.jarvis/design/tokens/`:

- `palette.tokens.json`: **raw values** — ramps per hue (12 steps, oklch with a hex fallback), the
  spacing unit, durations. Code never reads them.
- `semantic.tokens.json`: **roles**, the only names code uses, each with a `$description` saying when
  to use it. Colours by surface and text pairs — `background`/`foreground`, `card`, `muted`,
  `primary`, `secondary`, `accent`, `destructive`, `success`, `warning` (each with its `-foreground`),
  `border`, `input`, `ring`, `muted-foreground`; then `space`, `radius`, `text` (≤ 6 styles: display,
  title, heading, body, label, caption), `font`, `shadow`, `duration`/`ease`.
- `semantic.dark.tokens.json`: what dark mode changes, same names.
- During `directions`, `directions/<name>.tokens.json`: what each direction overrides.

From an existing source (a Figma export, the code), the values are **theirs**: kept, near-duplicates
merged with why, every value added named with why. Then check every `x` / `x-foreground` pair (4.5:1,
3:1 for large text, borders and focus) and say each failure with its fix.

Show the foundations, validated before anything is written into the code: every role in both modes, the
type scale, the spacing. With the `jarvis-design` tools (the project's design file, open in Jarvis's panel): the
tokens set as its variables (`upsert_variables`, one per role, themed light and dark) and the board built
there, every fill and text bound to a variable (`$--primary`), never a raw value; without them, a page
(`tokens/index.html`).

## Into the code, in the same step

Once validated, the foundations go into the code before the step ends — the components are built on
them. The stack's theme is **generated** from the tokens, never edited by hand: a script in the repo (or the
project's token tool) writes it, with a « generated » header. A web app with Tailwind and shadcn: the
CSS variables of `:root` and `.dark` under shadcn's names, mapped in `@theme inline`; SwiftUI: colour
sets with their dark appearance and a `Tokens.swift`; React Native: a typed `{ light, dark }` object.
