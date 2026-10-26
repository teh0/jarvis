import { LOGO } from './window'

/** Cells across one of the logo's squares, their size and the gaps, in px. */
const SIDE = 6
const CELL = 10
const GAP = 2
const BLOCK_GAP = 12

/**
 * Jarvis's mark on the desktop (Theo, 2026-10-26: « juste le logo en blanc centré, mais composé de cellules qui pulsent
 * très légèrement et qui mettent en valeur pleinement le logo pendant le pulse »): its five squares on the 3 × 3 grid,
 * flat and white, each made of 6 × 6 cells. A slow pulse goes out from the centre across the cells and lifts the
 * mark whole, then lets it settle; quicker while an agent works. Nothing else around it, still for whoever turned
 * motion off.
 */
export function LogoCells({ busy = false }: { busy?: boolean }): React.JSX.Element {
  const block = SIDE * CELL + (SIDE - 1) * GAP
  const size = 3 * block + 2 * BLOCK_GAP
  const centre = size / 2
  const period = busy ? 2.6 : 4.8
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
      <div className="relative" style={{ width: size, height: size }}>
        {LOGO.flatMap(([r, c]) =>
          Array.from({ length: SIDE * SIDE }, (_, k) => {
            const x = c * (block + BLOCK_GAP) + (k % SIDE) * (CELL + GAP)
            const y = r * (block + BLOCK_GAP) + Math.floor(k / SIDE) * (CELL + GAP)
            // The pulse leaves the centre: a cell farther out lights a moment later.
            const far = Math.hypot(x + CELL / 2 - centre, y + CELL / 2 - centre) / centre
            return (
              <i
                key={`${r}${c}${k}`}
                className="logo-cell absolute block bg-white"
                style={{ left: x, top: y, width: CELL, height: CELL, animationDuration: `${period}s`, animationDelay: `${(far * 0.9).toFixed(2)}s` }}
              />
            )
          }),
        )}
      </div>
    </div>
  )
}
