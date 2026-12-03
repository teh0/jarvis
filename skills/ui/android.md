# The Android frame

Material 3 (its Expressive update where the project's Material version has it) on the current Android (16),
from Android's and Material's guidance; derived from Impeccable (Apache-2.0, `LICENSE-impeccable`) and
platform-design-skills (MIT, `LICENSE-platform-design-skills`). Use the system's own pieces; in a mockup, keep
their specs; in code, the platform component, never rebuilt.

**The test: would someone fluent on Android trust every screen?** The tell is an iPhone app in Android's skin
— chevrons on rows, a back chevron, an action sheet, iOS switches, a title bar drawn by hand — or a web page:
hover, a burger on a phone. A request in iOS or web words is read as intent and built in Material's idiom; say
the translation in the last message.

## Navigation

- **Navigation bar** at the bottom for the top-level destinations on a phone: 3 to 5, each an icon (filled when
  selected) and a label always shown, the active one on its indicator pill. Expressive: the shorter, flexible
  bar. Never a burger or a drawer on a phone (Expressive retires the drawer); more destinations are cut or moved
  a level deeper. A wider window: a navigation rail (expanded for secondary destinations).
- **System back** (the gesture, predictive back) always works and shows its preview; intercepted only to keep
  unsaved input. The top bar's arrow goes up the hierarchy.
- **Edge to edge** (no opt-out on 16): content draws behind the status and navigation bars, controls kept clear
  of them, of the cutout, the gesture edges and the keyboard (the insets).

## Bars and actions

- **Top app bar**: the place's title (small, centre-aligned, medium or large; never the app's name on a deeper
  screen), the back arrow on deeper screens, 2 or 3 icon actions, the rest in an overflow menu; tied to the
  content's scroll (it lifts or collapses).
- **One primary action**: a floating action button at the bottom end when the screen has one constructive action
  — extended with a label for clarity, never two; Expressive: a FAB menu for 2 to 6 related ones. Otherwise a
  filled button. Buttons by emphasis: filled, tonal, outlined, text.
- **Toolbars** (Expressive) for a page's actions in place of the bottom app bar: docked for actions shared by
  pages, floating for this page's; never with the navigation bar on the same screen.

## Surfaces and feedback

- **Modal bottom sheet** for a short task or more options, with its drag handle, scrolling inside when long;
  **dialog** only for a decision that must interrupt — a question as title, actions as text buttons named by
  what they do, trailing, the confirming one last; a full-screen dialog for a long form on a phone.
- **Snackbar** for brief feedback, above the navigation bar, one action (Undo) when it fits. A delete is undone
  from it; a heavy, uncommon one (an account, a slot with bookings) is confirmed by a dialog first.
- **Progress** in place (a progress indicator, Expressive's loading indicator) or a skeleton of the layout, never
  a screen blocked.

## Lists and controls

- Lists in rows (`ListItem`: one, two or three lines, a leading icon or avatar, a trailing value or control), no
  chevron; a long press opens a menu or multi-select, never the only way to an action.
- Switch, checkbox, radio, chips (filter, input, assist, suggestion), segmented and split buttons, button
  groups, menus, date and time pickers, text fields with their label and supporting text: Material's.
- **What the system owns stays there**: language (per-app language), permissions, notification channels — a row
  opens the system's page, never a copy.

## Type, colour, shape

- The type roles in sp, never dp, following the system's font size up to 200 % with nothing clipped: body 16,
  labels down to 11, titles 22, headlines 24 to 32. A brand face through the type scale, not per screen.
- **Colour roles, every one**: primary, secondary, tertiary and their containers, surfaces and their container
  levels, outline, error — each with its `on` role, derived from the brand colour (Material Theme Builder or a
  seed), in light and dark. A scheme of four roles leaves the rest on Material's baseline purple. Dynamic colour
  from the wallpaper on 12+ with this scheme as fallback, unless the brand says otherwise (say why).
- Elevation by tonal surface levels, not shadows; never pure black in dark. Shapes from the theme's scale;
  Expressive's shape morphs and springs only where the project's Material version has them.
- Material Symbols, one style. Side margins 16 on a phone, 24 wider.

## Touch, gestures, haptics, motion

- Targets 48 × 48 dp, 8 apart (the components already do it). A ripple on everything tappable. Every swipe
  (dismiss, reorder) also reachable without the gesture, and undoable.
- Haptics by meaning, sparingly: confirm, reject, a toggle, a long press — the system's constants, never a raw
  vibration.
- Material motion (container transform, shared axis, fade through) with the theme's motion scheme; the system's
  Remove animations setting gets a fade or a cut.

## Access and permissions

- Every icon-only control has a content description saying the action (« Delete this slot », not « Bin icon »), decorative
  ones none; a row merged into one TalkBack element; swipe and long-press actions also as accessibility actions.
- A permission is asked on the action that needs it, after a line saying why — never at launch; refused, the
  feature degrades and offers the system's page. The Photo Picker and approximate location first.

## In code

| Piece | Compose | Flutter on Android |
|---|---|---|
| Frame, insets | `enableEdgeToEdge()`, `Scaffold` padding | `Scaffold`, `SafeArea` where a bar isn't |
| Navigation | `NavigationBar` (Expressive: `ShortNavigationBar`), `NavigationRail`/`WideNavigationRail`, `BackHandler` only for unsaved input | `NavigationBar`, `NavigationRail`, `PopScope` |
| Top bar | `TopAppBar` family + `scrollBehavior` and `Modifier.nestedScroll` | `SliverAppBar` / `AppBar` with `scrolledUnderElevation` |
| Actions, surfaces | `ExtendedFloatingActionButton`, `ModalBottomSheet`, `AlertDialog`, `SnackbarHost` | `FloatingActionButton.extended`, `showModalBottomSheet(showDragHandle: true)`, `AlertDialog`, `ScaffoldMessenger` |
| Colour, type | `MaterialTheme(colorScheme, typography)`, `dynamicLightColorScheme`/`dynamicDarkColorScheme` | `ColorScheme.fromSeed`, `DynamicColorBuilder` if the project has it, `TextTheme` |
| Haptics | `LocalHapticFeedback` with `HapticFeedbackType.Confirm`, `Reject`, `ToggleOn`… | `HapticFeedback` |

## Check

Both themes, the font at 200 %, a fluent user's eye: each piece above is Material's; no chevron, action sheet or
hand-drawn bar; every colour from a role of a complete scheme.
