# The iPhone frame

The current iOS (26, Liquid Glass), from Apple's Human Interface Guidelines. Use the system's own
pieces; in a mockup, keep their specs; in code, the system component, never rebuilt.

## Navigation

- **Tab bar** for the top-level sections: 3 to 5, each an SF Symbol and a one-word label, sections
  never actions. A capsule floating above the bottom edge, the selected tab on a lighter glass
  pill; content scrolls behind it; always there except under a sheet.
- **Navigation bar**: transparent, content scrolls under it. Large title (34, bold, left) on
  top-level screens, collapsing to an inline title (17, semibold, centred) on scroll; back is a
  chevron in a glass circle; side margins 16.
- **Bar buttons**: glass, 44 tall — a circle for a symbol, a capsule for text; the confirming
  action (Done, Save) is the prominent, tinted one, trailing.
- **Each tab is its own navigation stack**: its screen carries the large title, going deeper pushes
  a screen inside it with the tab bar still there, edge-swipe back always works. A multi-step task
  (booking, checkout) is a full-screen modal with Cancel, the tab bar hidden under it.

## Sheets and alerts

- **Sheet** for a short task tied to the context: inset from the edges with large radii, a grabber
  on top, a close (✕) leading and the confirming check trailing; swipe down dismisses. One at a
  time. A long or multi-step task is a full-screen modal.
- **Alert** only to interrupt; **action sheet** for a choice of actions, the destructive one apart.

## Controls and lists

- **Inset grouped list** for settings and records: rows at least 44 (52 with an icon tile of 30),
  separators inset to the label, a chevron to drill in, a value trailing.
- Switch, segmented control, stepper, pickers (wheel, date), swipe actions, context menu, the system
  keyboard with the right type: the system's.
- Targets 44 × 44 pt at least.

## Type and icons

- SF Pro for the system's pieces; the text styles with Dynamic Type: body 17, nothing under 11 but the tab bar's labels (10);
  rows grow and stack at large sizes, nothing is cut.
- SF Symbols, weight matched to the text beside them.
- Safe areas: nothing under the status bar, the Dynamic Island or the home indicator.
- Light and dark, following the system; dark is not an inversion.
