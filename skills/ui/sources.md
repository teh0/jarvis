# Where the signs of the AI look come from

Part of `ui`: read when a line of `slop.md` is questioned or updated. Each line of that list, the upstream rules it
merges, and what is our own. Licences beside this file: `LICENSE-impeccable` (Apache-2.0, with its notice),
`LICENSE-taste` (MIT), `LICENSE-ui-skills` (MIT). Upstream read on 2026-12-01.

- **impeccable**: github.com/pbakaus/impeccable. `antipatterns.json` = `crates/live/assets/antipatterns.json` (rule
  `id`); `craft-floor`, `operate`, `new-work`, `new-work-world`, `adapt.native` = `skill/reference/<name>.md`
  (`rule:` comment id); `documenter` = `skill/agents/impeccable-documenter.md`.
- **taste**: github.com/Leonxlnx/taste-skill, `skills/taste-skill/` (`SKILL.md`, `references/<name>.md`, section
  or `[lint id]`).
- **ui-skills**: github.com/ibelick/skills `skills/baseline-ui/SKILL.md` (section), and github.com/ibelick/ui-skills
  `src/data/playbook.ts` (`slug`).

## Contents

The test · Type · Colour · Layout · Components and icons · Motion · Imagery · Copy · Truth · Web ported to a phone ·
Over-correction · Defects

## The test

- Guess the look from the category, or category plus avoidance: impeccable `new-work` `skill-calibration-saturated-looks`;
  « the brief can earn one back »: impeccable `SKILL.src.md` `skill-brief-wins`, `craft-floor` « Refuse » preamble;
  « one tell proves little, clusters are the signal »: taste `copy-tells.md` intro.

## Type

- Reflex face: impeccable `overused-font`; taste `layout-v4.md` (type, « Never Inter, Roboto… »); platform face kept
  for the frame: impeccable `operate` « Product permissions », `product-typo-one-family`. Instrument Serif: ours
  (`skills/design/common.md`, before this list).
- Italic serif, gradient text: impeccable `italic-serif-display`, `gradient-text`, `craft-floor` `skill-ban-gradient-text`;
  one italic word: ours (`ui` SKILL.md « Never print »).
- Mono as costume: impeccable `craft-floor` `skill-reflex-mono-as-technical`.
- Tracked small capitals: taste `system.md` (« never tracked capitals or small caps »); ui-skills playbook
  `use-sentence-case-labels`; impeccable `wide-tracking`.
- Flat steps, sentence at display size: impeccable `flat-type-hierarchy`, `oversized-h1`; taste `layout-v4.md` (« each
  level at least 1.3x »).
- Pangram specimen: ours (`common.md`).

## Colour

- Cream, serif, terracotta: impeccable `cream-palette`, `new-work` calibration and rendition prior; ours (`common.md`).
- Purple / lavender-cyan gradients, neon on dark: impeccable `ai-color-palette`; taste `system.md` « Never violet or
  lavender »; ui-skills `baseline-ui` « Design ». Lavender-to-cyan seen in a shipped app's AI button (our
  diagnosis, 2026-12). Rainbow strips: ours (`common.md`).
- Glow: impeccable `dark-glow`, `radial-halo`, `radial-spotlight-glow`, `craft-floor` `skill-color-no-glow-halo`;
  ui-skills playbook `avoid-glow-primary-actions`.
- Light or dark by category: impeccable `craft-floor` `skill-reflex-theme-by-habit`.

## Layout

- Same-size cards: impeccable `craft-floor` `skill-ban-identical-card-grids`, `skill-layout-cards-lazy`,
  `icon-tile-stack`; taste `cards.md`.
- Hero metric: impeccable `craft-floor` `skill-ban-hero-metric`; taste `copy-tells.md` `[copy-stat-strip]`.
- Eyebrows, numbered sections: impeccable `kicker-above-heading`, `hero-eyebrow-chip`, `numbered-section-labels`;
  taste `[copy-eyebrows]`, `[copy-numbered]`; ours (`ui` « Never print »).
