import { useEffect, useRef } from 'react'

/** The grid's step, in CSS pixels: the logo's square, as `--bureau-grille-calque` draws it. */
const STEP = 32
/** Frames per second, at most: the drift is slow, the squares fade over seconds; every frame costs a composite. */
const FPS = 12
/** One full drift of the glows, in milliseconds. */
const CYCLE = 90_000
/** How many squares are lit at once (a target rerolled when one dies), how long each lives, how bright it peaks. */
const LIT_MIN = 3
const LIT_MAX = 6
const LIFE_MIN = 4000
const LIFE_MAX = 6000
const PEAK = 0.06
/** The glows are drawn on a canvas this many times smaller, stretched by the compositor: a soft shape needs no pixels. */
const COARSE = 6
/** The three glows: where each rests (a share of the width and height), how far and how fast it swings, its radius. */
const GLOWS = [
  { x: 0.22, y: 0.3, swingX: 0.14, swingY: 0.12, paceX: 1, paceY: 0.7, phase: 0, radius: 0.62 },
  { x: 0.78, y: 0.72, swingX: 0.16, swingY: 0.1, paceX: 0.8, paceY: 1.1, phase: 2.1, radius: 0.55 },
  { x: 0.55, y: 0.12, swingX: 0.2, swingY: 0.08, paceX: 0.6, paceY: 0.9, phase: 4.2, radius: 0.48 },
]

/** The scene's colours, read from the skin's tokens on the element itself; reread when the skin changes. */
type Tokens = { scene: string; glow: [number, number, number][]; lit: string }

/** A lit square: which cell, when it was born, how long it lives. */
type Lit = { col: number; row: number; born: number; life: number }

/**
 * The desktop's background under the Jarvis skin (Theo, 2026-10-25: « essaye de créer un fond animé stylé »), calm
 * because Jarvis stays open for hours: a very dark aurora — three large soft glows in the scene's own hues (230–290),
 * a step lighter than the ground, drifting through a 90 s cycle — under the faint 32 px grid of the logo's square,
 * and on that grid a sparse scatter of squares (three to six) that light up to 6 % white and fade over four to six
 * seconds, at random: the motif breathing. Every colour is a token (jarvis.css, `--bureau-aurore-*`,
 * `--bureau-case-lueur`, `--bureau-grille`); the XP skin never mounts it, and `--bureau-fond-ecran` stays under it as
 * the still fallback. Three layers, so a frame costs almost nothing: the glows on a canvas six times smaller that the
 * compositor stretches, the grid a static CSS layer, the squares alone on a sharp transparent canvas, redrawn where
 * they were. Twenty frames a second at most, nothing while the window is hidden or behind another (one frame stays
 * drawn), one still frame when the Mac asks for less motion.
 */
