# The Android frame

Material 3, from Android's and Material's guidance. Use the system's own pieces; in a mockup, keep
their specs; in code, the platform component, never rebuilt. An app on both platforms translates
each idiom, never transplants iOS's.

## Navigation

- **Navigation bar** at the bottom for the top-level destinations: 3 to 5, each an icon and a
  label, the active one on a pill indicator behind its icon.
- **Top app bar**: the screen's title, the back arrow (deeper screens), a few actions trailing,
  the rest in an overflow menu.
- System back (the gesture, predictive back) always works.
- Edge to edge: content draws behind the system bars, controls kept clear of the status bar, the
  navigation bar, the cutout and the keyboard.

## Actions and surfaces

- **One primary action**: a floating action button, lower trailing, when the screen has one
  constructive action; otherwise a filled button.
- **Bottom sheet** for a short task, with its drag handle; **dialog** only to interrupt;
  **snackbar** for brief feedback, with an undo when it fits.

## Controls and lists

- Lists in rows (one, two or three lines, a leading icon or avatar, trailing value or control).
- Switch, checkbox, radio, chips, segmented buttons, menus, date and time pickers, text fields with
  their label: Material's.
- Targets 48 × 48 dp at least, about 8 apart.

## Type and icons

- The type roles in sp, following the system's text size: body 16, labels down to 11, titles 22,
  headlines 24 to 32.
- Material Symbols, one style.
- Side margins 16 on a phone.
- Light and dark, following the system; colour roles from the tokens.
