import { useEffect, useRef, useState } from 'react'

/**
 * A shape in the half-dark, behind a discussion (Theo, 2026-10-16: « un fond noir avec du texte qui
 * défile et une forme organique en fond, dans la pénombre, qui bouge quand elle travaille »), drawn in
 * cells so it stays of Jarvis's world. Not a sphere (« trop cliché »): a living terrain — ragged patches
 * here and there that grow, split and join. Tried blurred, as dots, as squares of living sizes; faint,
 * and fainter still behind the words. At rest it barely drifts; while Jarvis works more of it shows
 * and it stirs, each thing it does sending a pulse through it; while it waits for you, it breathes
 * slowly. Never brighter than a shadow: the words in front are what you read.
 */

const CELL = 10
const GAP = 2

/**
 * How it is drawn: `cells`, small even squares (kept by Theo); `bars`, thin vertical bars that grow
 * and light up with the body, the brightest glowing — tried after his references (barcode, scan
 * lines), shown beside the other on the System page; `leds`, after another reference: each cell a
 * small LED — a hollow square, a lit dot at its centre —, grey at rest, each in its own colour while
 * Jarvis works; the shape is the cells lighting up as it passes.
 */
export type Motif = 'cells' | 'bars' | 'leds'

/** The motif the discussion draws, chosen from the System page while it's being decided (Theo, 2026-10-16). */
const MOTIF_KEY = 'jarvis.shade.motif'
const MOTIFS: Motif[] = ['cells', 'bars', 'leds']
export function readMotif(): Motif {
  try {
    const m = localStorage.getItem(MOTIF_KEY) as Motif | null
    return m && MOTIFS.includes(m) ? m : 'cells'
  } catch {
    return 'cells'
  }
}
export function chooseMotif(m: Motif): void {
  try {
    localStorage.setItem(MOTIF_KEY, m)
  } catch {
    /* not kept */
  }
  window.dispatchEvent(new CustomEvent('jarvis:shade-motif', { detail: m }))
}
/** The motif chosen, followed live: the discussion changes as soon as the System page picks another. */
export function useMotif(): Motif {
  const [m, setM] = useState<Motif>(readMotif)
  useEffect(() => {
    const on = (): void => setM(readMotif())
    window.addEventListener('jarvis:shade-motif', on)
    return () => window.removeEventListener('jarvis:shade-motif', on)
  }, [])
  return m
}

/** The LEDs' colours while Jarvis works, after Theo's reference: each cell keeps its own. */
const LED_COLOURS = ['#22d3ee', '#f472b6', '#facc15', '#fb923c', '#a78bfa', '#ffffff']

