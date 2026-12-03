# Where ui's rules come from

Not read at run time. Each section of `ui`'s files and the upstream rule it comes from, so a change upstream
(`node scripts/upstream.mjs`) finds the rule it touches. Upstream ids are those of `skills/upstream.yaml`;
« — » means ours. The benchmark behind these choices: `.scratch/design-process/native-benchmark.md`.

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
