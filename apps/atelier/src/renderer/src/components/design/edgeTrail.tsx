import { useEffect, useRef } from 'react'

const SIZE = 4
const STEP = 6
const LENGTH = 16

/**
 * While Jarvis thinks, a trail of small squares runs round a card's edge, the way its cells move
 * (Theo, 2026-10-17: « une traînée avec des carrés, comme Jarvis »), in place of a smooth glow: the
 * head bright, the tail fading cell by cell. One lap in about three seconds; still when the Mac
 * reduces motion.
 */
export function EdgeTrail(): React.JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const g = canvas?.getContext('2d')
    if (!canvas || !g) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    const start = performance.now()
    const draw = (now: number): void => {
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      const ratio = window.devicePixelRatio || 1
      if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
        canvas.width = Math.round(w * ratio)
        canvas.height = Math.round(h * ratio)
      }
      g.setTransform(ratio, 0, 0, ratio, 0, 0)
      g.clearRect(0, 0, w, h)
      // The edge as a line of slots, clockwise from the top-left corner.
      const across = Math.max(1, Math.floor((w - SIZE) / STEP))
      const down = Math.max(1, Math.floor((h - SIZE) / STEP))
      const slots = 2 * (across + down)
      const at = (k: number): [number, number] => {
        const i = ((k % slots) + slots) % slots
        if (i < across) return [i * STEP, 0]
        if (i < across + down) return [w - SIZE, (i - across) * STEP]
        if (i < 2 * across + down) return [w - SIZE - (i - across - down) * STEP, h - SIZE]
        return [0, h - SIZE - (i - 2 * across - down) * STEP]
      }
      const head = still ? 0 : Math.floor(((now - start) / 3000) * slots)
      const colour = getComputedStyle(canvas).color
      g.fillStyle = colour
      for (let n = 0; n < LENGTH; n++) {
        const [x, y] = at(head - n)
        g.globalAlpha = (1 - n / LENGTH) ** 1.6 * 0.9
        g.fillRect(x, y, SIZE, SIZE)
      }
      g.globalAlpha = 1
      if (!still) frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [])
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute -inset-[2px] h-[calc(100%+4px)] w-[calc(100%+4px)] text-etat-actif" />
}
