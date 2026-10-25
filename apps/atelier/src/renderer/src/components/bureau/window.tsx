import { Rnd } from 'react-rnd'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { LOGO } from './missionPicture'
import { MIN_H, MIN_W, type Mode, type WindowPlace } from './windows'
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from '@/components/ui/context-menu'

export type { WindowPlace } from './windows'

/**
 * A title bar, the same for a window and a dialog: its icon, its title, then its buttons (`children`). Props go to the
 * bar itself, so a context menu can take it as its trigger.
 */
export function TitleBar({ icon, title, children, className, ...props }: { icon: React.ReactNode; title: React.ReactNode } & Omit<React.ComponentProps<'div'>, 'title'>): React.JSX.Element {
  return (
    <div className={cn('bureau-titre flex h-8 shrink-0 cursor-default items-center gap-2 pl-2.5 select-none', className)} {...props}>
      {icon}
      <span className="min-w-0 flex-1 truncate text-[12px]">{title}</span>
      <span className="flex h-full">{children}</span>
    </div>
  )
}

/** Jarvis's mark at title-bar size: the glider's five cells, in the skin's colour (glossy green for XP). */
export function TitleMark({ light = false }: { light?: boolean }): React.JSX.Element {
  return (
    <span className="grid shrink-0 grid-cols-3 gap-px" aria-hidden>
      {Array.from({ length: 9 }, (_, i) => (
        <i
          key={i}
          className={cn(
            'size-1 rounded-[1px]',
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
 * dragging it lets it go back to its own size under the pointer. Every button does what it says (rule 1).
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
  shaking = false,
  icon,
  children,
}: {
  /** its application's icon, left of its title; Jarvis's mark when none */
  icon?: React.ReactNode
  /** a wizz: the window shakes once */
  shaking?: boolean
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
      className={cn('bureau-fenetre pointer-events-auto flex flex-col overflow-hidden', snapped && 'rounded-none', shaking && 'bureau-wizz')}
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
        <TitleBar icon={icon ?? <TitleMark />} title={title} onDoubleClick={onToggleMax}>
            {/* The caption buttons, Windows 10's: 46 px wide, the height of the bar, thin glyphs, lit under the pointer. */}
            <button type="button" className="bureau-ctl grid h-full w-[46px] place-items-center text-[14px] leading-none" onClick={onMinimise} aria-label={t('bureau.minimise')} title={`${t('bureau.minimise')} (⌘↓)`}>
              <span aria-hidden className="block h-px w-2.5 bg-current" />
            </button>
            <button
              type="button"
              className="bureau-ctl grid h-full w-[46px] place-items-center text-[14px] leading-none"
              onClick={onToggleMax}
              aria-label={snapped ? t('bureau.restore') : t('bureau.maximise')}
              title={`${snapped ? t('bureau.restore') : t('bureau.maximise')} (⌘↑)`}
            >
              {snapped ? (
                <span aria-hidden className="relative block size-2.5">
                  <span className="absolute top-0 right-0 size-2 border border-current" />
                  <span className="absolute bottom-0 left-0 size-2 border border-current bg-[var(--bureau-titre)]" />
                </span>
              ) : (
                <span aria-hidden className="block size-2.5 border border-current" />
              )}
            </button>
            <button type="button" className="bureau-ctl bureau-ctl-fermer grid h-full w-[46px] place-items-center text-[16px] leading-none" onClick={onClose} aria-label={t('bureau.close')} title={t('bureau.close')}>
              <span aria-hidden className="block -translate-y-px font-light">✕</span>
            </button>
        </TitleBar>
        </ContextMenuTrigger>
        {menu && <ContextMenuContent className="w-56 text-[12px]">{menu}</ContextMenuContent>}
        </ContextMenu>
        <div className="flex min-h-0 flex-1 flex-col bg-[var(--bureau-fenetre)]">{children}</div>
      </section>
    </Rnd>
  )
}
