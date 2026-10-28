/**
 * The media viewer's arithmetic, apart from React: where a media sits on its stage and at what scale. A view is the
 * scale `s` and the media's top-left corner (`x`, `y`) on the stage's inner box, in px.
 */
export type Size = { w: number; h: number }
export type View = { s: number; x: number; y: number }

/** The farthest zoom, and the factor of one step (a button). */
export const MAX_SCALE = 8
export const STEP = 1.25

/** The view that fits `media` whole in `stage` on both axes, never grown past its own size, centred. */
export function fitted(media: Size, stage: Size): View {
  const s = Math.min(1, stage.w / media.w, stage.h / media.h)
  return { s, x: (stage.w - media.w * s) / 2, y: (stage.h - media.h * s) / 2 }
}

/** `v` kept on the stage: centred on an axis where the media is smaller than the stage, never leaving a gap otherwise. */
export function held(v: View, media: Size, stage: Size): View {
  const axis = (pos: number, len: number, room: number): number => (len <= room ? (room - len) / 2 : Math.min(0, Math.max(room - len, pos)))
  return { s: v.s, x: axis(v.x, media.w * v.s, stage.w), y: axis(v.y, media.h * v.s, stage.h) }
}

/** `v` scaled to `s`, the stage's point (`px`, `py`) staying where it is — under the pointer. */
function scaledAt(v: View, s: number, px: number, py: number): View {
  return { s, x: px - ((px - v.x) * s) / v.s, y: py - ((py - v.y) * s) / v.s }
}

/**
 * A zoom asked for, from `view`, kept between the fitted scale and `MAX_SCALE`, around (`px`, `py`) and held on the
 * stage: null when it comes back to fitted (the viewer then fits it again, as the window changes).
 */
export function zoomedTo(view: View, s: number, at: { x: number; y: number }, media: Size, stage: Size): View | null {
  const fit = fitted(media, stage)
  const next = Math.min(MAX_SCALE, Math.max(fit.s, s))
  if (next <= fit.s + 1e-3) return null
  return held(scaledAt(view, next, at.x, at.y), media, stage)
}