export default function Shade({
  activity,
  busy,
  waiting,
  motif = 'cells',
  strength = 1,
  clearCentre = true,
  figure = '',
  depth = false,
}: {
  /** grows with each thing Jarvis does: each one a pulse through it */
  activity: number
  busy: boolean
  waiting: boolean
  motif?: Motif
  /** a multiplier of its light: the System page shows it brighter, to be seen in a small box */
  strength?: number
  /** fainter behind a column of words, in the middle (the discussion) */
  clearCentre?: boolean
  /**
   * An emoji the AI chose for what it asks (🍳 for the product…): the terrain gathers into its
   * silhouette, in cells, then lets it go when it's cleared — the AI says, the screen draws.
   */
  figure?: string
  /**
   * Seen in perspective (Theo, 2026-10-16: « encore plus réel avec un effet de perspective »): the
   * terrain a floor going away toward the top, the figure standing up on it, in relief, lit from one
   * side, turning a little, reflected in the floor's cells in front of it.
   */
  depth?: boolean
}): React.JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null)
  const live = useRef({ busy, waiting, pulses: [] as number[], figure, since: 0 })
  if (live.current.figure !== figure) {
    live.current.figure = figure
    live.current.since = performance.now()
  }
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
    // A living terrain rather than a sphere (Theo, 2026-10-16: « cette forme sphérique fait trop
    // cliché »): value noise — a lattice of random heights, smoothly blended — in three octaves, the
    // way games draw their maps. Patches with ragged edges, here and there, that grow, split and join.
    const heights = new Float32Array(256 * 256)
    for (let k = 0; k < heights.length; k++) heights[k] = Math.random()
    const at = (i: number, j: number): number => heights[((i & 255) << 8) | (j & 255)]
    const ease = (u: number): number => u * u * (3 - 2 * u)
    const noise = (x: number, y: number): number => {
      const i = Math.floor(x)
      const j = Math.floor(y)
      const u = ease(x - i)
      const v = ease(y - j)
      const a = at(i, j)
      const b = at(i + 1, j)
      const c = at(i, j + 1)
      const d = at(i + 1, j + 1)
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
    }
    // Set at each frame: the terrain's time, and the height above which it shows (lower = more of it).
    let time = 0
    let level = 0.55
    // The figure's silhouette, read once per figure and size from the emoji drawn off screen: its
    // opacity at each point. `gather` goes from 0 to 1 as it forms, back as it leaves.
    let shape: { key: string; w: number; h: number; alpha: Uint8ClampedArray } | null = null
    let gather = 0
    const silhouette = (emoji: string, w: number, h: number): void => {
      const key = `${emoji}:${w}:${h}`
      if (shape?.key === key) return
      const off = document.createElement('canvas')
      off.width = Math.max(1, Math.round(w / 4))
      off.height = Math.max(1, Math.round(h / 4))
      const o = off.getContext('2d')
      if (!o) return
      const size = Math.min(off.width, off.height) * 0.62
      o.font = `${size}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`
      o.textAlign = 'center'
      o.textBaseline = 'middle'
      o.fillText(emoji, off.width * 0.5, off.height * 0.5)
      const data = o.getImageData(0, 0, off.width, off.height).data
      const alpha = new Uint8ClampedArray(off.width * off.height)
      for (let k = 0; k < alpha.length; k++) alpha[k] = data[k * 4 + 3]
      shape = { key, w: off.width, h: off.height, alpha }
    }
    // The figure's cells, which travel: when the figure changes, each goes from its place in the old
    // silhouette to one in the new (Theo: « que les cellules bougent, comme un métamorphe »); with no
    // figure, they scatter back into the terrain and fade.
    // `lx, ly`: its place in the flat silhouette; `nx, ny`: the slope of the figure's relief there.
    type Mover = { x: number; y: number; tx: number; ty: number; a: number; ta: number; seed: number; lx: number; ly: number; nx: number; ny: number; free: boolean }
    let movers: Mover[] = []
    // The floor's cells lit at the last frame, where the figure's cells come out of.
    let lit: [number, number][] = []
    // The silhouette's foot, in its flat coordinates: where it stands on the floor.
    let foot = 0
    let moversFor = ''
    /**
     * The figure's relief: each cell as high as it is far from the silhouette's edge, a rounded dome,
     * and its slope there — what the light falls on.
     */
    const reliefOf = (places: [number, number][], w: number, h: number): { nx: number; ny: number }[] => {
      const cols = Math.ceil(w / CELL) + 2
      const rows = Math.ceil(h / CELL) + 2
      const dist = new Float32Array(cols * rows).fill(-1)
      const index = (x: number, y: number): number => (Math.round(y / CELL) + 1) * cols + Math.round(x / CELL) + 1
      for (const [x, y] of places) dist[index(x, y)] = Infinity
      // Distance to the outside, by waves from the empty cells.
      let wave: number[] = []
      for (let k = 0; k < dist.length; k++)
        if (dist[k] === -1) {
          dist[k] = 0
          wave.push(k)
        }
      for (let d = 1; wave.length; d++) {
        const next: number[] = []
        for (const k of wave)
          for (const n of [k - 1, k + 1, k - cols, k + cols])
            if (n >= 0 && n < dist.length && dist[n] === Infinity) {
              dist[n] = d
              next.push(n)
            }
        wave = next
      }
      let deepest = 1
      for (const [x, y] of places) deepest = Math.max(deepest, dist[index(x, y)])
      const R = Math.max(2.5, deepest * 0.7)
      const dome = (k: number): number => {
        const d = k >= 0 && k < dist.length ? Math.min(dist[k], R) / R : 0
        return Math.sqrt(1 - (1 - d) * (1 - d))
      }
      return places.map(([x, y]) => {
        const k = index(x, y)
        return { nx: (dome(k + 1) - dome(k - 1)) / 2, ny: (dome(k - cols) - dome(k + cols)) / 2 }
      })
    }
    const placesOf = (emoji: string, w: number, h: number): [number, number][] => {
      silhouette(emoji, w, h)
      if (!shape) return []
      const out: [number, number][] = []
      for (let y = 0; y < h; y += CELL)
        for (let x = 0; x < w; x += CELL) {
          const i = Math.min(shape.w - 1, Math.floor((x + CELL / 2) / 4))
          const j = Math.min(shape.h - 1, Math.floor((y + CELL / 2) / 4))
          if (shape.alpha[j * shape.w + i] > 110) out.push([x, y])
        }
      return out
    }
    /** Where a mover stands, to pair old places with new ones without crossing too much: around the centre. */
    const order = (w: number, h: number) => (p: { x: number; y: number }): number => Math.atan2(p.y - h / 2, p.x - w / 2) * 10000 + Math.hypot(p.x - w / 2, p.y - h / 2)
    const regroup = (emoji: string, w: number, h: number): void => {
      const places = emoji ? placesOf(emoji, w, h) : []
      const slopes = reliefOf(places, w, h)
      if (places.length) foot = Math.max(...places.map(([, y]) => y)) + CELL
      // New cells come out of the terrain, where it already lives: one of its lit cells.
      while (movers.length < places.length) {
        const from = lit.length ? lit[Math.floor(Math.random() * lit.length)] : null
        let x = from ? from[0] : Math.random() * w
        let y = from ? from[1] : Math.random() * h
        if (!from && !depth)
          for (let tries = 0; tries < 12 && field(x, y) < 0.25; tries++) {
            x = Math.random() * w
            y = Math.random() * h
          }
        movers.push({ x, y, tx: x, ty: y, a: 0, ta: 0, seed: Math.random() * 100, lx: x, ly: y, nx: 0, ny: 0, free: true })
      }
      const key = order(w, h)
      const sortedPlaces = places.map(([x, y], k) => ({ x, y, ...slopes[k] })).sort((p, q) => key(p) - key(q))
      movers.sort((p, q) => key(p) - key(q))
      // Spread the movers over the places evenly, so the whole silhouette fills as they arrive.
      const step = movers.length / Math.max(1, sortedPlaces.length)
      const taken = new Set<number>()
      sortedPlaces.forEach((p, k) => {
        const m = movers[Math.min(movers.length - 1, Math.floor(k * step))]
        taken.add(Math.min(movers.length - 1, Math.floor(k * step)))
        m.lx = p.x
        m.ly = p.y
        m.tx = p.x
        m.ty = p.y
        m.nx = p.nx
        m.ny = p.ny
        m.ta = 1
        m.free = false
      })
      movers.forEach((m, k) => {
        if (taken.has(k)) return
        // Back into the terrain: to one of its cells, or nearby.
        const to = depth && lit.length ? lit[Math.floor(Math.random() * lit.length)] : null
        m.tx = to ? to[0] : m.x + (Math.random() - 0.5) * 160
        m.ty = to ? to[1] : m.y + (Math.random() - 0.5) * 160
        m.ta = 0
        m.free = true
      })
    }
    /** How much of the last figure is at a point of its flat coordinates, 0 to 1. */
    const inFigure = (x: number, y: number): number => {
      if (!shape) return 0
      const i = Math.floor(x / 4)
      const j = Math.floor(y / 4)
      return i < 0 || j < 0 || i >= shape.w || j >= shape.h ? 0 : shape.alpha[j * shape.w + i] / 255
    }
    const field = (x: number, y: number): number => {
      const X = x / 230
      const Y = y / 230
      const n = noise(X + time * 0.7, Y - time * 0.4) * 0.55 + noise(X * 2.1 - time * 0.9, Y * 2.1 + time * 0.6) * 0.3 + noise(X * 4.3 + time * 1.3, Y * 4.3) * 0.15
      const t = Math.min(1, Math.max(0, (n - level) / 0.22))
      // While a figure forms, the terrain around it fades, so the silhouette reads; in perspective the
      // figure stands in front of it instead.
      return depth ? t : t * (1 - 0.7 * gather)
    }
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

      // The terrain drifts with its clock; at work, and at each thing Jarvis does, more of it shows.
      time = clock * 0.18
      level = 0.56 - swell - pulse * 1.5 - breath
      // The figure: its cells travel to it; the terrain around it fades while it's there.
      gather += ((s.figure ? 1 : 0) - gather) * Math.min(1, dt * 1.5)
      if (!depth) lit = lit.slice(-4000)
      const wanted = `${s.figure}:${w}:${h}`
      if (wanted !== moversFor) {
        moversFor = wanted
        regroup(s.figure, w, h)
      }
      // The view in perspective: a camera above the floor, looking ahead. `hy` the horizon (above the
      // screen, so the floor fills it), a floor's point at depth v (1 at the screen's foot) drawn
      // 1/v as big; the figure stands at `vf`, its foot at 64 % of the height, turning by `turn`.
      const hy = -1.4 * h
      const Z0 = (h - hy) / 0.75
      const vf = (h - hy) / (0.64 * h - hy)
      const turn = still ? 0 : 0.22 * Math.sin(clock * 0.3)
      const cx = w / 2
      const project = (lx: number, ly: number): [number, number, number] => {
        const l = lx - cx
        const v = vf + (l * Math.sin(turn) * 3) / Z0
        return [cx + (l * Math.cos(turn)) / v, hy + (h - hy - (foot - ly)) / v, v]
      }
      if (depth)
        for (const m of movers)
          if (!m.free) [m.tx, m.ty] = project(m.lx, m.ly)
      const glide = still ? 1 : 1 - Math.exp(-dt * 2.2)
      const fade = still ? 1 : 1 - Math.exp(-dt * 2.5)
      for (const m of movers) {
        m.x += (m.tx - m.x) * glide
        m.y += (m.ty - m.y) * glide
        m.a += (m.ta - m.a) * fade
      }
      movers = movers.filter((m) => m.ta > 0 || m.a > 0.01)
      g.clearRect(0, 0, w, h)
      const ink = getComputedStyle(canvas).color
      g.fillStyle = ink
      // On a Retina screen the same cells, drawn finer, read paler (Theo, from an external screen to
      // his Mac's): half as much light again there.
      const dense = ratio >= 2 ? 1.5 : 1
      const top = (s.busy ? 0.14 : 0.09) * strength * dense
      if (motif === 'cells' && depth) {
        // The floor, row by row from the screen's foot to its top: each row a step further, its cells
        // smaller and paler with the distance. Behind the figure the floor hides; in front of it, the
        // figure's reflection lights the floor's own cells.
        lit = []
        const far = (h - hy) / -hy
        const cos = Math.cos(turn)
        for (let z = Z0; ; z += CELL) {
          const v = z / Z0
          const yNear = hy + (h - hy) / v
          const yFar = hy + (h - hy) / ((z + CELL) / Z0)
          if (yNear < 0) break
          const size = CELL / v
          const gap = GAP / v
          const haze = 0.45 + 0.55 * (1 / v - 1 / far) / (1 - 1 / far)
          const span = Math.ceil((w / 2) * v / CELL) + 1
          for (let k = -span; k <= span; k++) {
            const X = cx + (k * CELL) / v
            if (X + size < 0 || X > w) continue
            let value = field(k * CELL + 5000, z)
            if (gather > 0.01) {
              const Yc = (yNear + yFar) / 2
              const lx = cx + ((X + size / 2 - cx) * vf) / cos
              const e = h - hy - (Yc - hy) * vf
              if (e > 0) value *= 1 - gather * inFigure(lx, foot - e)
              else value = Math.max(value, gather * 0.5 * inFigure(lx, foot + e) * Math.max(0, 1 + e / 220))
            }
            const a = value * top * haze
            if (a < 0.006) continue
            if (value > 0.3) lit.push([X, yFar])
            g.globalAlpha = a
            g.fillRect(X + gap / 2, yFar + gap / 2, size - gap, Math.max(1, yNear - yFar - gap))
          }
        }
      } else if (motif === 'cells')
        for (let y = 0; y < h; y += CELL)
          for (let x = 0; x < w; x += CELL) {
            // Soft-edged: thin at its rim, a little denser at its heart, never more than a shadow.
            const v = field(x, y) * top
            if (v < 0.006) continue
            if (v > 0.3 * top) lit.push([x, y])
            g.globalAlpha = v
            g.fillRect(x + GAP / 2, y + GAP / 2, CELL - GAP, CELL - GAP)
          }
      else if (motif === 'leds') {
        // Matter (Theo: « plus de matière »): every cell of the body shows, hollow, faint at its rim; its
        // light, a dot at its centre, comes up toward the heart, each at its own pace; at work the
        // deepest take their colour and glow a little.
        const L = 12
        for (let y = 0; y < h; y += L)
          for (let x = 0; x < w; x += L) {
            const depth = field(x, y)
            if (depth < 0.02) continue
            const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
            const own = seed - Math.floor(seed)
            const flicker = still ? 1 : 0.6 + 0.4 * Math.sin(clock * (1.5 + own * 3) + own * 30)
            const lit = s.busy && depth > 0.3 && own > 0.25
            const colour = lit ? LED_COLOURS[Math.floor(own * LED_COLOURS.length)] : ink
            // The cell itself: a hollow square, always there inside the body.
            g.globalAlpha = Math.min(1, top * 2.2 * (0.25 + depth))
            g.strokeStyle = colour
            g.lineWidth = 1
            g.strokeRect(x + 1.5, y + 1.5, L - 4, L - 4)
            // Its light: a dot, brighter and bigger toward the heart.
            const light = depth * flicker
            if (light < 0.12) continue
            g.globalAlpha = Math.min(1, top * (lit ? 11 : 6) * light)
            g.fillStyle = colour
            const dot = light > 0.55 ? 4 : light > 0.3 ? 3 : 2
            if (lit && light > 0.5 && !still) {
              g.shadowColor = colour
              g.shadowBlur = 6
            }
            g.fillRect(x + (L - 1 - dot) / 2, y + (L - 1 - dot) / 2, dot, dot)
            g.shadowBlur = 0
          }
        g.fillStyle = ink
      } else
        // Bars: a column every 5 px, a row every 12; each bar as tall and as lit as the body is deep
        // there; the deepest glow.
        for (let y = 0; y < h; y += 12)
          for (let x = 0; x < w; x += 5) {
            const depth = field(x, y)
            if (depth < 0.05) continue
            const tall = 11 * Math.pow(depth, 0.7)
            g.globalAlpha = Math.min(1, top * 2.6 * (0.35 + 0.65 * depth))
            const glow = depth > 0.82 && !still
            if (glow) {
              g.shadowColor = ink
              g.shadowBlur = 6
            }
            g.fillRect(x, y + (12 - tall) / 2, 1.6, tall)
            if (glow) g.shadowBlur = 0
          }
      // The figure's cells, as bright as the terrain's (Theo: brighter, they looked pasted on, « une
      // 2D »): free while they travel, then set on the terrain's grid once arrived, still — the
      // silhouette becomes part of the terrain. Each keeps a little life of its own in its light.
      // Lit from the top left, the light following the figure as it turns: a side bright, the other
      // in shadow — a volume, not a cut-out.
      g.fillStyle = ink
      const lightX = -0.6 + 0.9 * Math.sin(turn)
      for (const m of movers) {
        if (m.a < 0.01) continue
        const far = Math.hypot(m.tx - m.x, m.ty - m.y)
        const settled = far < CELL * 0.6
        const x = settled ? m.tx : m.x
        const y = settled ? m.ty : m.y
        const life = still ? 1 : 0.8 + 0.2 * Math.sin(clock * 1.6 + m.seed)
        const light = Math.max(0.3, 0.85 + 2.2 * (m.nx * lightX + m.ny * 0.8))
        const scale = depth && !m.free ? 1 / project(m.lx, m.ly)[2] : 1
        const size = CELL * scale
        const gap = GAP * scale
        g.globalAlpha = Math.min(1, top * 1.15 * m.a * life * light)
        g.fillRect(x + gap / 2, y + gap / 2, (size - gap) * (depth && !m.free ? Math.cos(turn) : 1), size - gap)
      }
      g.globalAlpha = 1
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [motif, strength, depth])

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute inset-0 h-full w-full text-foreground"
      // Behind the words it is a quarter of itself: it lives on their two sides.
      style={clearCentre ? { maskImage: 'linear-gradient(to right, black 5%, rgb(0 0 0 / 0.25) 30%, rgb(0 0 0 / 0.25) 70%, black 95%)' } : undefined}
    />
  )
}
