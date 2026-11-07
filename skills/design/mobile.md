# A phone app's screen

Read with `screens.md` when the product is a phone app. Sources: Apple's Human Interface
Guidelines, Material 3, Impeccable (`ios`, `android`), UI/UX Pro Max. Where the two platforms differ,
name both (iOS · Android).

## Structure

1. The top-level sections sit in one persistent bottom bar of 3 to 5 labelled destinations —
   sections, never actions —, the current one marked, in the same place on every top-level screen
   (tab bar · navigation bar).
2. Going deeper is a stack: a top bar with the screen's title and a back control.
3. A short task opens as a sheet over its context, with Cancel and Done; a long one is a full screen.
4. The most important first, at the top; one screen, one job.

## Touch

5. Every target at least 44 pt · 48 dp, about 8 apart.
6. One primary action per screen, in thumb reach (the lower half, or the top bar's trailing slot);
   one or two secondary; the rest in a menu.
7. Nothing under the status bar, the notch, the home indicator or the keyboard; fixed bars keep
   their space so no content hides behind them.
8. Every gesture also has a visible control.

## Type and space

9. Body 17 pt · 16 sp, nothing under 11, the biggest title near the platform's large title (~34).
10. Text grows with the system setting: rows grow, side-by-side items stack, nothing is cut.
11. Side margins about 16.

## Controls

12. Switch, segmented control, picker, sheet, alert, swipe actions, toast · snackbar: the
    platform's, never the web's.
