# The iPhone frame

The current iOS (26, Liquid Glass), from Apple's Human Interface Guidelines; derived from Impeccable
(Apache-2.0, `LICENSE-impeccable`) and platform-design-skills (MIT, `LICENSE-platform-design-skills`). Use the
system's own pieces; in a mockup, keep their specs; in code, the system component, never rebuilt.

**The test: would someone fluent on an iPhone trust every screen?** The tell is a port — a burger, a header
with the logo, a web-shaped button, a Material FAB or snackbar, a hand-drawn bar or switch. A request in web or
Android words (« header », « menu burger », « toast », « page ») is read as intent and built in iOS's idiom; say
the translation in the last message.

## Navigation

- **Tab bar** for the top-level sections: 3 to 5, each an SF Symbol (filled) and a one-word label, sections
  never actions. Never a burger or a drawer: a section that doesn't fit in the bar is cut or moved a level
  deeper. It floats as a glass capsule above the bottom edge, content scrolling behind; always there, except
  under a modal. It may minimise on scroll; search can be its trailing tab.
- **Each tab its own navigation stack**: its screen carries a large title, going deeper pushes inside it with
  the tab bar still there, the left-edge swipe back always works; switching tabs keeps each one's place.
- **A multi-step task** (booking, checkout) is a full-screen modal with Cancel; a short one is a sheet.

## Bars

- **Navigation bar**: no background of its own, content scrolls under it. Large title (34, bold, leading) on a
  tab's root, collapsing to inline (17, semibold, centred) on scroll; deeper screens inline. The title names the
  place in under 15 characters — never the app's name or its logo.
- **Bar buttons**: glass, 44 tall, system symbols without borders (a circle), text only where no symbol says it
  (Edit); the standard back chevron and close ✕, never the words « Back » or « Close ». One primary action
  (Done, Save, Add) in the `.prominent` tinted style, trailing; the rest plain, in at most three groups, the
  rare in a More menu. No tinted bar backgrounds.

## Sheets, alerts, destructive actions

- **Sheet** for a short task tied to the context: inset with large radii, a grabber when resizable, Cancel (or
  ✕) leading and Done (or ✓) trailing — never Done alone; the medium detent when it reveals progressively; swipe
  down dismisses, with a confirmation if edits would be lost. One sheet at a time.
- **A destructive choice the person made** (delete, sign out, discard) → a confirmation dialog (action sheet)
  naming what is lost, the destructive button in red, Cancel apart; never the primary style on it. An uncommon,
  heavy one (delete the account) is confirmed; a common, undoable one (a task, a message) isn't — offer Undo.
- **Alert** only to tell of a problem or ask before an unexpected loss: a specific title, buttons named by what
  they do (not OK / Yes), Cancel titled « Cancel ».

## Lists and controls

- **Inset grouped list** for settings and records: rows at least 44 (52 with a 30 icon tile), separators inset
  to the label, a chevron to drill in, a value trailing; actions as plain rows in their own section, the
  destructive one last.
- Switch, segmented control, stepper, picker (menu, wheel, date), search field (`.searchable`), swipe actions,
  context menu, progress, the keyboard of the right type: the system's. Progress sits inline (or in the
  button), never a spinner blocking the screen.
- **What the system owns stays there**: language (per-app language), notification and other permissions,
  appearance — a row opens the app's page in Settings, never an in-app copy.

## Type, colour, materials

- SF Pro for the system's pieces; the text styles with Dynamic Type — body 17, nothing under 11 but the tab
  bar's labels (10). A brand face only for a display moment, scaled with its style. At the accessibility sizes
  rows grow, horizontal stacks turn vertical, nothing is cut.
- Semantic colours (label, secondary label, grouped background, separator) or the project's role tokens, light
  and dark, with a higher-contrast variant; one tint for what is interactive. Dark is not an inversion.
- **Liquid Glass is the controls' layer** — bars, tab bar, floating buttons, sheets — and the system draws it.
  Never glass in the content (cards, rows); a custom glass control sparingly; clear glass only over photos or
  video. Content uses the standard materials if it needs a blur.
- SF Symbols, weight matched to the text beside them. Safe areas: nothing under the status bar, the Dynamic
  Island or the home indicator; only backgrounds bleed.

## Touch, gestures, haptics, motion

- Targets 44 × 44 pt, apart. The system's edges (left back, top corners, bottom home) left alone; every custom
  gesture or swipe action also a visible button or menu item.
- System controls already play haptics. Add one only for an outcome (success, failure) or a snap, by its
  documented meaning and sparingly — never on every tap.
- System transitions (push, sheet rise, reverse on dismiss); a custom one short and tied to an action; Reduce
  Motion swaps slides and parallax for fades.

## Access and permissions

- Every icon-only control labelled for VoiceOver; a row read as one element; reading order follows the eye.
- A permission is asked on the action that needs it, after a line saying why — never at launch; once refused,
  the feature says so and offers Settings. The system's pickers that need none (photos, contacts) first.

## In code

| Piece | SwiftUI | Flutter on iPhone |
|---|---|---|
| Tabs, stack | `TabView` with `Tab`, `NavigationStack` | `CupertinoTabScaffold` + `CupertinoTabBar`, a `CupertinoTabView` per tab |
| Large title | `.navigationTitle` (large at the root) | `CupertinoSliverNavigationBar` |
| Bar buttons | `.toolbar`, the primary in `ToolbarItem(placement: .confirmationAction)` or `.primaryAction` | `CupertinoNavigationBar` `leading` / `trailing` |
| Sheet, dialog | `.sheet` + `.presentationDetents`, `.confirmationDialog`, `.alert` | `showCupertinoSheet` / `showCupertinoModalPopup`, `CupertinoActionSheet`, `CupertinoAlertDialog` |
| List, controls | `List` / `Form` in `Section`s, `Toggle`, `Picker`, `.swipeActions` | `CupertinoListSection.insetGrouped`, `CupertinoListTile`, `CupertinoSwitch`, `CupertinoContextMenu` |
| Type, haptics | text styles, `.sensoryFeedback` | `CupertinoTheme` text styles, the text scaler untouched, `HapticFeedback` |

Flutter's Cupertino widgets do not draw Liquid Glass: keep their structure (translucent bars, content behind),
or a native-backed package if the project chose one.

## Check

Both themes, the largest text size, a fluent user's eye: each piece above is the system's; no burger, drawer,
FAB, snackbar or hand-drawn control; each title names its place.
