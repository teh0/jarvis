import { Rnd } from 'react-rnd'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { LOGO } from './missionPicture'
import { MIN_H, MIN_W, type Mode, type WindowPlace } from './windows'
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from '@/components/ui/context-menu'

export type { WindowPlace } from './windows'

/**
 * A title bar, the same for a window and a dialog (langage.md, « Jarvis OS »): 32 px, its lights on the LEFT as the
 * Mac puts them, 18 px from the edge (`children`: close, minimise, maximise, each a `WindowButton`; the group is
 * `.bureau-feux`, so the glyphs show on all three under the pointer), then its title, grey, white on the focused
 * window; an optional mark before the title. Props go to the bar itself, so a context menu can take it as its trigger.
 */
export function TitleBar({ icon, title, children, className, ...props }: { icon?: React.ReactNode; title: React.ReactNode } & Omit<React.ComponentProps<'div'>, 'title'>): React.JSX.Element {
  return (
    <div className={cn('bureau-titre flex h-8 shrink-0 cursor-default items-center gap-3 pr-3 pl-4.5 select-none', className)} {...props}>
      <span className="bureau-feux flex items-center gap-2">{children}</span>
      {icon}
      <span className="min-w-0 flex-1 truncate text-ui font-medium">{title}</span>
    </div>
  )
}

/**
 * One of a window's three lights (Theo, 2026-10-25: « reprendre les codes de Mac »): a 12 px dot, the one round thing
 * in the chrome, in our state colours softened toward the surface — red closes, amber reduces, green enlarges —, grey
 * on the window without the focus; a thin glyph in dark ink shows on the three while the pointer is on the group
 * (bureau.css, `.bureau-feu`). Its meaning is in its label and its tooltip too.
 */
export function WindowButton({ role, label, className, ...props }: { role: 'close' | 'minimise' | 'maximise'; label: string } & Omit<React.ComponentProps<'button'>, 'role'>): React.JSX.Element {
  return (
    <button type="button" className={cn('bureau-feu grid size-3 shrink-0 place-items-center rounded-full', className)} data-ctl={role} aria-label={label} title={props.title ?? label} {...props}>
      <svg viewBox="0 0 12 12" className="size-3" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
        {role === 'close' && <path d="M3.8 3.8 8.2 8.2M8.2 3.8 3.8 8.2" />}
        {role === 'minimise' && <path d="M3.2 6h5.6" />}
        {role === 'maximise' && <path d="M6 3.2v5.6M3.2 6h5.6" />}
      </svg>
    </button>
  )
}

/** Jarvis's mark at title-bar size: the glider's five cells on the logo's square, in the skin's colour. */
export function TitleMark({ light = false }: { light?: boolean }): React.JSX.Element {
  return (
    <span className="grid shrink-0 grid-cols-3 gap-px" aria-hidden>
      {Array.from({ length: 9 }, (_, i) => (
        <i
          key={i}
          className={cn(
            'size-1',
            LOGO.some(([r, c]) => r * 3 + c === i) ? (light ? 'bg-[var(--bureau-logo-clair)]' : 'bg-[image:var(--bureau-logo)]') : 'bg-transparent',
          )}
        />
      ))}
    </span>
  )
}

/**
 * A desktop window (langage.md, « Les fenêtres »): moved by its title bar, resized by its edges and corners
 * (react-rnd, MIT, under it), kept whole inside the work area; maximised or snapped to a half, it doesn't resize, and
 * dragging it lets it go back to its own size under the pointer. Every button does what it says (rule 1). A 1 px
 * rule round it; the focused one alone casts a shadow and reads its title in white (bureau.css, `data-inactive`).
 */
export function DesktopWindow({
  title,
  frame,
  mode,
  z,
  active,
  onRaise,
  onDragStart,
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
  onRaise: () => void
  /** the pointer's place in the work area when a drag starts: a snapped window lets go there */
  onDragStart: (px: number, py: number) => void
  onDrag: (px: number, py: number) => void
  onDragStop: (x: number, y: number, px: number, py: number) => void
  onResizeStop: (place: WindowPlace) => void
  onMinimise: () => void
  onToggleMax: () => void
  onClose: () => void
  children: React.ReactNode
}): React.JSX.Element {
  const snapped = mode !== 'normal'
  // The pointer, in the work area (the parent the window is bounded to).
  const pointer = (e: MouseEvent | TouchEvent, node: HTMLElement): { px: number; py: number } => {
    const r = (node.parentElement ?? node).getBoundingClientRect()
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
      enableResizing={!snapped}
      dragHandleClassName="bureau-titre"
      cancel=".bureau-ctl"
      style={{ zIndex: z }}
      className="bureau-fenetre pointer-events-auto flex flex-col overflow-hidden"
      data-inactive={active ? undefined : ''}
      onMouseDown={onRaise}
      onDragStart={(e, d) => {
        const { px, py } = pointer(e as MouseEvent, d.node)
        onDragStart(px, py)
      }}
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
        <TitleBar title={title} onDoubleClick={onToggleMax}>
            <WindowButton role="close" label={t('bureau.close')} onClick={onClose} />
            <WindowButton role="minimise" label={t('bureau.minimise')} title={`${t('bureau.minimise')} (⌘↓)`} onClick={onMinimise} />
            <WindowButton role="maximise" label={snapped ? t('bureau.restore') : t('bureau.maximise')} title={`${snapped ? t('bureau.restore') : t('bureau.maximise')} (⌘↑)`} onClick={onToggleMax} />
        </TitleBar>
        </ContextMenuTrigger>
        {menu && <ContextMenuContent className="w-56 text-[12px]">{menu}</ContextMenuContent>}
        </ContextMenu>
        <div className="flex min-h-0 flex-1 flex-col bg-[var(--bureau-fenetre)]">{children}</div>
      </section>
    </Rnd>
  )
}
