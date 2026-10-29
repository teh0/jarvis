import * as React from "react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { cn } from "cn"
import { t } from "../../../../shared/i18n"
import { Button } from "@/components/ui/button"
import { Tooltip } from "@/components/ui/tooltip"
import { ChevronLeft, ChevronRight, ExternalLink, X, ZoomFit, ZoomIn, ZoomOut } from "@/components/ui/icons"
import { MAX_SCALE, STEP, fitted, held, zoomedTo, type Size, type View } from "@/components/ui/media-view"

/**
 * One thing shown large: a picture, a video, or a drawing of ours (a diagram) — what a screen reader names it (`alt`),
 * a short line over its caption (`title`: 'Étape 13 · App'), its caption, and the file it was read from when it is one
 * (`path`: shown in the Finder from the viewer; a picture from the web opens in the browser).
 */
export type Media = { alt: string; title?: string; caption?: string } & (
  | { kind: "image" | "video"; src: string; path?: string }
  | { kind: "drawing"; node: React.ReactNode }
)

/** A press that moves less than this is a click, not a drag (px). */
const SLOP = 4

/** A computed length in px, 0 when there is none. */
const px = (value: string | undefined): number => parseFloat(value ?? "") || 0

/**
 * The app's one viewer of a media in large (Theo, 2026-10-28: « réutilisé partout où on a besoin d'afficher un média en
 * grand »): over a dark blurred veil, the media always whole — fitted to the window less its margins on both axes,
 * never cropped, never grown past its own size —, with rounded corners and no frame; under it its line and its
 * caption (two lines, « Voir tout » for the rest). At the top right, apart: zoom out, fit, the zoom in percent (a
 * click: real size), zoom in, the file shown in the Finder (or a web picture opened in the browser), close. A click on
 * the media goes to its real size at that point, a click again back to fitted; the wheel or a pinch zooms around the
 * pointer, a drag moves it once zoomed, a double click fits it again. Escape or a click on the veil closes; at the top
 * left, « 3 / 13 » between its arrows when there are several, ← → too. `index`: the one shown, null when closed;
 * `onIndex` changes it (null closes).
 */
