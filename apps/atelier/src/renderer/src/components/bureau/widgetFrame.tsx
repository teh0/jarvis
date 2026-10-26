import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cn } from 'cn'
import type { LucideIcon } from '@/components/design/icons'

/** Where the widgets were put, by their id, in px from the desktop's top left: a per-viewer convenience. */
const KEY = 'jarvis.bureau.widgets'
type Place = { x: number; y: number }
const readPlaces = (): Record<string, Place> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Place>
  } catch {
    return {}
  }
}
const keepPlace = (id: string, p: Place): void => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readPlaces(), [id]: p }))
  } catch {
    /* not remembered */
  }
}
/** The layer over the whole desktop where a widget once moved stands, at its place (Desktop.tsx). */
export const WidgetLayer = createContext<HTMLElement | null>(null)

/** Widgets land on an 8 px step. */
const snap = (n: number): number => Math.round(n / 8) * 8

/**
 * A desktop widget's frame (Theo, 2026-10-26: « appliquer un certain niveau de transparence pour les widgets, il ne
 * faut pas qu'ils prennent trop d'attention », « pouvoir les placer comme on veut sur le bureau »): see-through — the
 * window's surface at 45 %, a faint blur, a soft rule, the whole at 72 % until the pointer comes —, its head a 36 px
 * handle to drag it anywhere on the desktop, kept inside it and set on an 8 px step; where it was put is remembered.
 * Never moved, it stands in its host's column at the desktop's top right; moved, in the layer over the desktop.
 */
export function WidgetFrame({
  id,
  icon: Icon,
  title,
  lead,
  children,
  className,
}: {
  id: string
  icon: LucideIcon
  title: string
  lead?: string
  children: React.ReactNode
  className?: string
}): React.JSX.Element {
  const box = useRef<HTMLElement>(null)
  const layer = useContext(WidgetLayer)
  const [place, setPlace] = useState<Place | null>(() => readPlaces()[id] ?? null)
  const [dragging, setDragging] = useState(false)
  // Kept inside the desktop when it shrinks.
  useEffect(() => {
    const onResize = (): void => setPlace((p) => (p ? within(p) : p))
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  })
  const within = (p: Place): Place => {
    const el = box.current
    if (!el || !layer) return p
    return { x: Math.min(Math.max(0, p.x), layer.clientWidth - el.offsetWidth), y: Math.min(Math.max(0, p.y), layer.clientHeight - el.offsetHeight) }
  }
  const onDown = (e: React.PointerEvent): void => {
    if (e.button !== 0) return
    const el = box.current
    if (!el || !layer) return
    e.preventDefault()
    const r = el.getBoundingClientRect()
    const d = layer.getBoundingClientRect()
    const start = { x: r.left - d.left, y: r.top - d.top }
    const from = { x: e.clientX, y: e.clientY }
    const before = place
    // A click on its head is not a move: only past 4 px does it leave its place.
    let moved = false
    let last = start
    const move = (m: PointerEvent): void => {
      if (!moved && Math.hypot(m.clientX - from.x, m.clientY - from.y) < 4) return
      if (!moved) {
        moved = true
        setDragging(true)
      }
      last = within({ x: start.x + m.clientX - from.x, y: start.y + m.clientY - from.y })
      setPlace(last)
    }
    const up = (): void => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      if (!moved) return setPlace(before)
      const settled = within({ x: snap(last.x), y: snap(last.y) })
      setPlace(settled)
      keepPlace(id, settled)
      setDragging(false)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  const frame = (
    <section
      ref={box}
      aria-label={title}
      data-widget={id}
      style={place ? { position: 'absolute', left: place.x, top: place.y } : undefined}
      className={cn(
        'group/widget pointer-events-auto flex w-[320px] flex-col border border-[color-mix(in_oklab,var(--bureau-filet)_70%,transparent)] bg-[color-mix(in_oklab,var(--bureau-fenetre)_45%,transparent)] backdrop-blur-[6px] transition-opacity duration-200',
        dragging ? 'z-[5] opacity-100 shadow-[var(--bureau-ombre-menu)]' : 'opacity-[0.72] hover:opacity-100',
        className,
      )}
    >
      <header onPointerDown={onDown} className={cn('flex h-9 shrink-0 items-center gap-2 border-b border-[color-mix(in_oklab,var(--bureau-filet)_70%,transparent)] px-4 select-none', dragging ? 'cursor-grabbing' : 'cursor-grab')}>
        <Icon className="size-3.5 text-[var(--bureau-ink-muted)]" />
        <span className="text-body font-semibold text-[var(--strong-foreground)]">{title}</span>
        {lead && <span className="text-small text-[var(--bureau-ink-muted)]">· {lead}</span>}
      </header>
      {children}
    </section>
  )
  // Once moved, it leaves the column for the layer over the desktop, where it stands at its place.
  return place && layer ? createPortal(frame, layer) : frame
}
