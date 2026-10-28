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

/** A blink's delay, stable for a face and different from its neighbours', so a row of faces never blinks together. */
function blinkDelay(face: FaceDrawing): number {
  const hash = [...(face.eyes ?? '') + face.lines].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7)
  return -(hash % 60) / 10
}

/**
 * An agent's face, a little character of the mascot's family: a glossy shell in the agent's colour, lighter at its
 * top, and inside it a dark screen where its expression glows in the logo's off-white, haloed by its colour. Its eyes
 * blink now and then, as someone there. `tint`: a colour role (`var(--chart-7)`); `working`: while it works;
 * `flowing`: the shell is dark, the mascot's gradient turning slowly under it and glowing at its edges, instead of one colour (Jarvis's alone).
 */
export function AgentFace({
  face,
  tint,
  size = 40,
  working = false,
  flowing = false,
  className,
}: {
  face: FaceDrawing
  tint: string
  size?: number
  working?: boolean
  flowing?: boolean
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
        {flowing && (
          <>
            <clipPath id={`${id}clip`}>
              <rect width={BOX} height={BOX} rx={BOX * PLATE_CORNER} />
            </clipPath>
            <linearGradient id={`${id}flow`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" className="agent-face-flow-1" />
              <stop offset="0.35" className="agent-face-flow-2" />
              <stop offset="0.65" className="agent-face-flow-3" />
              <stop offset="1" className="agent-face-flow-1" />
            </linearGradient>
            {/* A dark veil over the moving colours, Jarvis's dark mood: nearly closed at the heart, thinner at the edges
                where the colours glow through. */}
            <radialGradient id={`${id}veil`} cx="0.5" cy="0.45" r="0.72">
              <stop offset="0.45" className="agent-face-veil-core" />
              <stop offset="1" className="agent-face-veil-edge" />
            </radialGradient>
          </>
        )}
        <filter id={`${id}glow`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="0.8" />
        </filter>
      </defs>
      {flowing ? (
        <g clipPath={`url(#${id}clip)`}>
          <rect className="agent-face-flow" x={-BOX / 2} y={-BOX / 2} width={BOX * 2} height={BOX * 2} fill={`url(#${id}flow)`} />
          <rect width={BOX} height={BOX} fill={`url(#${id}veil)`} />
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
