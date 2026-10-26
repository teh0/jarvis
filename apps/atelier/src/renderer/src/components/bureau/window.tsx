import { createContext, useState } from 'react'
import { flushSync } from 'react-dom'
import { Rnd } from 'react-rnd'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { MIN_H, MIN_W, type Mode, type WindowPlace } from './windows'
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from '@/components/ui/context-menu'

export type { WindowPlace } from './windows'

/**
 * Where a window's content may draw its identity in the window's own title bar (a mission's « larder › LAR-M3 »), in
 * place of the plain title (Theo, 2026-10-26: « entre le header de la fenêtre, celui de la mission et celui du
 * breadcrumb, on stack un peu trop »): a portal target, null outside a desktop window.
 */
export const TitleSlot = createContext<HTMLElement | null>(null)

/**
 * A title bar, the same for a window and a dialog: 44 px (« les headers des fenêtres sont tous rikiki »), an optional
 * mark, the title at 15 px (grey, white on the focused window) or what the content drew in its slot, and the three
 * controls at the RIGHT as a group (`children`: minimise, maximise, close, each a `WindowButton`; the group is `.bureau-feux`). Jarvis's windows live inside a Mac window that already has its own
 * three lights at the top left; a second set of lights right under them read tone on tone (Theo, 2026-10-25), so the
 * Jarvis skin draws its controls as thin glyphs at the other end of the bar — the XP skin keeps its lights at the left
 * (bureau.css, `order`). Props go to the bar itself, so a context menu can take it as its trigger.
 */
export function TitleBar({ icon, title, slotRef, children, className, ...props }: { icon?: React.ReactNode; title: React.ReactNode; /** the content's own identity goes here, the title hides */ slotRef?: (el: HTMLElement | null) => void } & Omit<React.ComponentProps<'div'>, 'title'>): React.JSX.Element {
  return (
    // The controls at the left, as on the Mac (Theo, 2026-10-26: « je bug trop de voir les boutons pour gérer les
    // fenêtres tout à droite alors que je suis sur Mac »): close, minimise, maximise, then the window's identity.
    <div className={cn('bureau-titre flex h-11 shrink-0 cursor-default items-center gap-3 pr-4 pl-2 select-none', className)} {...props}>
      <span className="bureau-feux flex items-center gap-0.5">{children}</span>
      {icon}
      {slotRef && <span ref={slotRef} className="peer flex min-w-0 flex-1 items-center empty:hidden" />}
      <span className="min-w-0 flex-1 truncate text-reading font-medium peer-[:not(:empty)]:hidden">{title}</span>
    </div>
  )
}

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

/**
 * A desktop window (langage.md, « Les fenêtres »; the rules in windows.ts): moved by its title bar, resized by its
 * edges and corners (react-rnd, MIT, under it), kept whole inside the work area; snapped, dragging or resizing it lets
 * it go back to its own size. Every button does what it says (rule 1). A 1 px rule round it; the focused one alone
 * casts a shadow and reads its title in white (bureau.css, `data-inactive`); brought to the front by the keyboard, it
 * flashes a 1 px rule of the focus hue for 600 ms (`flash`, bureau.css `.bureau-focus-clavier`).
 */
