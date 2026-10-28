import { useId } from 'react'
import { cn } from 'cn'
import { PLATE_CORNER } from '@/components/ui/jarvis-mark'
import './agent-face.css'

/**
 * A face drawn in the logo's cells: the rows of a small square grid, `#` a lit cell and `.` an empty one, top row
 * first — `['.###.', '#.#.#', …]`. A new face is one more of these, nothing else.
 */
export type CellMap = readonly string[]

/** The lit cells of a map, as [row, column]. */
function litCells(cells: CellMap): [number, number][] {
  return cells.flatMap((row, r) => [...row].flatMap((c, k) => (c === '#' ? [[r, k] as [number, number]] : [])))
}

/**
 * The cells' geometry at a size, in CSS pixels: about 62 % of the plate, on a whole pitch so the grid stays crisp, a cell
 * 4 on a pitch of 5 as the logo's squares (16 px: a pitch of 2; 40 px: 5).
 */
function faceGeometry(size: number, n: number): { pitch: number; cell: number; start: number } {
  const pitch = Math.max(2, Math.round((size * 0.62) / Math.max(1, n)))
  const cell = (pitch * 4) / 5
  return { pitch, cell, start: (size - (n * pitch - (pitch - cell))) / 2 }
}

/**
 * An agent's face, a sibling of Jarvis's (`JarvisMark`): the logo's near-black plate lighter at its top, its pictogram
 * in the logo's off-white square cells, each with a soft halo of the agent's colour; its colour also lights the plate
 * from below and draws its rim, so two faces tell apart at 16 px. `tint`: a colour role (`var(--chart-7)`).
 */
export function AgentFace({ cells, tint, size = 40, className }: { cells: CellMap; tint: string; size?: number; className?: string }): React.JSX.Element {
  const id = `af${useId().replace(/[^\w-]/g, '')}`
  const { pitch, cell, start } = faceGeometry(size, cells.length)
  const corner = size * PLATE_CORNER
  // The rim keeps a pixel at least, the halo a little more than one small.
  const rim = Math.max(1, size / 32)
  const blur = Math.max(0.7, size * 0.035)
  const lift = Math.max(0.5, size * 0.015)
  const lit = litCells(cells)
  const squares = (cls: string, extra?: React.SVGProps<SVGRectElement>): React.JSX.Element[] =>
    lit.map(([r, c]) => <rect key={`${r}-${c}`} className={cls} x={start + c * pitch} y={start + r * pitch} width={cell} height={cell} rx={cell * 0.2} {...extra} />)
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      className={cn('agent-face shrink-0 overflow-visible', className)}
      style={{ '--face-tint': tint, filter: `drop-shadow(0 ${lift}px ${Math.max(1, size * 0.035)}px var(--logo-shadow))` } as React.CSSProperties}
      aria-hidden
    >
      <defs>
        <linearGradient id={`${id}plate`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--logo-plate-top)' }} />
          <stop offset="1" style={{ stopColor: 'var(--logo-plate-bottom)' }} />
        </linearGradient>
        {/* The agent's colour rising from the bottom of the plate, gone by its middle. */}
        <radialGradient id={`${id}wash`} cx="0.5" cy="1.05" r="0.75">
          <stop offset="0" className="agent-face-wash" />
          <stop offset="1" className="agent-face-wash-end" />
        </radialGradient>
        <filter id={`${id}glow`} x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation={blur} />
        </filter>
      </defs>
      <rect width={size} height={size} rx={corner} fill={`url(#${id}plate)`} />
      <rect width={size} height={size} rx={corner} fill={`url(#${id}wash)`} />
      <rect className="agent-face-rim" x={rim / 2} y={rim / 2} width={size - rim} height={size - rim} rx={corner - rim / 2} fill="none" strokeWidth={rim} />
      <g filter={`url(#${id}glow)`}>{squares('agent-face-glow')}</g>
      {squares('agent-face-cell')}
    </svg>
  )
}