export function SceneBackground(): React.JSX.Element {
  const glowCanvas = useRef<HTMLCanvasElement>(null)
  const litCanvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const gc = glowCanvas.current
    const lc = litCanvas.current
    const gg = gc?.getContext('2d', { alpha: false })
    const lg = lc?.getContext('2d')
    const probe = document.createElement('canvas')
    probe.width = probe.height = 1
    const pg = probe.getContext('2d', { willReadFrequently: true })
    if (!gc || !lc || !gg || !lg || !pg) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)')

    let tokens: Tokens = { scene: '#000', glow: [], lit: '#fff' }
    let w = 0
    let h = 0
    let dpr = 1
    let lit: Lit[] = []
    let drawn: Lit[] = []
    let target = LIT_MIN
    let frame = 0
    let timer = 0
    let lastDrawn = 0
    const started = performance.now()

    /** A token's colour as numbers: painted on one pixel and read back (opaque colours only). */
    const rgbOf = (value: string): [number, number, number] => {
      pg.fillStyle = '#000'
      pg.fillRect(0, 0, 1, 1)
      pg.fillStyle = value
      pg.fillRect(0, 0, 1, 1)
      const d = pg.getImageData(0, 0, 1, 1).data
      return [d[0], d[1], d[2]]
    }
    const readTokens = (): void => {
      const style = getComputedStyle(lc)
      const token = (name: string): string => style.getPropertyValue(name).trim()
      tokens = {
        scene: token('--bureau-scene') || '#000',
        glow: ['--bureau-aurore-a', '--bureau-aurore-b', '--bureau-aurore-c'].map((n) => rgbOf(token(n) || '#000')),
        lit: token('--bureau-case-lueur') || '#fff',
      }
    }

    const size = (): boolean => {
      const box = lc.getBoundingClientRect()
      const nd = window.devicePixelRatio || 1
      const nw = Math.round(box.width)
      const nh = Math.round(box.height)
      if (nw === w && nh === h && nd === dpr) return false
      w = nw
      h = nh
      dpr = nd
      lc.width = Math.max(1, Math.round(w * dpr))
      lc.height = Math.max(1, Math.round(h * dpr))
      gc.width = Math.max(1, Math.ceil(w / COARSE))
      gc.height = Math.max(1, Math.ceil(h / COARSE))
      lit = lit.filter((s) => s.col * STEP < w && s.row * STEP < h)
      drawn = []
      return true
    }

    /** The aurora: the scene, then three glows whose centres wander slowly, each on its own loop. */
    const drawGlows = (t: number): void => {
      const cw = gc.width
      const ch = gc.height
      gg.fillStyle = tokens.scene
      gg.fillRect(0, 0, cw, ch)
      const k = (t / CYCLE) * Math.PI * 2
      GLOWS.forEach((p, i) => {
        const x = (p.x + p.swingX * Math.sin(k * p.paceX + p.phase)) * cw
        const y = (p.y + p.swingY * Math.cos(k * p.paceY + p.phase * 0.7)) * ch
        const r = p.radius * Math.max(cw, ch)
        const [cr, cgn, cb] = tokens.glow[i] ?? [0, 0, 0]
        const fill = gg.createRadialGradient(x, y, 0, x, y, r)
        fill.addColorStop(0, `rgba(${cr},${cgn},${cb},1)`)
        fill.addColorStop(0.35, `rgba(${cr},${cgn},${cb},0.6)`)
        fill.addColorStop(0.7, `rgba(${cr},${cgn},${cb},0.18)`)
        fill.addColorStop(1, `rgba(${cr},${cgn},${cb},0)`)
        gg.fillStyle = fill
        gg.fillRect(0, 0, cw, ch)
      })
    }

    /** The squares: the cell's inside, between the grid's lines; the last frame's are wiped first, nothing else. */
    const drawLit = (now: number): void => {
      const line = Math.max(1, Math.round(dpr))
      const side = Math.round(STEP * dpr) - line
      const at = (s: Lit): [number, number] => [Math.round(s.col * STEP * dpr) + line, Math.round(s.row * STEP * dpr) + line]
      for (const s of drawn) {
        const [x, y] = at(s)
        lg.clearRect(x, y, side, side)
      }
      lg.fillStyle = tokens.lit
      for (const s of lit) {
        const p = Math.min(1, (now - s.born) / s.life)
        lg.globalAlpha = PEAK * Math.sin(p * Math.PI)
        const [x, y] = at(s)
        lg.fillRect(x, y, side, side)
      }
      lg.globalAlpha = 1
      drawn = [...lit]
    }

    /** Born at random on the grid while fewer than the target live, each fading in and out once. */
    const breathe = (now: number, dt: number): void => {
      lit = lit.filter((s) => now - s.born < s.life)
      if (lit.length < target && Math.random() < dt / 800) {
        const cols = Math.floor(w / STEP)
        const rows = Math.floor(h / STEP)
        if (cols > 0 && rows > 0) {
          lit.push({ col: Math.floor(Math.random() * cols), row: Math.floor(Math.random() * rows), born: now, life: LIFE_MIN + Math.random() * (LIFE_MAX - LIFE_MIN) })
          if (lit.length >= target) target = LIT_MIN + Math.floor(Math.random() * (LIT_MAX - LIT_MIN + 1))
        }
      }
    }

    const draw = (now: number): void => {
      drawGlows(now - started)
      drawLit(now)
    }

    /** One frame, still: the aurora at rest and four squares half lit, so the motif shows without moving. */
    const drawStill = (): void => {
      const now = performance.now()
      const cols = Math.max(1, Math.floor(w / STEP))
      const rows = Math.max(1, Math.floor(h / STEP))
      lit = Array.from({ length: 4 }, (_, i) => ({ col: Math.floor(((i * 7 + 3) % 11) * (cols / 11)), row: Math.floor(((i * 5 + 2) % 7) * (rows / 7)), born: now - 2500, life: 5000 }))
      draw(now)
    }

    /** A frame, then the next one a beat later — a timer, so the renderer wakes FPS times a second, not at every vsync. */
    const tick = (now: number): void => {
      const dt = lastDrawn ? Math.min(250, now - lastDrawn) : 1000 / FPS
      lastDrawn = now
      breathe(now, dt)
      draw(now)
      timer = window.setTimeout(() => (frame = requestAnimationFrame(tick)), Math.max(0, 1000 / FPS - (performance.now() - now)))
    }
    const stop = (): void => {
      if (frame) cancelAnimationFrame(frame)
      if (timer) clearTimeout(timer)
      frame = 0
      timer = 0
    }
    /** One frame now, whatever the state: an opaque canvas left undrawn is black, and the window may be hidden. */
    const paint = (): void => (still.matches ? drawStill() : draw(performance.now()))
    const start = (): void => {
      stop()
      paint()
      if (!still.matches && !document.hidden) frame = requestAnimationFrame(tick)
    }

    readTokens()
    size()
    start()

    const onVisibility = (): void => (document.hidden ? stop() : start())
    document.addEventListener('visibilitychange', onVisibility)
    still.addEventListener('change', start)
    const observer = new ResizeObserver(() => {
      if (size() && !frame && !timer) paint()
    })
    observer.observe(lc)
    // The skin's tokens change with `data-os` on <html> (components/theme.tsx): reread, redraw.
    const skin = new MutationObserver(() => {
      readTokens()
      if (!frame && !timer) paint()
    })
    skin.observe(document.documentElement, { attributes: true, attributeFilter: ['data-os', 'class'] })
    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVisibility)
      still.removeEventListener('change', start)
      observer.disconnect()
      skin.disconnect()
    }
  }, [])

  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      <canvas ref={glowCanvas} className="absolute inset-0 size-full" />
      <div className="bureau-scene-grille absolute inset-0" />
      <canvas ref={litCanvas} className="absolute inset-0 size-full" />
    </div>
  )
}