- Side bar, ghost card: impeccable `side-tab`, `border-accent-on-rounded`, `gpt-thin-border-wide-shadow`,
  `craft-floor` `skill-codex-elevation-radius`; ui-skills playbook `use-shadow-for-elevation`.
- Centred, monotonous spacing: impeccable `monotonous-spacing`, `heading-rhythm`; taste `layout-v4.md` (« no centred
  block wider than half »); ours (`common.md`).
- Glass, stripes, grid lines, grain: impeccable `repeating-stripes-gradient`, `codex-grid-background`, `craft-floor`
  `skill-ban-glassmorphism-default`, `skill-ban-codex-stripes`; taste `cards.md` (« never glass »); ours (`ui`
  « Never print »: paper, grain).
- Modal by reflex: impeccable `craft-floor` `skill-reflex-modal-by-reflex`, `operate` `product-ban-modal-first-thought`.

## Components and icons

- AI marked by sparkles, wand, glow, violet: ours (our diagnosis of a shipped app, 2026-12: sparkles as the AI
  mark, a glowing edge); colour half from impeccable `ai-color-palette`.
- Glyph icons, mixed sets: impeccable `craft-floor` `skill-ban-glyph-icons`; ui-skills playbook `match-icon-stroke-weight`;
  ours (`ui` « Never print »: emoji).
- Chrome standing in for content: impeccable `craft-floor` `skill-reflex-decorative-chrome`.

## Motion

- Bounce, 150–250 ms: impeccable `bounce-easing`, `operate` `product-motion-quick-transitions`; ui-skills `baseline-ui`
  « Animation » (≤ 200 ms, ease-out); taste `motion.md` (« no bounce, no overshoot »).
- Section fades, parallax, load choreography: impeccable `craft-floor` `skill-motion-no-section-fade`, `operate`
  `product-motion-no-page-load-sequence`, `content-hidden-at-rest`; taste `motion.md` « Never ».
- Pulsing dot, cursor, marquee: impeccable `pulsing-dot`, `blinking-cursor`, `marquee`; taste `motion.md` « Never »;
  ui-skills playbook `restrain-high-frequency-motion`. Confetti for routine success: ours (same diagnosis).

## Imagery

- impeccable `shape-assembled-illustration`, `buried-raster`, `broken-image`, `craft-floor` `skill-ban-codex-sketchy-svg`;
  ours (`common.md`: SVG objects, radial gradients as light, grey boxes).

## Copy

- Hype words: taste `copy-tells.md` `[copy-slop-word]`; impeccable `marketing-buzzword`.
- Stock lines, cadence: taste `[copy-stock-phrase]`, `[copy-two-fragment]`, `[copy-contrast]`, `[copy-negation]`;
  impeccable `aphoristic-cadence`.
- Virtue words: taste `[copy-virtue]`.
- Punctuation, buttons, process talk: taste `[copy-em-dash]`, `[copy-exclaim]`, `[copy-reveal]`; impeccable
  `em-dash-overuse`; verb and object: ours (`ux` « Words »).

## Truth

- impeccable `new-work-world` `skill-truth-binds-claims`, `craft-floor` `skill-codex-material-honesty`; taste
  `[copy-proof-figure]`, `[copy-quotes]`, `[copy-cast]`, `[copy-cast-company]`.

## Web ported to a phone

- impeccable `adapt.native` « Web → native » (« Reconform, don't reflow »), `operate`
  `product-ban-reinvented-affordances`; ours (`ios.md`, `android.md`).

## Over-correction

- Format and the hype, specific rows: taste `copy-tells.md` « Over-correction ». Cream to near-black neon: impeccable
  `new-work` calibration (« category-plus-avoidance »). Energy allowed: impeccable `new-work`
  `skill-constraints-rule-out-devices-not-energy`. Glow, cards, motion rows: ours.

## Defects

- impeccable `documenter` rule 5 (« never canonize a craft-floor refusal into the system »).

## Left out

Taste's random dealing of palette and fonts and its website kit; impeccable's image-model comps, pixel diffs
and concept roll; ui-skills' stack choices (Tailwind, Base UI). Our flow picks directions from research with the
person.
