import { cn } from 'cn'
import { TitleMark } from './window'

/**
 * The one language of everything that floats over the desktop (langage.md, « Le bureau »; Theo, 2026-10-26: « il
 * n'y a rien de soigné… peu d'espace, peu de contraste, aucune icône »): a menu, a right click, a select, the ⌘K, a
 * popover. A panel on the window's surface, a 1 px rule, 8 px corners, 8 px of air inside, a soft shadow; it comes in
 * a 120 ms fade with a 4 px rise. Inside, rows of 36 px with a 16 px icon slot at the left, the label in the strong
 * ink at 500, the shortcut on a key cap at the right; a group opens on a small uppercase mono label; a separator is a
 * 1 px rule with 6 px of margin. The shadcn components (components/ui) wear these classes; the design system page
 * draws the same look on a still sample with them.
 */

/** The panel: surface, rule, radius, air, shadow, the bureau's tokens and font. */
export const MENU_PANEL =
  'bureau-tokens light rounded-[var(--bureau-r-menu)] border border-[var(--bureau-bord)] bg-[var(--bureau-fenetre)] p-2 text-[var(--bureau-encre)] shadow-[var(--bureau-ombre-menu)] font-[family-name:var(--bureau-ui)]'

/** Its entrance: a 120 ms fade and a 4 px rise from the side it opens on; nothing under `prefers-reduced-motion`. */
export const MENU_ENTER =
  'duration-120 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[side=top]:slide-in-from-bottom-1 data-[side=bottom]:slide-in-from-top-1 data-[side=left]:slide-in-from-right-1 data-[side=right]:slide-in-from-left-1 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:duration-80 motion-reduce:animate-none'

/** A row: 36 px, 10 px of side padding, the icon slot, the label at 500 in the strong ink, 6 px corners. */
export const MENU_ROW =
  "relative flex h-9 min-w-0 cursor-default items-center gap-2.5 rounded-[var(--bureau-r-entree)] px-2.5 text-ui font-medium whitespace-nowrap text-[var(--bureau-encre-forte)] outline-hidden select-none transition-colors duration-120 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[inset]:pl-[42px] [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg:not([class*='text-'])]:text-[var(--bureau-encre-douce)]"

/** The same row under the pointer or the keyboard: the lifted surface, its icon in the plain ink. */
export const MENU_ROW_LIT =
  "focus:bg-[var(--bureau-highlight)] data-[highlighted]:bg-[var(--bureau-highlight)] data-[state=open]:bg-[var(--bureau-highlight)] focus:[&_svg:not([class*='text-'])]:text-[var(--bureau-encre)] data-[highlighted]:[&_svg:not([class*='text-'])]:text-[var(--bureau-encre)]"

/** A separator: 1 px at the rule's 9 %, 6 px of margin, edge to edge of the panel. */
export const MENU_SEPARATOR = '-mx-2 my-1.5 h-px bg-[var(--bureau-filet)]'

/** A group's label: a small uppercase mono word, letter-spaced, in the pale ink, sat on the row under it. */
export const MENU_LABEL = 'flex h-7 items-end px-2.5 pb-1.5 font-mono text-micro font-medium tracking-[0.08em] uppercase text-[var(--bureau-encre-pale)]'

export function MenuLabel({ children, className }: { children: React.ReactNode; className?: string }): React.JSX.Element {
  return <div className={cn(MENU_LABEL, className)}>{children}</div>
}

/**
 * The head of the « Jarvis » menu: the mark at 16 px, « Jarvis » at 500 in the strong ink, the version in mono grey
 * at the right — the panel says what it is before it lists what it does.
 */
export function MenuHead({ version, className }: { version?: string; className?: string }): React.JSX.Element {
  return (
    <div className={cn('flex h-9 items-center gap-2.5 px-2.5', className)}>
      <TitleMark size={16} />
      <span className="text-ui font-medium text-[var(--bureau-encre-forte)]">Jarvis</span>
      {version && <span className="ml-auto font-mono text-note text-[var(--bureau-encre-pale)] tabular-nums">{version}</span>}
    </div>
  )
}
