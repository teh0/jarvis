import { useId } from 'react'
import { cn } from 'cn'
import './jarvis-mark.css'

/** The plate of the app icon (scripts/icon.py), in its own units: 824 across, corners of 186. */
const PLATE = 824
const RADIUS = 186
/** The plate's corner for its side: an agent's face (agent-face.tsx) rounds as the mark does. */
export const PLATE_CORNER = RADIUS / PLATE
/** The J's five squares, in the order a hand draws the J: down the right column, then the foot, then the hook. */
const J: [number, number][] = [
  [0, 2],
  [1, 2],
  [2, 2],
  [2, 1],
  [1, 0],
]
/** A square is 4 units on a pitch of 5, rounded by 0.8; the mark is 14 units, 440 of the plate, centred. */
const UNIT = 440 / 14
const START = (PLATE - 14 * UNIT) / 2

/**
 * Jarvis's face, drawn as the app icon (build/icon.png, Theo 2026-10-27: a play of shadow and shades of colour makes it
 * much more modern): the near-black plate lighter at its top, a faint texture of cells brighter at its
 * centre, a thin light rim, the J's five off-white squares each with its soft glow, a shadow under the plate. Crisp from
 * 20 to 64 px: the cells grow coarser as it shrinks and leave below 28 px, the glow and the rim keep a pixel at least.
 * `working`: its squares breathe in turn (jarvis-mark.css, still under reduced motion).
 */
export function JarvisMark({ size = 40, working = false, className }: { size?: number; working?: boolean; className?: string }): React.JSX.Element {
  const id = `jm${useId().replace(/[^\w-]/g, '')}`
  const px = PLATE / size // plate units in a CSS pixel
  // The icon's cells (14 on a pitch of 18) would be under a pixel here: never finer than 2.4 px a cell.
  const pitch = Math.max(18, 2.4 * px)
  const cell = (pitch * 14) / 18
  const texture = size >= 28
  // The glow as the icon's (a blur of 22, at 35 %), never under a pixel, a little stronger small so it still reads.
  const blur = Math.max(22, 1.1 * px)
  const glow = size >= 48 ? 0.35 : 0.5
  const lift = Math.max(0.5, size * 0.015)
  return (
    <svg
      viewBox={`0 0 ${PLATE} ${PLATE}`}
      width={size}
      height={size}
      className={cn('jarvis-mark shrink-0 overflow-visible', className)}
      style={{ filter: `drop-shadow(0 ${lift}px ${Math.max(1, size * 0.035)}px var(--logo-shadow))` }}
      data-working={working ? '' : undefined}
      aria-hidden
    >
      <defs>
        <linearGradient id={`${id}plate`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--logo-plate-top)' }} />
          <stop offset="1" style={{ stopColor: 'var(--logo-plate-bottom)' }} />
        </linearGradient>
        <clipPath id={`${id}clip`}>
          <rect width={PLATE} height={PLATE} rx={RADIUS} />
        </clipPath>
        {texture && (
          <>
            <pattern id={`${id}cells`} width={pitch} height={pitch} patternUnits="userSpaceOnUse" x={(PLATE % pitch) / 2} y={(PLATE % pitch) / 2}>
              <rect width={cell} height={cell} style={{ fill: 'var(--logo-texture)' }} />
            </pattern>
            {/* Brighter at the centre, gone at the edges: 14 / 255 at the heart, as the icon's. */}
            <radialGradient id={`${id}fade`} cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="white" stopOpacity={size >= 48 ? 0.055 : 0.075} />
              <stop offset="1" stopColor="white" stopOpacity="0" />
            </radialGradient>
            <mask id={`${id}mask`}>
              <rect width={PLATE} height={PLATE} fill={`url(#${id}fade)`} />
            </mask>
          </>
        )}
        <filter id={`${id}glow`} x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation={blur} />
        </filter>
      </defs>
      <g clipPath={`url(#${id}clip)`}>
        <rect width={PLATE} height={PLATE} fill={`url(#${id}plate)`} />
        {texture && <rect width={PLATE} height={PLATE} fill={`url(#${id}cells)`} mask={`url(#${id}mask)`} />}
      </g>
      {/* The rim: a pixel of light round the plate, inside it. */}
      <rect x={px / 2} y={px / 2} width={PLATE - px} height={PLATE - px} rx={RADIUS - px / 2} fill="none" strokeWidth={px} style={{ stroke: 'var(--logo-rim)' }} />
      {J.map(([r, c], k) => {
        const x = START + c * 5 * UNIT
        const y = START + r * 5 * UNIT
        return (
          <g key={`${r}${c}`} style={{ '--d': `${k * 0.2}s`, '--glow': glow } as React.CSSProperties}>
            <rect className="jarvis-mark-glow" x={x} y={y} width={4 * UNIT} height={4 * UNIT} rx={0.8 * UNIT} opacity={glow} filter={`url(#${id}glow)`} style={{ fill: 'var(--logo-cell)' }} />
            <rect className="jarvis-mark-square" x={x} y={y} width={4 * UNIT} height={4 * UNIT} rx={0.8 * UNIT} style={{ fill: 'var(--logo-cell)' }} />
          </g>
        )
      })}
    </svg>
  )
}
