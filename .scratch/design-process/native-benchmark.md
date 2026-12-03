# Native guides — benchmark (2026-12-03)

What `skills/ui/ios.md` and `skills/ui/android.md` take from the outside guides. Read whole:

- **Ours** (before): `skills/ui/ios.md` (41 lines), `skills/ui/android.md` (37 lines).
- **Impeccable** (Apache-2.0, pbakaus/impeccable): `skill/reference/ios.md` (51), `android.md` (46),
  `adapt.native.md` (58), `audit.native.md` (153). Its NOTICE says its `ios.md`/`android.md` are distilled from
  platform-design-skills.
- **platform-design-skills** (MIT, ehmo/platform-design-skills @ 38dad6e, 2026-11-29): `skills/ios/SKILL.md`
  (1 083), `skills/android/SKILL.md` (1 051), README, CHANGELOG (v1.1.1). « PDS » below.
- Checked against today's platforms: Apple's HIG pages (tab bars, toolbars, sheets, action sheets, alerts,
  materials, buttons, playing haptics, motion — read through their JSON, 2026-12-03), the Compose Material 3
  API reference, Android 16's behaviour changes, Material 3 Expressive's announced changes.

## Verdict

PDS is the most complete (450+ rules, code for every one) but 1 000 lines per platform, mostly code an agent
already writes, and it is **behind the platforms**: no Liquid Glass at all, no Material 3 Expressive, the
deprecated `.tabItem`, UIKit haptic generators. Impeccable is PDS cut to what decides — the best *shape*
(a slop test, one line per rule, verification) — but it keeps PDS's datedness, says nothing of sheets'
buttons, destructive actions, permissions or haptics, and its verification lines drive simulators (out of
`ui`'s scope: Jarvis's `simulator`/`demo` own that). Ours was the only one written for iOS 26 (floating tab
bar, glass buttons), but it misses the decisions the evals show going wrong: a burger kept on an iPhone, a
web or Android idiom transplanted, a partial Material colour scheme. **Taken:** Impeccable's shape and slop
test; PDS's rules where they decide (no hamburger, system settings stay in Settings, permission in context with
a path to Settings, colour roles in full, sheets' buttons, haptics by meaning, the translation table); Apple's
and Google's current pages for what both outside guides miss. **Left:** code samples, system integration
(widgets, shortcuts, Spotlight, notification channels), iPad/foldable detail, scores.

## Per topic