function MediaViewer({ items, index, onIndex }: { items: Media[]; index: number | null; onIndex: (index: number | null) => void }): React.JSX.Element {
  const item = index === null ? undefined : items[index]
  return (
    <DialogPrimitive.Root open={!!item} onOpenChange={(o) => !o && onIndex(null)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-scrim backdrop-blur-md data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          // The viewer itself takes the focus, for ← → and Escape — no ring on its first button.
          onOpenAutoFocus={(e) => (e.preventDefault(), (e.currentTarget as HTMLElement | null)?.focus())}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if (index === null || items.length < 2) return
            const to = e.key === "ArrowLeft" ? index - 1 : e.key === "ArrowRight" ? index + 1 : null
            if (to === null || to < 0 || to >= items.length) return
            e.preventDefault()
            onIndex(to)
          }}
          className="fixed inset-0 z-50 flex flex-col outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0"
        >
          {item && index !== null && <Shown key={index} item={item} index={index} total={items.length} onIndex={onIndex} />}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

/** The media shown, its stage, its bars: drawn again for each one, its zoom starting fitted. */
function Shown({ item, index, total, onIndex }: { item: Media; index: number; total: number; onIndex: (index: number | null) => void }): React.JSX.Element {
  const stage = React.useRef<HTMLDivElement>(null)
  const [room, setRoom] = React.useState<Size | null>(null)
  const [size, setSize] = React.useState<Size | null>(null)
  // Fitted until a zoom; then the view as zoomed, `glide` when a click or a button moved it (not a drag or the wheel).
  const [zoomed, setZoomed] = React.useState<View | null>(null)
  const [glide, setGlide] = React.useState(false)
  const zooms = item.kind !== "video"

  // The stage's inner size: the window less the bars and the margins (its padding).
  React.useLayoutEffect(() => {
    const el = stage.current
    if (!el) return
    const measure = (): void => {
      const css = getComputedStyle(el)
      const pad = (a: string, b: string): number => px(css.getPropertyValue(a)) + px(css.getPropertyValue(b))
      setRoom({ w: el.clientWidth - pad("padding-left", "padding-right"), h: el.clientHeight - pad("padding-top", "padding-bottom") })
    }
    measure()
    const seen = new ResizeObserver(measure)
    seen.observe(el)
    return () => seen.disconnect()
  }, [])

  const fit = size && room ? fitted(size, room) : null
  // A zoom kept on the stage as the window changes; fitted again when it no longer is one.
  const view = zoomed && size && room ? held(zoomed, size, room) : fit
  const zoomTo = (s: number, animate: boolean, at?: { x: number; y: number }): void => {
    if (!view || !size || !room) return
    setGlide(animate)
    setZoomed(zoomedTo(view, s, at ?? { x: room.w / 2, y: room.h / 2 }, size, room))
  }
  const toFit = (): void => (setGlide(true), setZoomed(null))
  // Where a pointer is on the stage's inner box.
  const local = (e: { clientX: number; clientY: number }): { x: number; y: number } => {
    const el = stage.current
    const r = el?.getBoundingClientRect()
    const css = el ? getComputedStyle(el) : null
    return { x: e.clientX - (r?.left ?? 0) - px(css?.paddingLeft), y: e.clientY - (r?.top ?? 0) - px(css?.paddingTop) }
  }

  // The wheel or a pinch zooms around the pointer: not passive, so the page under it doesn't scroll.
  const wheel = React.useRef<(e: WheelEvent) => void>(() => undefined)
  wheel.current = (e) => {
    if (!zooms || !view) return
    e.preventDefault()
    zoomTo(view.s * Math.exp(-e.deltaY / (e.ctrlKey ? 100 : 400)), false, local(e))
  }
  React.useEffect(() => {
    const el = stage.current
    if (!el) return
    const on = (e: WheelEvent): void => wheel.current(e)
    el.addEventListener("wheel", on, { passive: false })
    return () => el.removeEventListener("wheel", on)
  }, [])

  // A press: a drag moves the media once zoomed; let go without moving, a click — on the media, real size at that
  // point or fitted again (a double click fits it); beside it, on the veil, it closes.
  const press = React.useRef<{ x: number; y: number; from: View; on: boolean; moved: boolean } | null>(null)
  const onDown = (e: React.PointerEvent): void => {
    if (e.button !== 0) return
    const on = !!(e.target as HTMLElement).closest("[data-media]")
    press.current = { x: e.clientX, y: e.clientY, from: view ?? { s: 1, x: 0, y: 0 }, on, moved: false }
    // Held while it drags — not a video's, whose own controls take the press.
    if (on && zooms) e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onMove = (e: React.PointerEvent): void => {
    const p = press.current
    if (!p) return
    const dx = e.clientX - p.x
    const dy = e.clientY - p.y
    if (!p.moved && Math.hypot(dx, dy) < SLOP) return
    p.moved = true
    if (zoomed && zooms) (setGlide(false), setZoomed({ s: p.from.s, x: p.from.x + dx, y: p.from.y + dy }))
  }
  const onClick = (e: React.MouseEvent): void => {
    const p = press.current
    press.current = null
    if (!p || p.moved || e.detail > 1) return
    if (!p.on) return onIndex(null)
    if (!zooms || !fit) return
    if (zoomed) toFit()
    else zoomTo(fit.s < 1 ? 1 : 2, true, local(e))
  }

  const percent = view ? Math.round(view.s * 100) : 100
  const grab = zooms && (zoomed ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in")
  const box = size && view ? { width: size.w, height: size.h, transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})` } : { visibility: "hidden" as const }
  const media =
    item.kind === "drawing" ? (
      <Measured onSize={setSize}>{item.node}</Measured>
    ) : item.kind === "video" ? (
      <video src={item.src} controls autoPlay aria-label={item.alt} onLoadedMetadata={(e) => setSize({ w: e.currentTarget.videoWidth, h: e.currentTarget.videoHeight })} className="size-full rounded-card bg-base-low shadow-low" />
    ) : (
      <img src={item.src} alt={item.alt} draggable={false} onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} className="size-full rounded-card shadow-low select-none" />
    )
  // The file it was read from, shown in the Finder; a picture from the web, opened in the browser.
  const open =
    item.kind === "drawing" ? null
    : item.path ? { label: t("media.open"), go: () => item.path && window.atelier.revealInFinder(item.path) }
    : /^https?:/.test(item.src) ? { label: t("media.browser"), go: () => window.open(item.src, "_blank") }
    : null

  return (
    <>
      <DialogPrimitive.Title className="sr-only">{item.alt}</DialogPrimitive.Title>
      {/* Under the window's title bar (40 px, its traffic lights at its left, main/index.ts): never behind them. */}
      <div className="mt-10 flex h-12 shrink-0 items-center gap-space-xs px-space-md pt-space-xs">
        {total > 1 && (
          <div className="flex items-center gap-0.5 rounded-control bg-surface-higher p-0.5 shadow-low">
            <Tool label={t("media.prev")} onClick={() => onIndex(index - 1)} disabled={index === 0}>
              <ChevronLeft />
            </Tool>
            <span className="px-1 font-mono text-xs text-default tabular-nums">{t("media.count", { n: index + 1, total })}</span>
            <Tool label={t("media.next")} onClick={() => onIndex(index + 1)} disabled={index === total - 1}>
              <ChevronRight />
            </Tool>
          </div>
        )}
        <span className="min-w-0 flex-1" />
        <div className="flex items-center gap-0.5 rounded-control bg-surface-higher p-0.5 shadow-low">
          {zooms && (
            <>
              <Tool label={t("media.zoomOut")} onClick={() => view && zoomTo(view.s / STEP, true)} disabled={!zoomed}>
                <ZoomOut />
              </Tool>
              <Tool label={t("media.fit")} onClick={toFit} disabled={!zoomed}>
                <ZoomFit />
              </Tool>
              <Tooltip label={t("media.actual")}>
                <Button variant="quiet" size="sm" type="button" onClick={() => zoomTo(1, true)} className="w-14 px-0 font-mono text-xs tabular-nums">
                  {percent} %
                </Button>
              </Tooltip>
              <Tool label={t("media.zoomIn")} onClick={() => view && zoomTo(view.s * STEP, true)} disabled={!!view && view.s >= MAX_SCALE}>
                <ZoomIn />
              </Tool>
            </>
          )}
          {open && (
            <Tool label={open.label} onClick={open.go}>
              <ExternalLink />
            </Tool>
          )}
          <DialogPrimitive.Close asChild>
            <Tool label={t("common.close")}>
              <X />
            </Tool>
          </DialogPrimitive.Close>
        </div>
      </div>
      <div
        ref={stage}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onClick={onClick}
        onDoubleClick={() => zooms && toFit()}
        className="relative min-h-0 flex-1 touch-none overflow-hidden p-space-xl"
      >
        <div
          data-media
          style={box}
          className={cn("absolute top-space-xl left-space-xl origin-top-left", glide && "transition-transform duration-150 ease-out", grab)}
        >
          {media}
        </div>
      </div>
      {(item.title || item.caption) && <Caption title={item.title} caption={item.caption} />}
    </>
  )
}

/** A button of the viewer's bar: a glyph, its name in a tooltip. */
function Tool({ label, children, ...props }: React.ComponentProps<typeof Button> & { label: string }): React.JSX.Element {
  return (
    <Tooltip label={label}>
      <Button variant="quiet" size="icon-sm" type="button" aria-label={label} {...props}>
        {children}
      </Button>
    </Tooltip>
  )
}

/** Under the media: its line in small grey, its caption on two lines at most, « Voir tout » when it runs longer. */
function Caption({ title, caption }: { title?: string; caption?: string }): React.JSX.Element {
  const text = React.useRef<HTMLParagraphElement>(null)
  const [open, setOpen] = React.useState(false)
  const [long, setLong] = React.useState(false)
  React.useLayoutEffect(() => {
    const el = text.current
    if (el && !open) setLong(el.scrollHeight > el.clientHeight + 1)
  }, [caption, open])
  return (
    <div className="flex shrink-0 justify-center px-space-xl pb-space-lg">
      <div className="flex max-h-64 w-full max-w-3xl flex-col gap-1 overflow-y-auto rounded-card bg-surface-higher px-4 py-3 shadow-low">
        {title && <span className="truncate text-xs text-muted">{title}</span>}
        {caption && (
          <p ref={text} className={cn("text-sm whitespace-pre-line text-default", !open && "line-clamp-2")}>
            {caption}
          </p>
        )}
        {caption && (long || open) && (
          <Button variant="link" size="inline" type="button" onClick={() => setOpen((o) => !o)} className="self-start text-xs text-muted hover:underline">
            {t(open ? "media.less" : "media.more")}
          </Button>
        )}
      </div>
    </div>
  )
}

/** A drawing of ours at its own size, measured for the stage to fit it. */
function Measured({ onSize, children }: { onSize: (size: Size) => void; children: React.ReactNode }): React.JSX.Element {
  const box = React.useRef<HTMLDivElement>(null)
  React.useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = (): void => onSize({ w: el.offsetWidth, h: el.offsetHeight })
    measure()
    const seen = new ResizeObserver(measure)
    seen.observe(el)
    return () => seen.disconnect()
  }, [])
  return (
    <div ref={box} className="w-max rounded-card bg-surface-high p-8 shadow-low">
      {children}
    </div>
  )
}

export { MediaViewer }
