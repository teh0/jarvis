import { useEffect, useRef } from 'react'
import { cn } from 'cn'
import { watchBlink } from './blink'
import './agent-face.css'

/** The square every face is drawn in, whatever its size: a drawing's coordinates run from 0 to 24. */
const BOX = 24
/** A face's corner for its side, as the app icon's plate (824 across, corners of 186); every avatar rounds as it does. */
export const PLATE_CORNER = 186 / 824

/**
 * A face's expression, drawn on its screen in the box of 24, the
 * screen spanning 3.5 → 20.5 across and 5 → 19 down: `eyes`, filled shapes that blink; `lines`, the strokes of the
 * rest (a mouth, a brow, glasses, eyes that do not blink). Path data, one string each. A new face is one more of these.
 */
export type FaceDrawing = { eyes?: string; lines: string }

/** A blink's shift in ms, stable for a face and different from its neighbours', so a row of faces never blinks together. */
function blinkShift(face: FaceDrawing): number {
  const hash = [...(face.eyes ?? '') + face.lines].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7)
  return (hash % 60) * 100
}

/**
 * An agent's face, a little character of the mascot's family, flat as Linear's marks (Theo, 2026-11-03: « visage
 * sobre, adulte »): a plate in the agent's colour, toned down, and on it a dark screen where its expression shows in
 * the logo's off-white — no gloss, no glow, no shadow. Its eyes blink now and then, as someone there, and glance aside
 * while it works. `tint`: a colour role (`var(--chart-7)`); Jarvis's is the logo's off-white (jarvis-mark.tsx).
 */
export function AgentFace({
  face,
  tint,
  size = 40,
  working = false,
  className,
}: {
  face: FaceDrawing
  tint: string
  size?: number
  working?: boolean
  className?: string
}): React.JSX.Element {
  // Its eyes blink on the faces' one clock (blink.ts), only while they can be seen.
  const eyes = useRef<SVGPathElement>(null)
  const shift = blinkShift(face)
  useEffect(() => (eyes.current ? watchBlink(eyes.current, shift) : undefined), [shift, face.eyes])
  return (
    <svg
      viewBox={`0 0 ${BOX} ${BOX}`}
      width={size}
      height={size}
      className={cn('agent-face shrink-0 overflow-visible', className)}
      data-working={working || undefined}
      style={{ '--face-tint': tint } as React.CSSProperties}
      aria-hidden
    >
      <rect className="agent-face-plate" width={BOX} height={BOX} rx={BOX * PLATE_CORNER} />
      <rect className="agent-face-screen" x="3.5" y="5" width="17" height="14" rx="4.5" />
      <g className="agent-face-mark">
        {face.eyes && <path ref={eyes} className="agent-face-eyes" d={face.eyes} />}
        <path className="agent-face-lines" d={face.lines} />
      </g>
    </svg>
  )
}
