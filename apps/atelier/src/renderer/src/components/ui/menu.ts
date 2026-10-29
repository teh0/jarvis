/**
 * The one language of everything that floats over a screen (langage.md; Theo, 2026-10-26: nothing
 * looked cared for — little space, little contrast, no icon): a menu, a right click, a select, the ⌘K, a
 * popover. A panel on the window's surface, a 1 px rule, 8 px corners, 8 px of air inside, a soft shadow; it comes in
 * a 120 ms fade with a 4 px rise. Inside, rows of 36 px with a 16 px icon slot at the left, the label in the strong
 * ink at 500, the shortcut on a key cap at the right; a group opens on a small uppercase mono label; a separator is a
 * 1 px rule with 6 px of margin. The shadcn components (components/ui) wear these classes, and nothing else does.
 */

/** The panel: surface, rule, radius, air, shadow, the shell's tokens and font. */
export const MENU_PANEL =
  'rounded-lg border border-subtle bg-surface-high p-2 text-default shadow-menu'

/** Its entrance: a 120 ms fade and a 4 px rise from the side it opens on; nothing under `prefers-reduced-motion`. */
export const MENU_ENTER =
  'duration-120 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[side=top]:slide-in-from-bottom-1 data-[side=bottom]:slide-in-from-top-1 data-[side=left]:slide-in-from-right-1 data-[side=right]:slide-in-from-left-1 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:duration-80 motion-reduce:animate-none'

/** A row: 36 px, 10 px of side padding, the icon slot, the label at 500 in the strong ink, 6 px corners. An inset row
 *  (a check's, a label's) starts its words where a row with an icon does: 10 + 16 + 10. */
export const MENU_ROW =
  "relative flex h-9 min-w-0 cursor-default items-center gap-2.5 rounded-sm px-2.5 text-sm font-medium whitespace-nowrap text-strong outline-hidden select-none transition-colors duration-120 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[inset]:pl-9 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-muted"

/** The same row under the pointer or the keyboard: the lifted surface, its icon in the plain ink. */
export const MENU_ROW_LIT =
  "focus:bg-active data-[highlighted]:bg-active data-[state=open]:bg-active focus:[&_svg:not([class*='text-'])]:text-default data-[highlighted]:[&_svg:not([class*='text-'])]:text-default"

/** A separator: 1 px at the rule's 9 %, 6 px of margin, edge to edge of the panel. */
export const MENU_SEPARATOR = '-mx-2 my-1.5 h-px bg-border-subtle'

/** A group's label: a small word at 500 in the soft ink, sat on the row under it — a label, not a fact: never mono. */
export const MENU_LABEL = 'flex h-7 items-end px-2.5 pb-1.5 text-xs font-medium text-muted'