| Topic | Ours (before) | Impeccable | PDS | Better | Take / leave |
|---|---|---|---|---|---|
| **Navigation** | Tab bar 3–5, each tab its own stack, multi-step task in a full-screen modal; Android bar 3–5 + system back | Tab bar for 2–5 sections, never actions; edge-swipe back stays alive; Android bar on compact, rail/drawer on expanded; predictive back | Same plus « never a hamburger », a 5+ « More » tab, state kept across tabs, Up ≠ Back, drawer + bar for 5+ on compact | PDS on content, ours on iOS 26 | Take « never a burger or drawer on a phone — sections go in the bar », state kept per tab. Leave PDS's « modal drawer + bar » for 5+ (Material 3 Expressive deprecates the drawer for the expanded rail); cut sections instead (`ux`). |
| **Bars** | Floating glass tab bar, transparent nav bar, large title 34 → inline 17, glass bar buttons, prominent Done trailing | Large titles on top-level, inline on detail; top app bar + FAB | `.navigationBarTitleDisplayMode(.large)`, top app bar small/medium/large with scroll behaviour, 2–3 actions then overflow | Ours + HIG | Keep ours; add from the HIG: standard back and close symbols (never a « Back » label), one `.prominent` action trailing, few tinted controls and no bar backgrounds, title is the place (< 15 characters, never the app's name), tab bar minimise behaviour and search tab. Android: take PDS's scroll behaviour and 2–3 actions. |
| **Touch targets** | 44 pt / 48 dp, 8 apart | Same | Same, with code | Equal | Keep. |
| **Type & Dynamic Type** | Text styles, body 17, floor 11 (tab labels 10), rows grow; sp roles body 16 | Text styles, no hard-coded sizes, SF carries UI, brand face in display moments; sp, Roboto | Same plus custom fonts via `relativeTo:`/`UIFontMetrics`, layout switches at accessibility sizes, Bold Text; Android type scale table, test at 200 % | PDS | Take: custom face scaled with its text style (`Font.custom(_:size:relativeTo:)`, Flutter text scaler untouched), stacks switch at accessibility sizes, Android tested at 200 %. Leave the full 15-role table (the platform has it). |
| **Colour & materials** | Light/dark following the system; colour roles from tokens | Semantic system colours, one tint, system materials only; Android colour roles, Dynamic Color with static fallback, tonal elevation | Semantic colours, background hierarchy, P3, Increase Contrast; full colour-role table, on-colours, seed + Theme Builder, never a hand-picked tone | PDS + HIG | Take: semantic colours / roles, one tint, **every** Material role generated from a seed (the red run left containers on the baseline purple), dynamic colour with a fallback or a reason. From the HIG (missing in both): Liquid Glass is the controls' layer only — never in content, custom glass sparingly, clear glass only over media. Leave P3 (asset detail). |
| **Material 3 Expressive** | — | — | — | Google's own (2025) | Add: flexible (shorter) navigation bar, expanded rail in place of the drawer, docked/floating toolbars in place of the bottom app bar, FAB menu, button groups, loading indicator — when the project's Material version has them, never forced. |
| **Components** | Inset grouped list, system controls, swipe actions, context menu; Material controls, FAB, snackbar | Platform controls, SF Symbols, grouped lists, one FAB, snackbars | Button styles by role, alerts 2–3 buttons, search, progress inline, SF Symbol modes and effects; FAB extended preferred, chips by kind, top app bar variants | PDS | Take: button style follows role (one prominent), destructive role, `.searchable`, progress inline never a blocking spinner, extended FAB, chips by kind. Leave symbol rendering modes and effects (detail). |
| **Sheets & modals** | Sheet inset, grabber, ✕ leading, check trailing; alert interrupts, action sheet for actions | Sheet for focused task, full-screen cover for immersion, Cancel/Done, swipe-to-dismiss unless data loss | Sheet with detents, Cancel/Send, never stacked; alert only for critical, 2–3 buttons | HIG | Take from the HIG: Cancel leading / Done trailing, never Done alone, one sheet at a time, swipe to dismiss with a confirmation if edits would be lost, medium detent for progressive disclosure; a destructive choice the person asked for → a confirmation dialog (action sheet), the destructive button not the primary; no alert for a common undoable delete. Android: modal bottom sheet with drag handle, dialog only to interrupt. |
| **Gestures** | Edge-swipe back | Edge-swipe back never disabled; predictive back never hijacked | Gesture table, system gestures reserved, every gesture has a visible alternative, Android gesture insets | PDS | Take: every custom gesture has a visible button or menu twin; system edges left alone. |
| **Haptics** | — | — | UIKit generators; Compose `LongPress` only | HIG + current APIs | Add: system controls already play them; add one only to confirm an outcome or a snap, by its documented meaning, sparingly — SwiftUI `.sensoryFeedback`, Compose `HapticFeedbackType.Confirm/Reject/ToggleOn…`, Flutter `HapticFeedback`. Leave UIKit generators. |
| **Motion** | « honours reduced motion » (in SKILL.md) | System transitions, Reduce Motion; Material container transform / shared axis / fade through, Remove animations | Reduce Motion code; predictive back progress | Impeccable | Take Impeccable's two lines per platform. |
| **Accessibility** | 4.5:1 in SKILL.md; nothing native | Audit grid: labels, order, scaling, targets, Reduce Motion, contrast | VoiceOver labels, sort priority, Bold Text, Increase Contrast, Switch Control; TalkBack descriptions, merged semantics, custom actions | PDS | Take: every icon-only control labelled for VoiceOver/TalkBack, a row read as one element, swipe actions also as accessibility actions. Leave the APIs list. |
| **Permissions** | In `ux` (« asked when it serves ») | — | In context, rationale first, path to Settings on denial, Sign in with Apple, Photo Picker, approximate location | PDS | Take: asked on the action that needs it, a path to Settings once denied, the system pickers that need no permission (Photo Picker, `PhotosPicker`). Sign in with Apple → leave to `foundation-sign-in`. |
| **System settings** | — | — | « Never duplicate system-level controls in-app » | PDS | Take: language (per-app language), notifications permission, appearance follow the system; the app links to Settings. |
| **Translation between platforms / from the web** | « translate each idiom, never transplant iOS's » | Table iOS ↔ Android, web → native « reconform, don't reflow » | — | Impeccable | Take the table and « the person's web or other-platform words are read as intent, the idiom is the platform's », said back in the last message. |
| **Verification** | `ui` step 4: each piece of the frame ticked | Simulator / emulator capture, dark + large text, hardware honesty | Evaluation checklist per platform | PDS checklist + Impeccable's two settings | Take a short check per guide: both themes, largest text, the slop test. Leave capture commands (`simulator`, `demo`). |
| **Audit** | — | 5 dimensions × 0–4, P0–P3, report | Checklists | Impeccable | Take into `skills/ui/audit-native.md`, cut of its command routing and storage; not wired yet (an end-of-ticket design review will). |

## Outdated, against iOS 26 and Android 16

- **PDS iOS**: no Liquid Glass anywhere (floating tab bar, glass bar buttons, prominent action, scroll edge
  effect); `.tabItem` (deprecated since iOS 18 for `Tab`); UIKit feedback generators where SwiftUI has
  `.sensoryFeedback` (iOS 17); `Rule 1.3` « primary action at the bottom » now mostly a tab-bar accessory or a
  bottom toolbar.
- **PDS Android**: no Material 3 Expressive; drawer for 5+ destinations (being deprecated for the expanded
  rail); `calculateWindowSizeClass` (now `currentWindowAdaptiveInfo().windowSizeClass`); bottom app bar
  implied (deprecated for the docked toolbar); edge to edge said « enforced from 15 » — on 16 the opt-out is
  gone, and predictive back animations are on by default for apps targeting 16.
- **Impeccable**: inherits both; « system materials … no hand-rolled glassmorphism » is right but does not
  name Liquid Glass's two layers.
- **Ours**: right on iOS 26 bars; silent on Material 3 Expressive and on Android 16.
- **Flutter**: Cupertino widgets do not draw Liquid Glass (Flutter's issue 170310 still open; native-backed
  packages exist). The guide keeps the structure and says so, without naming a package.
