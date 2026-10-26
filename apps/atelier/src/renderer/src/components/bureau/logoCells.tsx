import { useEffect, useRef, useState } from 'react'
import { LOGO } from './window'

/** The living terrain's grid (Shade.tsx): a cell every 7 px, 5.5 px drawn. The mark sits on the same grid. */
const STEP = 7
const DRAWN = 5.5
/** Cells across one of the logo's squares, and between two squares. */
const SIDE = 9
const BETWEEN = 2

/**
 * Jarvis's mark among the living cells of the desktop (Theo, 2026-10-26: « que Jarvis blanc soit parmi un amas de
 * cellules partout sur le bureau »): its five squares on the 3 × 3 grid, each made of 9 × 9 cells of the terrain's own
 * grid, white, at the centre of the floor — the terrain lives around and under it (Shade.tsx). A slow pulse goes out
 * from the centre across its cells and lifts the mark whole, then lets it settle; quicker while an agent works. Still
 * for whoever turned motion off.
 */
export function LogoCells({ busy = false, paused = false }: { busy?: boolean; /** hidden under a window: its cells stop */ paused?: boolean }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const [area, setArea] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = box.current
    if (!el) return
    const observer = new ResizeObserver(() => setArea({ w: el.clientWidth, h: el.clientHeight }))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const cells = (3 * SIDE + 2 * BETWEEN) * STEP
  // Its top left corner on the grid, as near the centre as the grid allows.
  const left = Math.round((area.w - cells) / 2 / STEP) * STEP
  const top = Math.round((area.h - cells) / 2 / STEP) * STEP
  const centre = cells / 2
  const period = busy ? 2.6 : 4.8
  return (
    <div ref={box} aria-hidden data-paused={paused ? '' : undefined} className="logo-cells pointer-events-none absolute inset-0">
      {area.w > 0 &&
        LOGO.flatMap(([r, c]) =>
          Array.from({ length: SIDE * SIDE }, (_, k) => {
            const x = (c * (SIDE + BETWEEN) + (k % SIDE)) * STEP
            const y = (r * (SIDE + BETWEEN) + Math.floor(k / SIDE)) * STEP
            // The pulse leaves the centre: a cell farther out lights a moment later.
            const far = Math.hypot(x - centre, y - centre) / centre
            return (
              <i
                key={`${r}${c}${k}`}
                className="logo-cell absolute block rounded-[1.3px] bg-white shadow-[0_0_1px_0.5px_rgb(255_255_255/0.45)]"
                style={{ left: left + x + (STEP - DRAWN) / 2, top: top + y + (STEP - DRAWN) / 2, width: DRAWN, height: DRAWN, animationDuration: `${period}s`, animationDelay: `${(far * 0.9).toFixed(2)}s` }}
              />
            )
          }),
        )}
    </div>
  )
}