export function DesktopWindow({
  title,
  frame,
  mode,
  z,
  active,
  flash = 0,
  onRaise,
  onGrab,
  onDrag,
  onDragStop,
  onResizeStop,
  onMinimise,
  onToggleMax,
  onClose,
  menu,
  children,
}: {
  /** its title bar's right click: the window's own menu */
  menu?: React.ReactNode
  title: string
  /** where it is drawn now, in the work area */
  frame: WindowPlace
  mode: Mode
  z: number
  active: boolean
  /** the key of the keyboard press that brought it to the front, 0 when none: each one flashes the rule anew */
  flash?: number
  onRaise: () => void
  /**
   * the pointer's place in the work area as the title bar is grabbed: a snapped window lets go there. Called before
   * react-rnd starts its drag and flushed, so the drag starts from the released window (its bounds are read once, at
   * the start, from the window's size in the DOM)
   */
  onGrab: (px: number, py: number) => void
  onDrag: (px: number, py: number) => void
  onDragStop: (x: number, y: number, px: number, py: number) => void
  onResizeStop: (place: WindowPlace) => void
  onMinimise: () => void
  onToggleMax: () => void
  onClose: () => void
  children: React.ReactNode
}): React.JSX.Element {
  const snapped = mode !== 'normal'
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  // The pointer, in the work area (the parent the window is bounded to), from any element of the window.
  const pointer = (e: MouseEvent | TouchEvent, node: HTMLElement): { px: number; py: number } => {
    const frame = node.closest('.bureau-fenetre') ?? node
    const r = (frame.parentElement ?? frame).getBoundingClientRect()
    const p = 'touches' in e ? e.touches[0] ?? e.changedTouches[0] : e
    return { px: (p?.clientX ?? 0) - r.left, py: (p?.clientY ?? 0) - r.top }
  }
  return (
    <Rnd
      bounds="parent"
      position={{ x: frame.x, y: frame.y }}
      size={{ width: frame.w, height: frame.h }}
      minWidth={MIN_W}
      minHeight={MIN_H}
      dragHandleClassName="bureau-titre"
      cancel=".bureau-feux"
      style={{ zIndex: z }}
      className="bureau-fenetre pointer-events-auto flex flex-col overflow-hidden"
      data-inactive={active ? undefined : ''}
      onMouseDown={onRaise}
      onDrag={(e, d) => {
        const { px, py } = pointer(e as MouseEvent, d.node)
        onDrag(px, py)
      }}
      onDragStop={(e, d) => {
        const { px, py } = pointer(e as MouseEvent, d.node)
        onDragStop(d.x, d.y, px, py)
      }}
      onResizeStop={(_e, _dir, ref, _delta, pos) => onResizeStop({ x: pos.x, y: pos.y, w: ref.offsetWidth, h: ref.offsetHeight })}
    >
      <section className="flex h-full min-h-0 flex-col" aria-label={title}>
        <ContextMenu>
        <ContextMenuTrigger asChild>
        <TitleBar
          title={title}
          slotRef={setSlot}
          onDoubleClick={onToggleMax}
          onMouseDown={(e) => {
            // The grab, before react-rnd's own mousedown (it listens on the frame, outside): not a control, not a
            // right click. Flushed: the drag that follows starts from the window as it is now.
            if (e.button !== 0 || (e.target instanceof Element && e.target.closest('.bureau-feux'))) return
            const { px, py } = pointer(e.nativeEvent, e.currentTarget)
            flushSync(() => onGrab(px, py))
          }}
        >
            <WindowButton role="close" label={t('bureau.close')} title={`${t('bureau.close')} (⌘W)`} onClick={onClose} />
            <WindowButton role="minimise" label={t('bureau.minimise')} title={`${t('bureau.minimise')} (⌘M)`} onClick={onMinimise} />
            <WindowButton role="maximise" label={snapped ? t('bureau.restore') : t('bureau.maximise')} title={`${snapped ? t('bureau.restore') : t('bureau.maximise')} (⌘↑)`} onClick={onToggleMax} />
        </TitleBar>
        </ContextMenuTrigger>
        {menu && <ContextMenuContent className="w-60">{menu}</ContextMenuContent>}
        </ContextMenu>
        <div className="flex min-h-0 flex-1 flex-col bg-[var(--bureau-fenetre)]">
          <TitleSlot.Provider value={slot}>{children}</TitleSlot.Provider>
        </div>
        {/* The keyboard's rule: a new element per press, so the fade starts again. */}
        {flash > 0 && <i key={flash} className="bureau-focus-clavier" aria-hidden />}
      </section>
    </Rnd>
  )
}
