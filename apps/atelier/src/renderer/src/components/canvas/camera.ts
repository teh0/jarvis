// The design canvas's camera: where the world stands on screen, moved by the person's gestures. Pure, so it is tested.

/** A point of the world at (wx, wy) shows at (wx * z + x, wy * z + y) on screen. */
export type Camera = { x: number; y: number; z: number }
export type Box = { x: number; y: number; width: number; height: number }
type Size = { width: number; height: number }

export const ZOOM = { min: 0.02, max: 4 }
/** From this zoom on, a page is drawn live rather than as its picture, when the camera rests on it. */
export const LIVE_ZOOM = 0.45
/** Live pages at once at most: each is a whole document. */
export const LIVE_MAX = 4

const clamp = (z: number): number => Math.min(ZOOM.max, Math.max(ZOOM.min, z))

/** Zoomed by `factor`, the world point under the screen point (sx, sy) staying under it. */
export function zoomAt(c: Camera, factor: number, sx: number, sy: number): Camera {
  const z = clamp(c.z * factor)
  const k = z / c.z
  return { x: sx - (sx - c.x) * k, y: sy - (sy - c.y) * k, z }
}

/** The camera showing `box` whole in the view, centred, with `pad` px around it, never closer than `most`. */
export function fitTo(box: Box, view: Size, pad = 64, most = 1): Camera {
  const z = clamp(Math.min((view.width - pad * 2) / Math.max(box.width, 1), (view.height - pad * 2) / Math.max(box.height, 1), most))
  return { x: (view.width - box.width * z) / 2 - box.x * z, y: (view.height - box.height * z) / 2 - box.y * z, z }
}

/** The part of the world the view shows. */
export const seen = (c: Camera, view: Size): Box => ({ x: -c.x / c.z, y: -c.y / c.z, width: view.width / c.z, height: view.height / c.z })

const overlap = (a: Box, b: Box): number => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))

/**
 * The pages drawn live once the camera rests: those looked at closely (zoom at `LIVE_ZOOM` or more), the most seen
 * first, `LIVE_MAX` at most; the selected one too, as long as it is in view.
 */
export function pickLive(frames: (Box & { id: string })[], c: Camera, view: Size, selected: string | null): string[] {
  const area = seen(c, view)
  const inView = frames.map((f) => ({ id: f.id, shown: overlap(f, area) })).filter((f) => f.shown > 0)
  const close = c.z >= LIVE_ZOOM ? [...inView].sort((a, b) => b.shown - a.shown).slice(0, LIVE_MAX).map((f) => f.id) : []
  const chosen = selected && inView.some((f) => f.id === selected) && !close.includes(selected) ? [selected] : []
  return [...close, ...chosen]
}

/** A wheel's turn as a zoom factor: a trackpad's pinch (small steps) and a mouse's notch (large ones) both feel even. */
export const wheelZoom = (deltaY: number): number => Math.exp(-Math.max(-60, Math.min(60, deltaY)) * 0.01)
