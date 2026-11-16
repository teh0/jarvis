// The flow view's mini-map: the whole drawing small, the part in view framed; a press or a drag on it moves there.
import { useImperativeHandle, useLayoutEffect, useRef } from 'react'
import { t } from '../../../../shared/i18n'
import { seen, type Box, type Camera } from '@/components/canvas/camera'

/** Its longest side on screen, in px. */
const SIDE = 184

export type MapHandle = { paint: (c: Camera, view: { width: number; height: number }) => void }

/**
 * Shown only while the drawing is not whole in view. Painted by the camera at each frame it moves (`paint`), with no
 * render of React: the frame of the view slides over a copy of the drawing.
 */
export function FlowMap({
  ref,
  svg,
  sheet,
  camera,
  view,
  onMove,
}: {
  ref: React.Ref<MapHandle>
  svg: SVGSVGElement
  sheet: Box
  camera: React.RefObject<Camera>
  view: React.RefObject<{ width: number; height: number }>
  onMove: (c: Camera) => void
}): React.JSX.Element {
  const k = Math.min(SIDE / sheet.width, (SIDE * 0.75) / sheet.height)
  const width = Math.round(sheet.width * k)
  const height = Math.round(sheet.height * k)
  const box = useRef<HTMLDivElement | null>(null)
  const copy = useRef<HTMLDivElement | null>(null)
  const frame = useRef<HTMLDivElement | null>(null)

  useLayoutEffect(() => {
    const clone = svg.cloneNode(true) as SVGSVGElement
    copy.current?.replaceChildren(clone)
  }, [svg])

  const paint = (c: Camera, v: { width: number; height: number }): void => {
    const area = seen(c, v)
    const whole = area.x <= 0 && area.y <= 0 && area.x + area.width >= sheet.width && area.y + area.height >= sheet.height
    if (box.current) box.current.style.visibility = whole ? 'hidden' : 'visible'
    const f = frame.current
    if (!f) return
    const x = Math.max(0, area.x * k)
    const y = Math.max(0, area.y * k)
    f.style.transform = `translate(${x}px, ${y}px)`
    f.style.width = `${Math.max(4, Math.min(width, (area.x + area.width) * k) - x)}px`
    f.style.height = `${Math.max(4, Math.min(height, (area.y + area.height) * k) - y)}px`
  }
  useImperativeHandle(ref, () => ({ paint }))
  useLayoutEffect(() => paint(camera.current, view.current))

  /** The point pressed on the map brought to the middle of the view, at the same zoom. */
  const go = (e: React.PointerEvent): void => {
    const r = e.currentTarget.getBoundingClientRect()
    const c = camera.current
    const v = view.current
    onMove({ ...c, x: v.width / 2 - ((e.clientX - r.left) / k) * c.z, y: v.height / 2 - ((e.clientY - r.top) / k) * c.z })
  }
  return (
    <div ref={box} className="absolute bottom-3 left-3 rounded-control border border-subtle bg-surface-high p-1 shadow-float" aria-label={t('canvas.flow.overview')} title={t('canvas.flow.overview')}>
      <div
        className="flow-map relative cursor-pointer overflow-hidden rounded-cell"
        style={{ width, height }}
        onPointerDown={(e) => {
          e.stopPropagation()
          e.currentTarget.setPointerCapture(e.pointerId)
          go(e)
        }}
        onPointerMove={(e) => e.buttons === 1 && go(e)}
        onClick={(e) => e.stopPropagation()}
      >
        <div ref={copy} className="size-full" />
        <div ref={frame} className="absolute top-0 left-0 rounded-cell border border-accent bg-accent/10" />
      </div>
    </div>
  )
}
