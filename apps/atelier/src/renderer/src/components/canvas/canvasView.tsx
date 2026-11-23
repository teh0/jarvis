// The design canvas: every frame a session put in `.jarvis/design/`, on one surface the person moves through.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { boundsOf, frameUrl, type CanvasFrame as Frame, type CanvasSection, type DesignCanvas } from '../../../../shared/canvas'
import { GAP } from '../../../../shared/canvasLayout'
import { t } from '../../../../shared/i18n'
import { Layers, ZoomFit, ZoomIn, ZoomOut } from '@/components/ui/icons'
import { Button } from '@/components/ui/button'
import { Pressable } from '@/components/ui/pressable'
import { StateDot } from '@/components/ui/state-dot'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { pickLive, type Camera } from './camera'
import { CanvasFrame } from './canvasFrame'
import { useSnapshots } from './useSnapshots'
import { useCamera } from './useCamera'
import type { DesignFocus } from '@/lib/designFocus'

/**
 * The person's gestures move the camera (useCamera.ts): a trackpad's two fingers pan, its pinch — or ⌘ and the wheel —
 * zooms around the pointer; a drag anywhere pans (space or the middle button too). A click on a frame chooses it and
 * opens it beside, where it is interactive; a double click comes close to it; a section's title brings the whole
 * section in view.
 */
