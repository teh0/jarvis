# A web app's screen

The frame of anything used in a browser, a phone-first app too. Sources: GitHub
Primer, IBM Carbon, Vercel's Web Interface Guidelines, WCAG 2.2, Impeccable (`adapt`), Apple's
Human Interface Guidelines (sidebars, toolbars).

## Structure

1. Every screen sits in the app's frame: a sidebar or a top bar listing its areas (nouns, labelled),
   the current one marked, in the same place on every page.
2. The content opens on a page header: the title of this place (an object, a list, a setting —
   never the app's name or a slogan), its actions trailing, a parent link when it is deeper.
3. Each place has an address: pages, tabs, filters and sorts change the URL; Back returns there.
4. Controls sit next to what they act on: filters over what they scope, pagination under its list.

## Interaction

5. Every control has hover and a visible focus besides its other states; everything works with the
   keyboard; nothing only on hover.
6. Targets at least 24 px under a pointer, 44 px at phone width.
7. One primary action per view, trailing in the page header; a destructive one apart, confirmed
   or undoable.

## Widths

8. Rebuild, never squeeze: at phone width the frame folds into a menu or a bottom bar, a list and
   its detail become two pages, a side panel a sheet; the same functions at every width.
9. At 320 px nothing is cut and the page never scrolls sideways; prose under ~75 characters a line.

## Type and data

10. Body 14 to 16 px (16 for reading and on a phone), nothing under 12, the page title around 20 to
    32.
11. Records in a table that works: short headers, numbers right-aligned in tabular figures, sorting,
    a filter, a count or pages, selection when actions apply.

## Controls

12. Button, link, field with its label, select, checkbox, tabs, menu, dialog, table, toast: the
    web's own, the project's component kit if it has one; a dialog only when focus must be held,
    with a close and Esc.
