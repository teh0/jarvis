import { useEffect, useRef } from 'react'

/**
 * A shape in the half-dark, behind a discussion (Theo, 2026-10-16: « un fond noir avec du texte qui
 * défile et une forme organique en fond, dans la pénombre, qui bouge quand elle travaille »). One
 * large body of squares on a fixed grid that never shows, as on tixy.land (Theo) — squares, not its
 * dots, which made the words unreadable: each grows and shrinks by itself, and the shapes come out of
 * their sizes alone — none outside the body, small ones at its rim, fuller toward its heart. At rest
 * each breathes at its own pace; while Jarvis works, waves run through them; while it waits for you,
 * they slow down. Nothing behind the words: it lives on both sides of the column. The body itself is a few blobs
 * that drift and merge (metaballs); it swells a little while Jarvis works, each thing it does sending
 * a pulse through it. Never brighter than a shadow: the words in front are what you read.
 */

const CELL = 18
/** Its blobs: where each one circles (as a share of the body's size), how wide, how fast. */
const BLOBS = [
  { x: 0, y: 0, orbit: 0.08, radius: 0.34, speed: 0.11, phase: 0 },
  { x: 0.18, y: -0.1, orbit: 0.16, radius: 0.22, speed: 0.17, phase: 1.7 },
  { x: -0.2, y: 0.12, orbit: 0.14, radius: 0.24, speed: 0.13, phase: 3.1 },
  { x: 0.08, y: 0.22, orbit: 0.2, radius: 0.16, speed: 0.23, phase: 4.4 },
  { x: -0.12, y: -0.2, orbit: 0.18, radius: 0.15, speed: 0.19, phase: 5.6 },
]

export default function Shade({
  activity,
  busy,
  waiting,
}: {
  /** grows with each thing Jarvis does: each one a pulse through it */
  activity: number
  busy: boolean
  waiting: boolean
}): React.JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null)
  const live = useRef({ busy, waiting, pulses: [] as number[] })
  live.current.busy = busy
  live.current.waiting = waiting

  const last = useRef(activity)
  useEffect(() => {
    if (activity === last.current) return
    last.current = activity
    live.current.pulses.push(performance.now())
  }, [activity])

  useEffect(() => {
    const canvas = ref.current
    const g = canvas?.getContext('2d')
    if (!canvas || !g) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    // Its own clock, faster while it works: speeding up never makes it jump.
    let clock = 0
    let pace = 1
    let swell = 0
    let before = performance.now()
    const draw = (now: number): void => {
      const s = live.current
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      const ratio = window.devicePixelRatio || 1
      if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
        canvas.width = Math.round(w * ratio)
        canvas.height = Math.round(h * ratio)
      }
      g.setTransform(ratio, 0, 0, ratio, 0, 0)
      const dt = Math.min(0.1, (now - before) / 1000)
      before = now
      pace += ((s.busy ? 3.2 : s.waiting ? 0.5 : 1) - pace) * dt * 1.5
      swell += ((s.busy ? 0.12 : 0) - swell) * dt
      if (!still) clock += dt * pace
      s.pulses = s.pulses.filter((p) => now - p < 1800)
      const pulse = still ? 0 : s.pulses.reduce((n, p) => n + 0.06 * Math.sin(((now - p) / 1800) * Math.PI), 0)
      const breath = s.waiting && !still ? 0.05 * Math.sin((now / 1000) * 1.2) : 0

      // The body sits a little right of centre, as large as the screen allows.
      const size = Math.max(w * 0.7, h) * (0.95 + swell + pulse + breath)
      const cx = w * 0.5
      const cy = h * 0.5
      const centres = BLOBS.map((b) => ({
        x: cx + (b.x + b.orbit * Math.cos(clock * b.speed * 6 + b.phase)) * size,
        y: cy + (b.y + b.orbit * Math.sin(clock * b.speed * 5 + b.phase * 1.3)) * size,
        r2: (b.radius * size) ** 2,
      }))
      g.clearRect(0, 0, w, h)
      g.fillStyle = getComputedStyle(canvas).color
      const top = s.busy ? 0.32 : 0.22
      for (let y = 0; y < h; y += CELL)
        for (let x = 0; x < w; x += CELL) {
          let field = 0
          for (const c of centres) field += c.r2 / ((x - c.x) ** 2 + (y - c.y) ** 2 + 1)
          // Soft-edged: thin at its rim, a little denser at its heart, never more than a shadow.
          const depth = Math.min(1, Math.max(0, (field - 0.55) / 1.6))
          if (depth < 0.04) continue
          // Each dot its own life: a pace and a phase drawn from where it sits.
          const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
          const own = seed - Math.floor(seed)
          const breath = 0.5 + 0.5 * Math.sin(clock * (1.2 + own * 2) + own * 40)
          // At work, a wave from its heart through every dot, as tixy's ripples.
          const ripple = 0.5 + 0.5 * Math.sin(Math.hypot(x - cx, y - cy) / CELL / 1.6 - clock * 2.2)
          const beat = still ? 0.6 : s.busy ? 0.35 * breath + 0.65 * ripple : breath
          const side = (CELL - 4) * depth * (0.35 + 0.65 * beat)
          if (side < 1) continue
          g.globalAlpha = top * (0.4 + 0.6 * depth)
          g.fillRect(x + (CELL - side) / 2, y + (CELL - side) / 2, side, side)
        }
      g.globalAlpha = 1
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [])

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full text-foreground"
      // The words' column stays black: the shape shows on its two sides only.
      style={{ maskImage: 'linear-gradient(to right, black 4%, transparent 22%, transparent 78%, black 96%)' }} />
}