export function CanvasView({
  project,
  slug,
  room,
  canvas,
  onOpen,
  onCapture,
  focus,
}: {
  /** its project's folder */
  project: string
  slug: string
  room: string
  canvas: DesignCanvas
  onOpen: (f: Frame) => void
  onCapture?: (f: Frame) => void
  /** a place asked from elsewhere (a question): its section brought in view, its frames marked */
  focus?: DesignFocus | null
}): React.JSX.Element {
  const zoomText = useRef<HTMLSpanElement | null>(null)
  const [live, setLive] = useState<string[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const frames = useMemo(() => canvas.sections.flatMap((s) => s.frames), [canvas])
  const bounds = useMemo(() => boundsOf(canvas.sections), [canvas])
  const shots = useSnapshots(slug, frames)

  const latest = useRef({ frames, selected })
  latest.current = { frames, selected }
  /** The pages drawn live, once the camera rests (camera.ts `pickLive`). */
  const pick = (c: Camera, view: { width: number; height: number }): void => {
    const { frames: all, selected: chosen } = latest.current
    const next = pickLive(all.filter((f) => (f.kind === 'html' || f.kind === 'tokens') && !f.missing), c, view, chosen)
    setLive((was) => (was.length === next.length && was.every((id, i) => id === next[i]) ? was : next))
  }
  const camera = useCamera({
    key: `${slug}#${room}`,
    bounds,
    onPaint: (c) => {
      camera.root.current?.classList.toggle('canvas-far', c.z < 0.15)
      if (zoomText.current) zoomText.current.textContent = `${Math.round(c.z * 100)} %`
    },
    onRest: (c) => pick(c, camera.view.current),
  })
  const { root, world, show, zoomBy, dragged } = camera
  // A change of choice or of the frames brings the live pages up to date.
  useEffect(() => pick(camera.cam.current, camera.view.current), [selected, frames]) // eslint-disable-line react-hooks/exhaustive-deps

  // A place asked (a question's « Voir sur le canevas »): its frames marked, its section — else its frames — in view, once per ask.
  const marked = useMemo(() => new Set(focus ? frames.filter((f) => focus.frames.includes(f.file)).map((f) => f.id) : []), [focus, frames])
  const shownFocus = useRef(0)
  useEffect(() => {
    if (!focus || shownFocus.current === focus.n) return
    const section = focus.section ? canvas.sections.find((s) => s.title === focus.section) : undefined
    const box = section ?? around(frames.filter((f) => marked.has(f.id)))
    if (!box) return
    shownFocus.current = focus.n
    show(box)
  }, [focus, canvas, frames, marked, show])

  const choose = useCallback(
    (f: Frame) => {
      setSelected(f.id)
      onOpen(f)
    },
    [onOpen],
  )
  const frameAt = (target: EventTarget): Frame | undefined => {
    const id = (target as HTMLElement).closest?.('[data-frame]')?.getAttribute('data-frame')
    return id ? frames.find((f) => f.id === id) : undefined
  }
  const onClick = (e: React.MouseEvent): void => {
    if (dragged.current || (e.target as HTMLElement).closest('button')) return
    const f = frameAt(e.target)
    if (f) choose(f)
    else setSelected(null)
  }
  const onDoubleClick = (e: React.MouseEvent): void => {
    const f = frameAt(e.target)
    if (f) show(f, 2)
  }
  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (camera.onKey(e)) return
    if (e.key === '@' || (e.shiftKey && e.code === 'Digit2')) show(frames.find((f) => f.id === selected) ?? null, 2)
    else if (e.key === 'Escape') setSelected(null)
    else return
    e.preventDefault()
  }

  const titled = canvas.sections.filter((s) => s.title)
  return (
    <div
      ref={root}
      tabIndex={0}
      className="relative min-h-0 flex-1 touch-none overflow-hidden bg-base-lowest outline-none select-none"
      {...camera.gestures}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onKeyDown={onKeyDown}
    >
      <div ref={world} className="canvas-world">
        {canvas.sections.map((s, i) => s.title && <SectionTitle key={`${i}:${s.title}`} section={s} onShow={() => show(s)} />)}
        {frames.map((f) => (
          <CanvasFrame key={f.id} frame={f} project={project} slug={slug} url={frameUrl(slug, f)} snapshot={shots[f.id]} live={live.includes(f.id)} note={canvas.notes[f.file]} selected={selected === f.id} marked={marked.has(f.id)} onChoose={choose} onCapture={onCapture} />
        ))}
      </div>
      <div className="absolute right-3 bottom-3 flex items-center gap-0.5 rounded-control border border-subtle bg-surface-high p-1 shadow-float">
        <Button variant="quiet" size="icon-sm" title={t('canvas.zoomOut')} aria-label={t('canvas.zoomOut')} onClick={() => zoomBy(1 / 1.5)}>
          <ZoomOut />
        </Button>
        <span ref={zoomText} className="w-12 text-center font-mono text-xs text-muted tabular-nums" />
        <Button variant="quiet" size="icon-sm" title={t('canvas.zoomIn')} aria-label={t('canvas.zoomIn')} onClick={() => zoomBy(1.5)}>
          <ZoomIn />
        </Button>
        <Button variant="quiet" size="icon-sm" title={`${t('canvas.fit')} (⇧1)`} aria-label={t('canvas.fit')} onClick={() => show(bounds)}>
          <ZoomFit />
        </Button>
        {titled.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="quiet" size="icon-sm" title={t('canvas.sections')} aria-label={t('canvas.sections')}>
                <Layers />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="top">
              {titled.map((s, i) => (
                <DropdownMenuItem key={`${i}:${s.title}`} onSelect={() => show(s)}>
                  {s.title}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  )
}

/** The box around some frames, null for none. */
function around(frames: Frame[]): { x: number; y: number; width: number; height: number } | null {
  if (frames.length === 0) return null
  const x = Math.min(...frames.map((f) => f.x))
  const y = Math.min(...frames.map((f) => f.y))
  return { x, y, width: Math.max(...frames.map((f) => f.x + f.width)) - x, height: Math.max(...frames.map((f) => f.y + f.height)) - y }
}

/** A section's name, large, above its frames, at its size on screen; a click brings the section in view. */
function SectionTitle({ section: s, onShow }: { section: CanvasSection; onShow: () => void }): React.JSX.Element {
  return (
    <div className="absolute" style={{ left: s.x, top: s.y + GAP.title }}>
      <div className="canvas-section flex w-max max-w-xl flex-col gap-0.5">
        <Pressable className="text-left text-lg font-semibold text-strong hover:text-default" onClick={onShow}>
          {s.title}
        </Pressable>
        {s.note && <p className="text-sm text-muted">{s.note}</p>}
        {s.wired !== undefined && (
          <span className="flex items-center gap-1.5 text-sm text-muted" title={t('canvas.screens.why')}>
            <StateDot state={s.wired ? 'success' : 'todo'} />
            {s.wired ? t('canvas.screens.app') : t('canvas.screens.gallery')}
          </span>
        )}
      </div>
    </div>
  )
}
