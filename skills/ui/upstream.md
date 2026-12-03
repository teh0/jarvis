# Where ui's rules come from

Not read at run time. Each section of `ui`'s files and the upstream rule it comes from, so a change upstream
(`node scripts/upstream.mjs`) finds the rule it touches. Upstream ids are those of `skills/upstream.yaml`;
« — » means ours. The benchmark behind these choices: `.scratch/design-process/native-benchmark.md`.

## Contents

Native guides · Signs of the AI look

## Native guides

Read at `impeccable` 2ef15b9 and `platform-design-skills` 38dad6e (2026-12-03). « PDS » rules are numbered as in
its `SKILL.md`. Where neither had it, the platform's own page is named.

| Our rule / section | Upstream | File | Upstream rule / section |
|---|---|---|---|
| `ios.md` header: system pieces, never rebuilt | impeccable | `skill/reference/ios.md` | intro; « Platform controls » |
| `ios.md` « The test »: a fluent user's trust, the port's tells | impeccable | `skill/reference/ios.md` | « The iOS slop test » |
| `ios.md` « The test »: web or Android words read as intent, said back | impeccable | `skill/reference/adapt.native.md` | « Platform → platform », « Web → native »; saying it back is ours |
| `ios.md` Navigation: tab bar 3–5, sections not actions, labels, filled symbols | platform-design-skills | `skills/ios/SKILL.md` | Rule 2.1, 7.5; HIG « Tab bars » (labels, filled symbols, never hidden) |
| `ios.md` Navigation: never a burger or a drawer | platform-design-skills | `skills/ios/SKILL.md` | Rule 2.2; « More » tab left (HIG: avoid overflow tabs) |
| `ios.md` Navigation: floating glass bar, minimise, search tab | — | — | HIG « Tab bars », iOS section (2026-12-03) |
| `ios.md` Navigation: each tab its stack, edge-swipe back, state kept | platform-design-skills | `skills/ios/SKILL.md` | Rules 2.4, 2.5, 2.6; impeccable `ios.md` « Edge-swipe back stays alive » |
| `ios.md` Navigation: multi-step task in a full-screen modal | — | — | ours (before), HIG « Sheets » best practices |
| `ios.md` Bars: large → inline title, deeper screens inline | impeccable | `skill/reference/ios.md` | « Large titles » |
| `ios.md` Bars: title names the place, < 15 characters, never the app's name | — | — | HIG « Toolbars » › Titles |
| `ios.md` Bars: glass buttons 44, standard back/close, one `.prominent` trailing, ≤ 3 groups, no tinted backgrounds | — | — | HIG « Toolbars » (Navigation, Actions, Item groupings, Best practices); sizes ours (before) |
| `ios.md` Sheets: Cancel leading / Done trailing, never Done alone, one at a time, swipe with confirmation, medium detent | — | — | HIG « Sheets » |
| `ios.md` Destructive choice → confirmation dialog; heavy confirmed, common undoable | — | — | HIG « Action sheets », « Alerts » (avoid alerts for common undoable actions) |
| `ios.md` Alert: specific title, buttons named by result, « Cancel » | platform-design-skills | `skills/ios/SKILL.md` | Rule 7.2; HIG « Alerts » |
| `ios.md` Lists: inset grouped, 44 rows, swipe actions | platform-design-skills | `skills/ios/SKILL.md` | Rule 7.4; impeccable « Grouped/inset lists » |
| `ios.md` Controls: the system's; progress inline, never blocking | platform-design-skills | `skills/ios/SKILL.md` | Rules 7.6, 7.8, 8.2 |
| `ios.md` What the system owns stays in Settings | platform-design-skills | `skills/ios/SKILL.md` | Rule 8.6 |
| `ios.md` Type: text styles, 17 / 11, brand face scaled, stacks turn at accessibility sizes | platform-design-skills | `skills/ios/SKILL.md` | Rules 3.1–3.5; impeccable « Dynamic Type », « San Francisco carries the UI » |
| `ios.md` Colour: semantic, higher contrast, one tint, dark not inverted | platform-design-skills | `skills/ios/SKILL.md` | Rules 4.1, 4.7, 5.5; impeccable « Color & materials » |
| `ios.md` Liquid Glass: controls' layer only, sparingly, clear over media | — | — | HIG « Materials » › Liquid Glass |
| `ios.md` Symbols, safe areas | platform-design-skills | `skills/ios/SKILL.md` | Rules 1.2, 7.10 |
| `ios.md` Targets, system edges, gesture twins | platform-design-skills | `skills/ios/SKILL.md` | Rules 1.1, 5.7, 6.2, 6.3 |
| `ios.md` Haptics by meaning, sparingly | — | — | HIG « Playing haptics » (PDS Rule 8.7 left: UIKit generators, every action) |
| `ios.md` Motion: system transitions, Reduce Motion | impeccable | `skill/reference/ios.md` | « Motion » |
| `ios.md` VoiceOver labels, a row one element | platform-design-skills | `skills/ios/SKILL.md` | Rules 5.1, 5.2 |
| `ios.md` Permission on the action, why first, Settings once refused, pickers first | platform-design-skills | `skills/ios/SKILL.md` | Rules 9.1, 9.2 |
| `ios.md` In code (SwiftUI / Flutter) | — | — | ours (Flutter column; PDS's `.tabItem` left for `Tab`) |
| `ios.md` Check | impeccable | `skill/reference/ios.md` | « Verifying the build » (dark, large type); capture commands left (`simulator`, `demo`) |
| `android.md` header, « The test » | impeccable | `skill/reference/android.md` | intro, « The Android slop test »; `adapt.native.md` table |
| `android.md` Navigation bar 3–5, labels, filled selected | platform-design-skills | `skills/android/SKILL.md` | R2.1–R2.4 |
| `android.md` Expressive: flexible bar, rail for the drawer, toolbars for the bottom app bar, FAB menu, button groups, loading indicator | — | — | Material 3 Expressive (Google I/O 2025), Compose Material 3 reference |
| `android.md` System back, predictive preview, intercepted only for unsaved input, Up vs Back | platform-design-skills | `skills/android/SKILL.md` | R2.10–R2.13 |
| `android.md` Edge to edge, insets (no opt-out on 16) | platform-design-skills | `skills/android/SKILL.md` | R3.6–R3.8; Android 16 behaviour changes |
| `android.md` Top app bar: variants, 2–3 actions, overflow, scroll behaviour | platform-design-skills | `skills/android/SKILL.md` | R5.5–R5.7 |
| `android.md` One FAB, extended preferred, bottom end | platform-design-skills | `skills/android/SKILL.md` | R5.1–R5.4; impeccable « One FAB, one primary action » |
| `android.md` Bottom sheet with handle, dialog only to interrupt | platform-design-skills | `skills/android/SKILL.md` | R5.8–R5.13 |
| `android.md` Snackbar, Undo, heavy delete confirmed | platform-design-skills | `skills/android/SKILL.md` | R5.14–R5.16, R7.3 |
| `android.md` Progress in place | platform-design-skills | `skills/android/SKILL.md` | R5.19 |
| `android.md` Lists, no chevron, long press never the only way | platform-design-skills | `skills/android/SKILL.md` | 5.7 table, R7.6 |
| `android.md` Controls, chips by kind | platform-design-skills | `skills/android/SKILL.md` | R5.17; impeccable « Material components » |
| `android.md` What the system owns stays there | platform-design-skills | `skills/ios/SKILL.md` | Rule 8.6, carried to Android |
| `android.md` Type in sp, 200 %, roles | platform-design-skills | `skills/android/SKILL.md` | 4.1, R4.1–R4.4 |
| `android.md` Every colour role from a seed, dynamic colour with fallback | platform-design-skills | `skills/android/SKILL.md` | R1.1–R1.5, R1.10, R1.11 |
| `android.md` Tonal elevation, no pure black | impeccable | `skill/reference/android.md` | « Tonal elevation »; PDS R1.8 |
| `android.md` Targets 48, ripple, swipe twins | platform-design-skills | `skills/android/SKILL.md` | R6.5, R7.3–R7.5 |
| `android.md` Haptics by meaning | — | — | Compose `HapticFeedbackType` (PDS R7.7 kept for long press) |
| `android.md` Material motion, Remove animations | impeccable | `skill/reference/android.md` | « Material motion patterns » |
| `android.md` TalkBack descriptions, merged rows, custom actions | platform-design-skills | `skills/android/SKILL.md` | R6.1–R6.4 |
| `android.md` Permissions, Photo Picker, approximate location | platform-design-skills | `skills/android/SKILL.md` | R9.1–R9.6 |
| `android.md` In code (Compose / Flutter) | — | — | ours |
| `android.md` Check | impeccable | `skill/reference/android.md` | « Verifying the build » (theme, font scale); capture commands left |
| `audit-native.md` five dimensions, scores, report | impeccable | `skill/reference/audit.native.md` | whole, its command routing and report storage left |
| Left: widgets, shortcuts, Spotlight, Live Activities, notification channels, iPad and foldables | platform-design-skills | `skills/ios/SKILL.md`, `skills/android/SKILL.md` | sections 10, 8; not a screen's frame |

## Signs of the AI look

Each line of `slop.md` and the upstream rules it merges, read at `impeccable` 2ef15b9, `taste-skill` 952435f,
`ui-skills` 995847c and `ibelick-skills` d6b14c3. Licences beside this file: `LICENSE-impeccable`,
`LICENSE-taste`, `LICENSE-ui-skills` (the same author and text for `ui-skills` and `ibelick-skills`). Impeccable's
short names (`craft-floor.md`, `operate.md`…) are `skill/reference/<name>.md`; Taste's files sit under
`skills/taste-skill/`.

| Our rule / section | Upstream | File | Upstream rule / section |
|---|---|---|---|
| The test: the look guessed from the category, or category plus avoidance | impeccable | `skill/reference/new-work.md` | `skill-calibration-saturated-looks` |
| The test: the brief or research can earn a tell back | impeccable | `skill/SKILL.src.md`; `skill/reference/craft-floor.md` | `skill-brief-wins`; « Refuse » preamble |
| The test: one tell proves little, a cluster is the look | taste-skill | `references/copy-tells.md` | intro (« clusters and repetition are the signal ») |
| Type: reflex face as brand voice | impeccable | `crates/live/assets/antipatterns.json` | `overused-font` |
| Type: reflex face as brand voice | taste-skill | `references/layout-v4.md` | type (« Never Inter, Roboto… ») |
| Type: the platform's face right for the frame | impeccable | `skill/reference/operate.md` | `product-typo-one-family`, « Product permissions » |
| Type: Instrument Serif in the list | — | — | ours (`skills/design/common.md`, before this list) |
| Type: italic serif headlines, gradient text | impeccable | `antipatterns.json`; `craft-floor.md` | `italic-serif-display`, `gradient-text`; `skill-ban-gradient-text` |
| Type: one italic word in a heading | — | — | ours (`ui` SKILL.md « Never print ») |
| Type: mono as costume | impeccable | `skill/reference/craft-floor.md` | `skill-reflex-mono-as-technical` |
| Type: tracked small capitals | taste-skill | `references/system.md` | « never tracked capitals or small caps » |
| Type: tracked small capitals | ui-skills | `src/data/playbook.ts` | `use-sentence-case-labels` |
| Type: tracked small capitals | impeccable | `antipatterns.json` | `wide-tracking` |
| Type: flat steps, a sentence at display size | impeccable | `antipatterns.json` | `flat-type-hierarchy`, `oversized-h1` |
| Type: flat steps | taste-skill | `references/layout-v4.md` | « each level at least 1.3x » |
| Type: pangram specimen | — | — | ours (`common.md`) |
| Colour: cream, serif, terracotta | impeccable | `antipatterns.json`; `skill/reference/new-work.md` | `cream-palette`; calibration and rendition prior |
| Colour: cream, serif, terracotta or clay | — | — | ours (`common.md`) |
| Colour: purple or lavender-cyan gradients, neon on dark | impeccable | `antipatterns.json` | `ai-color-palette` |
| Colour: purple or lavender-cyan gradients | taste-skill | `references/system.md` | « Never violet or lavender » |
| Colour: purple or multicolour gradients | ibelick-skills | `skills/baseline-ui/SKILL.md` | « Design » |
| Colour: lavender-to-cyan, rainbow strips | — | — | ours (a shipped app's AI button, our diagnosis 2026-12; `common.md`) |
| Colour: glow | impeccable | `antipatterns.json`; `craft-floor.md` | `dark-glow`, `radial-halo`, `radial-spotlight-glow`; `skill-color-no-glow-halo` |
| Colour: glow | ui-skills | `src/data/playbook.ts` | `avoid-glow-primary-actions` |
| Colour: light or dark by category | impeccable | `skill/reference/craft-floor.md` | `skill-reflex-theme-by-habit` |
| Layout: same-size cards | impeccable | `craft-floor.md`; `antipatterns.json` | `skill-ban-identical-card-grids`, `skill-layout-cards-lazy`; `icon-tile-stack` |
| Layout: same-size cards | taste-skill | `references/cards.md` | card rules |
| Layout: hero metric | impeccable | `skill/reference/craft-floor.md` | `skill-ban-hero-metric` |
| Layout: hero metric | taste-skill | `references/copy-tells.md` | `[copy-stat-strip]` |
| Layout: eyebrows, numbered sections | impeccable | `antipatterns.json` | `kicker-above-heading`, `hero-eyebrow-chip`, `numbered-section-labels` |
| Layout: eyebrows, numbered sections | taste-skill | `references/copy-tells.md` | `[copy-eyebrows]`, `[copy-numbered]` |
| Layout: eyebrows, numbered sections | — | — | ours (`ui` « Never print ») |
| Layout: side bar, ghost card | impeccable | `antipatterns.json`; `craft-floor.md` | `side-tab`, `border-accent-on-rounded`, `gpt-thin-border-wide-shadow`; `skill-codex-elevation-radius` |
| Layout: one elevation | ui-skills | `src/data/playbook.ts` | `use-shadow-for-elevation` |
| Layout: centred, one spacing | impeccable | `antipatterns.json` | `monotonous-spacing`, `heading-rhythm` |
| Layout: centred | taste-skill | `references/layout-v4.md` | « No centred or right-aligned block wider than half » |
| Layout: centred | — | — | ours (`common.md`) |
| Layout: glass, stripes, grid lines, grain | impeccable | `antipatterns.json`; `craft-floor.md` | `repeating-stripes-gradient`, `codex-grid-background`; `skill-ban-glassmorphism-default`, `skill-ban-codex-stripes` |
| Layout: glass | taste-skill | `references/cards.md` | « never glass » |
| Layout: paper, grain | — | — | ours (`ui` « Never print ») |
| Layout: modal by reflex | impeccable | `craft-floor.md`; `operate.md` | `skill-reflex-modal-by-reflex`; `product-ban-modal-first-thought` |
| Components: sparkles, wand, glow, violet marking AI | — | — | ours (our diagnosis of a shipped app, 2026-12) |
| Components: violet marking AI | impeccable | `antipatterns.json` | `ai-color-palette` |
| Components: glyph icons, mixed sets | impeccable | `skill/reference/craft-floor.md` | `skill-ban-glyph-icons` |
| Components: stroke matched to text | ui-skills | `src/data/playbook.ts` | `match-icon-stroke-weight` |
| Components: emoji as icons | — | — | ours (`ui` « Never print ») |
| Components: chrome standing in for content | impeccable | `skill/reference/craft-floor.md` | `skill-reflex-decorative-chrome` |
| Motion: bounce, 150–250 ms | impeccable | `antipatterns.json`; `operate.md` | `bounce-easing`; `product-motion-quick-transitions` |
| Motion: ease-out, ≤ 200 ms | ibelick-skills | `skills/baseline-ui/SKILL.md` | « Animation » |
| Motion: no bounce | taste-skill | `references/motion.md` | « no bounce, no overshoot » |
| Motion: section fades, parallax, load sequences | impeccable | `craft-floor.md`; `operate.md`; `antipatterns.json` | `skill-motion-no-section-fade`; `product-motion-no-page-load-sequence`; `content-hidden-at-rest` |
| Motion: section fades, parallax | taste-skill | `references/motion.md` | « Never » |
| Motion: pulsing dot, cursor, marquee | impeccable | `antipatterns.json` | `pulsing-dot`, `blinking-cursor`, `marquee` |
| Motion: marquee | taste-skill | `references/motion.md` | « Never » |
| Motion: routine motion | ui-skills | `src/data/playbook.ts` | `restrain-high-frequency-motion` |
| Motion: confetti for routine success | — | — | ours (same diagnosis) |
| Imagery | impeccable | `antipatterns.json`; `craft-floor.md` | `shape-assembled-illustration`, `buried-raster`, `broken-image`; `skill-ban-codex-sketchy-svg` |
| Imagery: SVG objects, radial gradients as light, grey boxes | — | — | ours (`common.md`) |
| Copy: hype words | taste-skill | `references/copy-tells.md` | `[copy-slop-word]` |
| Copy: hype words | impeccable | `antipatterns.json` | `marketing-buzzword` |
| Copy: stock lines, cadence | taste-skill | `references/copy-tells.md` | `[copy-stock-phrase]`, `[copy-two-fragment]`, `[copy-contrast]`, `[copy-negation]` |
| Copy: cadence | impeccable | `antipatterns.json` | `aphoristic-cadence` |
| Copy: virtue words | taste-skill | `references/copy-tells.md` | `[copy-virtue]` |
| Copy: punctuation, process talk | taste-skill | `references/copy-tells.md` | `[copy-em-dash]`, `[copy-exclaim]`, `[copy-reveal]` |
| Copy: em dashes | impeccable | `antipatterns.json` | `em-dash-overuse` |
| Copy: verb and object on buttons | — | — | ours (`ux` « Words ») |
| Truth binds claims, not demonstrations | impeccable | `new-work-world.md`; `craft-floor.md` | `skill-truth-binds-claims`; `skill-codex-material-honesty` |
| Truth: no invented proof, no stock cast | taste-skill | `references/copy-tells.md` | `[copy-proof-figure]`, `[copy-quotes]`, `[copy-cast]`, `[copy-cast-company]` |
| Web ported to a phone | impeccable | `adapt.native.md`; `operate.md` | « Web → native » (« Reconform, don't reflow »); `product-ban-reinvented-affordances` |
| Web ported to a phone: the platform's pieces | — | — | ours (`ios.md`, `android.md`) |
| Over-correction: format, hype and specific rows | taste-skill | `references/copy-tells.md` | « Over-correction » |
| Over-correction: cream to near-black and neon | impeccable | `skill/reference/new-work.md` | calibration (« category-plus-avoidance ») |
| Over-correction: energy stays allowed | impeccable | `skill/reference/new-work.md` | `skill-constraints-rule-out-devices-not-energy` |
| Over-correction: glow, cards, motion rows | — | — | ours |
| A defect that shipped is never a design rule | impeccable | `skill/agents/impeccable-documenter.md` | rule 5 (« never canonize a craft-floor refusal ») |
| Left: random palette and font dealing, website kit | taste-skill | `SKILL.md` | « Deal, never choose by taste »: set aside, our directions come from research |
| Left: image-model comps, pixel diffs, concept roll | impeccable | `new-work-comp.md`, `new-work-world.md` | set aside |
| Left: stack choices (Tailwind, Base UI) | ibelick-skills | `skills/baseline-ui/SKILL.md` | « Stack »: set aside |
