import { cn } from 'cn'

/**
 * One of a window's three controls: in the Jarvis skin a 32 px quiet button with a thin 14 px glyph (−, +, ×) in soft
 * ink, lighter under the pointer, the close one on a faint red fond under the pointer, paler on the window without the
 * focus; in the XP skin a 12 px coloured light (bureau.css, `.bureau-feu`). Its meaning is in its label and tooltip too.
 */
export function WindowButton({ role, label, className, ...props }: { role: 'close' | 'minimise' | 'maximise'; label: string } & Omit<React.ComponentProps<'button'>, 'role'>): React.JSX.Element {
  return (
    <button type="button" className={cn('bureau-feu grid size-8 shrink-0 place-items-center rounded-[var(--bureau-r-controle)]', className)} data-ctl={role} aria-label={label} title={props.title ?? label} {...props}>
      <svg viewBox="0 0 12 12" className="size-3.5" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
        {role === 'close' && <path d="M3.8 3.8 8.2 8.2M8.2 3.8 3.8 8.2" />}
        {role === 'minimise' && <path d="M3.2 6h5.6" />}
        {role === 'maximise' && <path d="M6 3.2v5.6M3.2 6h5.6" />}
      </svg>
    </button>
  )
}

/** The logo's cells on its 3 × 3 grid: the glider that reads as a J. */
export const LOGO: [number, number][] = [
  [0, 2],
  [1, 0],
  [1, 2],
  [2, 1],
  [2, 2],
]

/**
 * Jarvis's mark: the glider's five cells on the logo's 3 × 3 grid, in the skin's colour, at any size — 14 px in a title
 * bar, 16 px at the head of a menu, 18 px on the bar's « Jarvis ». The gap between two cells grows with it.
 */
export function TitleMark({ light = false, size = 14, className }: { light?: boolean; size?: number; className?: string }): React.JSX.Element {
  const gap = size >= 16 ? 2 : 1
  return (
    <span className={cn('grid shrink-0 grid-cols-3 grid-rows-3', className)} style={{ width: size, height: size, gap }} aria-hidden>
      {Array.from({ length: 9 }, (_, i) => (
        <i key={i} className={LOGO.some(([r, c]) => r * 3 + c === i) ? (light ? 'bg-[var(--bureau-logo-clair)]' : 'bg-[image:var(--bureau-logo)]') : 'bg-transparent'} />
      ))}
    </span>
  )
}
