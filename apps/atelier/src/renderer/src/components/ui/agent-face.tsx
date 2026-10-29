import { useId } from 'react'
import { cn } from 'cn'
import './agent-face.css'

/** The square every face is drawn in, whatever its size: a drawing's coordinates run from 0 to 24. */
const BOX = 24
/** A face's corner for its side, as the app icon's plate (824 across, corners of 186); every avatar rounds as it does. */
export const PLATE_CORNER = 186 / 824

/**
 * A face's expression, drawn on the screen of the mascot's helmet (`build/logo.png`, its `>_`) in the box of 24, the
 * screen spanning 3.5 → 20.5 across and 5 → 19 down: `eyes`, filled shapes that blink; `lines`, the strokes of the
 * rest (a mouth, a brow, glasses, eyes that do not blink). Path data, one string each. A new face is one more of these.
 */
export type FaceDrawing = { eyes?: string; lines: string }

/** The k-th of n equal parts of the face, as a wedge from its centre past its corners, the first just left of the top. */
function slice(k: number, n: number): string {
  const at = (deg: number): string => {
    const rad = (deg * Math.PI) / 180
    return `${(BOX / 2 + BOX * Math.sin(rad)).toFixed(2)} ${(BOX / 2 - BOX * Math.cos(rad)).toFixed(2)}`
  }
  const from = -20 + (k * 360) / n
  return `M${BOX / 2} ${BOX / 2}L${at(from)}L${at(from + 360 / n)}Z`
}

/**
 * The shell's parts alone, without a face, as a small square drawn inside another drawing at (x, y): Jarvis's colours
 * as a logo (on the back of the Implementer's laptop), rounded as the plate is.
 */
export function SliceTile({ slices, x, y, size }: { slices: readonly string[]; x: number; y: number; size: number }): React.JSX.Element {
  const id = `st${useId().replace(/[^\w-]/g, '')}`
  return (
    <svg x={x} y={y} width={size} height={size} viewBox={`0 0 ${BOX} ${BOX}`} aria-hidden>
      <clipPath id={id}>
        <rect width={BOX} height={BOX} rx={BOX * PLATE_CORNER} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        {slices.map((color, k) => (
          <path key={k} d={slice(k, slices.length)} className="agent-face-slice" style={{ '--slice': color } as React.CSSProperties} />
        ))}
      </g>
    </svg>
  )
}

/** A blink's delay, stable for a face and different from its neighbours', so a row of faces never blinks together. */
function blinkDelay(face: FaceDrawing): number {
  const hash = [...(face.eyes ?? '') + face.lines].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7)
  return -(hash % 60) / 10
}

/**
 * An agent's face, a little character of the mascot's family: a glossy shell in the agent's colour, lighter at its
 * top, and inside it a dark screen where its expression glows in the logo's off-white, haloed by its colour. Its eyes
 * blink now and then, as someone there. `tint`: a colour role (`var(--chart-7)`), its halo; `working`: while it works;
 * `slices`: the shell cut in equal parts of these colours instead of one, turning slowly while it works (Jarvis's,
 * made of its whole team).
 */
export function AgentFace({
  face,
  tint,
  size = 40,
  working = false,
  slices,
  className,
}: {
  face: FaceDrawing
  tint: string
  size?: number
  working?: boolean
  slices?: readonly string[]
  className?: string
}): React.JSX.Element {
  const id = `af${useId().replace(/[^\w-]/g, '')}`
  const lift = Math.max(0.5, size * 0.015)
  const marks = (cls: string): React.JSX.Element => (
    <g className={cls}>
      {face.eyes && <path className="agent-face-eyes" d={face.eyes} style={{ animationDelay: `${blinkDelay(face)}s` }} />}
      <path className="agent-face-lines" d={face.lines} />
    </g>
  )
  return (
    <svg
      viewBox={`0 0 ${BOX} ${BOX}`}
      width={size}
      height={size}
      className={cn('agent-face shrink-0 overflow-visible', className)}
      data-working={working || undefined}
      style={{ '--face-tint': tint, filter: `drop-shadow(0 ${lift}px ${Math.max(1, size * 0.035)}px var(--logo-shadow))` } as React.CSSProperties}
      aria-hidden
    >
      <defs>
        <linearGradient id={`${id}shell`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="agent-face-shell-gloss" />
          <stop offset="0.35" className="agent-face-shell-top" />
          <stop offset="1" className="agent-face-shell-bottom" />
        </linearGradient>
        <linearGradient id={`${id}screen`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--logo-plate-top)' }} />
          <stop offset="1" style={{ stopColor: 'var(--logo-plate-bottom)' }} />
        </linearGradient>
        {slices && (
          <>
            <clipPath id={`${id}clip`}>
              <rect width={BOX} height={BOX} rx={BOX * PLATE_CORNER} />
            </clipPath>
            {/* The shell's volume over its parts: lighter at its top, shaded at its bottom, as the other shells. */}
            <linearGradient id={`${id}volume`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" className="agent-face-volume-light" />
              <stop offset="0.4" className="agent-face-volume-none" />
              <stop offset="1" className="agent-face-volume-shade" />
            </linearGradient>
          </>
        )}
        <filter id={`${id}glow`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="0.8" />
        </filter>
      </defs>
      {slices ? (
        <g clipPath={`url(#${id}clip)`}>
          <g className="agent-face-slices">
            {slices.map((color, k) => (
              <path key={k} d={slice(k, slices.length)} className="agent-face-slice" style={{ '--slice': color } as React.CSSProperties} />
            ))}
          </g>
          <rect width={BOX} height={BOX} fill={`url(#${id}volume)`} />
        </g>
      ) : (
        <rect width={BOX} height={BOX} rx={BOX * PLATE_CORNER} fill={`url(#${id}shell)`} />
      )}
      <rect className="agent-face-screen" x="3.5" y="5" width="17" height="14" rx="4.5" fill={`url(#${id}screen)`} />
      <g filter={`url(#${id}glow)`}>{marks('agent-face-halo')}</g>
      {marks('agent-face-mark')}
    </svg>
  )
}
