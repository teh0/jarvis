import { createContext, useContext, useEffect, useId, useRef, useState } from 'react'
import { cn } from 'cn'
import { logoOf } from './StackLogo'

/**
 * A shape in the half-dark, behind a discussion (Theo, 2026-10-16: « un fond noir avec du texte qui
 * défile et une forme organique en fond, dans la pénombre, qui bouge quand elle travaille »), drawn in
 * cells so it stays of Jarvis's world. Not a sphere (« trop cliché »): a living terrain — ragged patches
 * here and there that grow, split and join. Tried blurred, as dots, as squares of living sizes; faint,
 * and fainter still behind the words. At rest it barely drifts; while Jarvis works more of it shows
 * and it stirs, each thing it does sending a pulse through it; while it waits for you, it breathes
 * slowly. Never brighter than a shadow: the words in front are what you read.
 */

const CELL = 7
const GAP = 1.5

/**
 * How far the terrain has slid, in pixels: a screen that travels through it (a ticket's climb, Theo: « c'est
 * le jalon qui vient à la ligne ») sets it each frame, and the terrain moves with what's drawn over it.
 */
export const shadeScroll = { y: 0 }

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
  aside = 0,
  ripples = [],
  strain = 0,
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
   * The figure as a volume rather than a flat stamp (Theo, 2026-10-16: « pas un objet en plat, une
   * forme métamorphe qui change »): a body of cells with a thickness, lit from one side, turning slowly,
   * its outline rippling — and its cells still set on the terrain's grid.
   */
  depth?: boolean
  /** px covered on the right (the tool area, when it spans the frame): the figure stands left of it */
  aside?: number
  /** each thing an agent does: a wave across the whole terrain from the figure, its colour the tool's */
  ripples?: Ripple[]
  /** how full the session's context is, 0 to 1: past half, the cells warm toward amber */
  strain?: number
}): React.JSX.Element {
  // The session's state in the terrain's colour (Theo, 2026-10-20: « la saturation du contexte… que ça
  // reste raisonnable »): nothing up to half the window, then a warming to a little over half amber when
  // it's full — the moment a session starts to forget and to slow.
  const full = Math.round(Math.min(1, Math.max(0, (strain - 0.5) / 0.45)) ** 1.5 * 55)
  // And while I wait on the person, the whole terrain takes the question's amber (Theo, 2026-10-20: « la
  // couleur des cellules, la même quand la conversation attend »).
  const warm = waiting ? Math.max(full, 70) : full
  const ref = useRef<HTMLCanvasElement>(null)
  const live = useRef({ busy, waiting, pulses: [] as number[], keys: [] as number[], figure, since: 0, aside })
  // A key typed in a field of the page: the body glows a little (it listens).
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && e.key.length === 1) live.current.keys.push(performance.now())
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  if (live.current.figure !== figure) {
    live.current.figure = figure
    live.current.since = performance.now()
  }
  live.current.busy = busy
  live.current.waiting = waiting
  live.current.aside = aside

  // The ripples: each new one leaves from the figure's place and crosses the terrain (Theo, 2026-10-20:
  // « Jarvis pourrait émettre des ondes en fonction des outils »).
  const rings = useRef<{ t: number; tone: Ripple['tone'] }[]>([])
  const ringSeen = useRef(new Set<string>())
  useEffect(() => {
    for (const r of ripples)
      if (!ringSeen.current.has(r.id)) {
        ringSeen.current.add(r.id)
        rings.current.push({ t: performance.now(), tone: r.tone })
      }
  }, [ripples])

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
    let shape: { key: string; w: number; h: number; alpha: Uint8ClampedArray; tone: Float32Array } | null = null
    let gather = 0
    const silhouette = (emoji: string, w: number, h: number): void => {
      const key = `${emoji}:${w}:${h}:${across}`
      if (shape?.key === key) return
      const off = document.createElement('canvas')
      off.width = Math.max(1, Math.round(w / 4))
      off.height = Math.max(1, Math.round(h / 4))
      const o = off.getContext('2d')
      if (!o) return
      // In volume, smaller and higher: the words read below it (Theo: « ça empiète sur la lisibilité »).
      const size = Math.min(off.width, off.height) * (depth ? 0.44 : 0.62)
      // A brand's name draws its logo (Theo, 2026-10-16: « il ne peut pas afficher le logo de
      // Figma ? »): the same 3,000 brands as the technology cards; anything else is an emoji.
      const logo = logoOf(emoji)
      if (logo) {
        const scale = (size * 0.85) / 24
        o.setTransform(scale, 0, 0, scale, off.width * across - 12 * scale, off.height * rise - 12 * scale)
        o.fillStyle = '#fff'
        o.fill(new Path2D(logo.brand.path))
        o.setTransform(1, 0, 0, 1, 0, 0)
      } else {
        o.font = `${size}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`
        o.textAlign = 'center'
        o.textBaseline = 'middle'
        o.fillText(emoji, off.width * across, off.height * rise)
      }
      const data = o.getImageData(0, 0, off.width, off.height).data
      const alpha = new Uint8ClampedArray(off.width * off.height)
      // Its drawing inside, not only its outline (Theo, of a 🎨 that read as a plain oval): each
      // point's lightness, spread from the darkest to the lightest of the emoji.
      const light = new Float32Array(alpha.length)
      let low = 1
      let high = 0
      for (let k = 0; k < alpha.length; k++) {
        alpha[k] = data[k * 4 + 3]
        light[k] = (0.3 * data[k * 4] + 0.59 * data[k * 4 + 1] + 0.11 * data[k * 4 + 2]) / 255
        if (alpha[k] > 110) {
          low = Math.min(low, light[k])
          high = Math.max(high, light[k])
        }
      }
      // A logo is of one colour: its cells all as light.
      const tone = high - low < 0.1 ? light.map(() => 1) : light.map((l) => 0.55 + 0.7 * ((l - low) / Math.max(0.15, high - low)))
      shape = { key, w: off.width, h: off.height, alpha, tone }
    }
    // The figure's cells, which travel: when the figure changes, each goes from its place in the old
    // silhouette to one in the new (Theo: « que les cellules bougent, comme un métamorphe »); with no
    // figure, they scatter back into the terrain and fade.
    // In volume, `lx, ly, lz` its place in the body around the centre, `nx, ny, nz` the surface's
    // direction there (what the light falls on); `free` while it goes back into the terrain.
    type Mover = {
      x: number
      y: number
      tx: number
      ty: number
      a: number
      ta: number
      seed: number
      lx: number
      ly: number
      lz: number
      nx: number
      ny: number
      nz: number
      free: boolean
      /** its light as last seen in the body, eased back to the terrain's on its way out */
      lum: number
      /** how light the emoji is at its place: its drawing, carried into the cells */
      tone: number
      /** going back: the terrain's cell it lands on, -1 when none */
      home: number
      /** pushed aside by the mouse, in pixels; it eases back once the mouse has gone */
      ox: number
      oy: number
    }
    let movers: Mover[] = []
    let moversFor = ''
    const placesOf = (emoji: string, w: number, h: number, step = CELL): [number, number][] => {
      silhouette(emoji, w, h)
      if (!shape) return []
      const out: [number, number][] = []
      for (let y = 0; y < h; y += step)
        for (let x = 0; x < w; x += step) {
          const i = Math.min(shape.w - 1, Math.floor((x + CELL / 2) / 4))
          const j = Math.min(shape.h - 1, Math.floor((y + CELL / 2) / 4))
          if (shape.alpha[j * shape.w + i] > 110) out.push([x, y])
        }
      return out
    }
    /** Where a mover stands, to pair old places with new ones without crossing too much: around the centre. */
    const order = (w: number, h: number) => (p: { x: number; y: number }): number => Math.atan2(p.y - h / 2, p.x - w / 2) * 10000 + Math.hypot(p.x - w / 2, p.y - h / 2)
    /**
     * The body in volume: the silhouette swollen into a rounded thickness — as thick as a point is far
     * from the edge —, a front and a back, each point with the direction its surface faces.
     */
    const toneAt = (x: number, y: number): number => {
      if (!shape) return 1
      const i = Math.min(shape.w - 1, Math.floor((x + CELL / 2) / 4))
      const j = Math.min(shape.h - 1, Math.floor((y + CELL / 2) / 4))
      return shape.tone[j * shape.w + i] ?? 1
    }
    const bodyOf = (emoji: string, w: number, h: number): { x: number; y: number; z: number; nx: number; ny: number; nz: number; tone: number }[] => {
      const step = CELL * 0.8
      const flat = placesOf(emoji, w, h, step)
      const cols = Math.ceil(w / step) + 2
      const rows = Math.ceil(h / step) + 2
      const dist = new Float32Array(cols * rows).fill(-1)
      const index = (x: number, y: number): number => (Math.round(y / step) + 1) * cols + Math.round(x / step) + 1
      for (const [x, y] of flat) dist[index(x, y)] = Infinity
      // Distance to the outside, by waves from the empty points.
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
      for (const [x, y] of flat) deepest = Math.max(deepest, dist[index(x, y)])
      const R = Math.max(2, deepest)
      const thick = R * step * 0.9
      const height = (k: number): number => {
        const d = k >= 0 && k < dist.length ? Math.min(dist[k], R) / R : 0
        return Math.sqrt(1 - (1 - d) * (1 - d)) * thick
      }
      return flat.flatMap(([x, y]) => {
        const k = index(x, y)
        const z = height(k)
        const gx = (height(k + 1) - height(k - 1)) / (2 * step)
        const gy = (height(k + cols) - height(k - cols)) / (2 * step)
        const n = Math.hypot(gx, gy, 1)
        const front = { x: x - w * across, y: y - h * rise, z, nx: -gx / n, ny: -gy / n, nz: 1 / n, tone: toneAt(x, y) }
        return z < step * 0.6 ? [front] : [front, { ...front, z: -z, nz: -1 / n }]
      })
    }
    const regroup = (emoji: string, w: number, h: number): void => {
      const body = depth && emoji ? bodyOf(emoji, w, h) : []
      const places: [number, number][] = depth ? body.map((b) => [b.x + w * across, b.y + h * rise]) : emoji ? placesOf(emoji, w, h) : []
      // In volume, the whole terrain pours into the body (Theo, 2026-10-16: « que toute la forme de
      // Jarvis au repos se transvase dans l'objet »): each of its cells lifts off, as lit as it was,
      // and nothing of it stays behind; it pours back out when the body goes.
      if (depth && emoji && !held) {
        const cells: Mover[] = []
        for (let y = 0; y < h; y += CELL)
          for (let x = 0; x < w; x += CELL) {
            const v = field(x, y)
            if (v > 0.03) cells.push({ x, y, tx: x, ty: y, a: v, ta: 1, seed: Math.random() * 100, lx: 0, ly: 0, lz: 0, nx: 0, ny: 0, nz: 1, free: true, lum: 1, home: -1, tone: 1, ox: 0, oy: 0 })
          }
        // Not more than the body can hold many times over: a pick, the same spread.
        const most = Math.max(places.length * 3, 2000)
        movers.push(...(cells.length > most ? cells.filter((_, k) => k % Math.ceil(cells.length / most) === 0) : cells))
        landed.fill(0)
      }
      held = depth && emoji !== ''
      // New cells come out of the terrain, where it already lives.
      while (movers.length < places.length) {
        let x = Math.random() * w
        let y = Math.random() * h
        for (let tries = 0; tries < 12 && field(x, y) < 0.25; tries++) {
          x = Math.random() * w
          y = Math.random() * h
        }
        movers.push({ x, y, tx: x, ty: y, a: 0, ta: 0, seed: Math.random() * 100, lx: 0, ly: 0, lz: 0, nx: 0, ny: 0, nz: 1, free: true, lum: 1, home: -1, tone: 1, ox: 0, oy: 0 })
      }
      const key = order(w, h)
      const sortedPlaces = places.map(([x, y], k) => ({ x, y, k })).sort((p, q) => key(p) - key(q))
      movers.sort((p, q) => key(p) - key(q))
      if (depth && sortedPlaces.length) {
        // Every cell goes into the body: several to a place when there are more cells than places.
        movers.forEach((m, k) => {
          const p = sortedPlaces[Math.floor((k * sortedPlaces.length) / movers.length)]
          const b = body[p.k]
          Object.assign(m, { tx: p.x, ty: p.y, ta: 1, free: false, lx: b.x, ly: b.y, lz: b.z, nx: b.nx, ny: b.ny, nz: b.nz, tone: b.tone })
        })
        return
      }
      if (depth) {
        // The body goes: it pours back into the terrain, the way it came (Theo, 2026-10-16: « que cet
        // état idle se transforme en ampoule », one being, not two). Each of its cells flies to one
        // of the terrain's cells, still lit, and it's its landing that lights that cell again.
        held = false
        // What stayed around the body is where the terrain starts again.
        landed.fill(RESIDUAL)
        const cols = Math.ceil(w / CELL)
        const cells: { x: number; y: number; k: number; v: number }[] = []
        for (let y = 0; y < h; y += CELL)
          for (let x = 0; x < w; x += CELL) {
            const v = raw(x, y)
            if (v > 0.03) cells.push({ x, y, k: Math.floor(y / CELL) * cols + Math.floor(x / CELL), v })
          }
        const key = order(w, h)
        cells.sort((p, q) => key(p) - key(q))
        movers.sort((p, q) => key(p) - key(q))
        movers.forEach((m, k) => {
          const c = cells[Math.floor((k * cells.length) / Math.max(1, movers.length))]
          if (c) Object.assign(m, { tx: c.x, ty: c.y, ta: c.v, free: true, home: c.k })
          else Object.assign(m, { ta: 0, free: true, home: -1 })
        })
        return
      }
      // Spread the movers over the places evenly, so the whole silhouette fills as they arrive.
      const step = movers.length / Math.max(1, sortedPlaces.length)
      const taken = new Set<number>()
      sortedPlaces.forEach((p, k) => {
        const m = movers[Math.min(movers.length - 1, Math.floor(k * step))]
        taken.add(Math.min(movers.length - 1, Math.floor(k * step)))
        m.tx = p.x
        m.ty = p.y
        m.ta = 1
        m.free = false
        const b = body[p.k]
        if (b) Object.assign(m, { lx: b.x, ly: b.y, lz: b.z, nx: b.nx, ny: b.ny, nz: b.nz, tone: b.tone })
      })
      movers.forEach((m, k) => {
        if (taken.has(k)) return
        m.tx = m.x + (Math.random() - 0.5) * 160
        m.ty = m.y + (Math.random() - 0.5) * 160
        m.ta = 0
        m.free = true
      })
    }
    // Whether the terrain has poured into a body: it is gone while it's there. `landed`, each terrain
    // cell's light given back by the body's cells as they land on it (the rest comes back slowly).
    let held = false
    /** How much of the terrain stays around the body: the rest poured into it. */
    const RESIDUAL = 0.5
    // The mouse over it, in the canvas's pixels (Theo, 2026-10-16: « quand on passe la souris dessus,
    // il se divise à l'emplacement pour se reconstituer, comme une forme organique »): the cells near
    // it part, and come back together once it has gone.
    // Its trail: the terrain parts where it passed and closes again behind it. `nx, ny`: where it is
    // from -1 to 1, followed slowly, for a light parallax of the body (Theo: « l'effet de parallaxe,
    // mais léger »).
    const pointer = { x: -9999, y: -9999, over: false, nx: 0, ny: 0, tnx: 0, tny: 0 }
    let trail: { x: number; y: number; t: number }[] = []
    const onMove = (e: PointerEvent): void => {
      const b = canvas.getBoundingClientRect()
      pointer.x = e.clientX - b.left
      pointer.y = e.clientY - b.top
      pointer.over = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= b.width && pointer.y <= b.height
      if (b.width && b.height) {
        pointer.tnx = Math.max(-1, Math.min(1, (pointer.x - b.width / 2) / (b.width / 2)))
        pointer.tny = Math.max(-1, Math.min(1, (pointer.y - b.height / 2) / (b.height / 2)))
      }
      const lastPoint = trail.at(-1)
      if (pointer.over && (!lastPoint || Math.hypot(lastPoint.x - pointer.x, lastPoint.y - pointer.y) > 14))
        trail.push({ x: pointer.x, y: pointer.y, t: performance.now() })
    }
    /** How much of the terrain is left at a point, the trail's holes closing over a second. */
    const parted = (x: number, y: number, now: number): number => {
      let left = 1
      for (const p of trail) {
        const d = Math.hypot(x - p.x, y - p.y)
        if (d >= REACH * 0.8) continue
        const age = (now - p.t) / 1000
        left *= 1 - (1 - d / (REACH * 0.8)) ** 2 * Math.max(0, 1 - age)
      }
      return left
    }
    window.addEventListener('pointermove', onMove)
    /** How far the mouse pushes a point away, as an offset; nothing beyond its reach. */
    const REACH = 110
    const push = (x: number, y: number): [number, number] => {
      if (still || !pointer.over) return [0, 0]
      const dx = x - pointer.x
      const dy = y - pointer.y
      const d = Math.hypot(dx, dy)
      if (d >= REACH || d < 0.01) return [0, 0]
      const f = (1 - d / REACH) ** 2 * 70
      return [(dx / d) * f, (dy / d) * f]
    }
    let landed = new Float32Array(0)
    let landedCols = 0
    // While Jarvis works, a wave of light leaves the centre every couple of seconds and crosses the
    // terrain, a heartbeat (Theo, 2026-10-16: « je ne sais pas que Jarvis travaille »). `work` rises
    // and falls smoothly; the wave's radius is set each frame.
    let work = 0
    const wave = { x: 0, y: 0, r: 0, n: 0 }
    const beat = (x: number, y: number, t: number): number => {
      if (work < 0.01) return t
      // Not a circle (Theo: « un peu irrégulière »): its front runs further in some directions than
      // others — another shape at each beat —, and each cell catches it a little early or late.
      const dx = x - wave.x
      const dy = y - wave.y
      const d = Math.hypot(dx, dy)
      const a = Math.atan2(dy, dx)
      const lobe = noise(Math.cos(a) * 1.4 + wave.n * 3.1, Math.sin(a) * 1.4 + wave.n * 1.7)
      const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
      const jitter = (seed - Math.floor(seed) - 0.5) * 50
      const front = wave.r * (0.7 + 0.6 * lobe) + jitter
      const ring = Math.exp(-(((d - front) / (55 + 50 * lobe)) ** 2))
      return Math.min(1, t + ring * work * (0.08 + 0.14 * t))
    }
    const raw = (x: number, y: number): number => {
      const X = x / 230
      const Y = y / 230
      const n = noise(X + time * 0.7, Y - time * 0.4) * 0.55 + noise(X * 2.1 - time * 0.9, Y * 2.1 + time * 0.6) * 0.3 + noise(X * 4.3 + time * 1.3, Y * 4.3) * 0.15
      return beat(x, y, Math.min(1, Math.max(0, (n - level) / 0.22)))
    }
    const field = (x: number, y: number): number => {
      if (depth) {
        // While it's a body, a little of the terrain stays all around, faint, each cell flickering at
        // its own pace (Theo, 2026-10-16: « montrer que Jarvis est une forme organique chaotique »).
        if (held) {
          const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
          const own = seed - Math.floor(seed)
          return raw(x, y) * RESIDUAL * (still ? 1 : 0.55 + 0.45 * Math.sin(clock * (0.8 + own * 2.4) + own * 40))
        }
        const k = Math.floor(y / CELL) * landedCols + Math.floor(x / CELL)
        return raw(x, y) * (landed[k] ?? 1)
      }
      const X = x / 230
      const Y = (y + shadeScroll.y) / 230
      const n = noise(X + time * 0.7, Y - time * 0.4) * 0.55 + noise(X * 2.1 - time * 0.9, Y * 2.1 + time * 0.6) * 0.3 + noise(X * 4.3 + time * 1.3, Y * 4.3) * 0.15
      const t = beat(x, y, Math.min(1, Math.max(0, (n - level) / 0.22)))
      // While a figure forms, the terrain around it fades, so the silhouette reads; in volume it has
      // poured into the body, and comes back as the body goes.
      return t * (1 - 0.7 * gather)
    }
    // Where the figure's centre stands, from the top: higher in volume, above the words.
    const rise = depth ? 0.42 : 0.5
    // In volume it stands at the right, beside the words at the top left (Theo, 2026-10-16: the text
    // « en haut de la page »): they never cross.
    const ACROSS = depth ? 0.76 : 0.5
    // Its share of the whole width, set at each frame: the same place within what the tool area leaves.
    let across = ACROSS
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
      across = w > 0 ? (ACROSS * Math.max(0, w - s.aside)) / w : ACROSS
      const dt = Math.min(0.1, (now - before) / 1000)
      before = now
      work += ((s.busy && !still ? 1 : 0) - work) * Math.min(1, dt * 1.5)
      wave.x = w * across
      wave.y = h * rise
      wave.r = (((now / 1000) % 2.4) / 2.4) * Math.hypot(w, h) * 0.7
      wave.n = Math.floor(now / 2400)
      pace += ((s.busy ? 3.2 : s.waiting ? 0.5 : 1) - pace) * dt * 1.5
      // At work it stirs, but stays airy: a terrain that fills everything reads as nothing happening.
      swell += ((s.busy ? 0.04 : 0) - swell) * dt
      if (!still) clock += dt * pace
      s.pulses = s.pulses.filter((p) => now - p < 1800)
      const pulse = still ? 0 : s.pulses.reduce((n, p) => n + 0.06 * Math.sin(((now - p) / 1800) * Math.PI), 0)
      // The keys typed: a quick glow, fading in half a second.
      s.keys = s.keys.filter((p) => now - p < 500)
      const listen = still ? 0 : Math.min(0.12, s.keys.reduce((n, p) => n + 0.04 * (1 - (now - p) / 500), 0))
      const breath = s.waiting && !still ? 0.05 * Math.sin((now / 1000) * 1.2) : 0

      // The terrain drifts with its clock; at work, and at each thing Jarvis does, more of it shows.
      time = clock * 0.18
      level = 0.56 - swell - pulse * 1.5 - breath
      // The figure: its cells travel to it; the terrain around it fades while it's there.
      gather += ((s.figure ? 1 : 0) - gather) * Math.min(1, dt * 1.5)
      if (depth) {
        const cols = Math.ceil(w / CELL)
        const size = cols * Math.ceil(h / CELL)
        if (landed.length !== size || landedCols !== cols) {
          landed = new Float32Array(size).fill(held ? 0 : 1)
          landedCols = cols
        }
        // The cells no body's cell lands on come back by themselves, slowly.
        if (!held && !still) for (let k = 0; k < landed.length; k++) landed[k] = Math.min(1, landed[k] + dt * 0.15)
        if (still && !held) landed.fill(1)
      }
      const wanted = `${s.figure}:${w}:${h}:${across}`
      if (wanted !== moversFor) {
        moversFor = wanted
        regroup(s.figure, w, h)
      }
      // The body turns slowly, leans a little, and its outline ripples: where each of its points
      // stands this frame, seen in perspective, and how much light it catches.
      if (!still) {
        pointer.nx += (pointer.tnx - pointer.nx) * Math.min(1, dt * 2)
        pointer.ny += (pointer.tny - pointer.ny) * Math.min(1, dt * 2)
      }
      trail = trail.filter((p) => now - p.t < 1000).slice(-14)
      // Turning a little toward the mouse: a light parallax.
      const yaw = still ? 0.35 : 0.55 * Math.sin(clock * 0.22) + pointer.nx * 0.18
      const pitch = still ? -0.12 : 0.14 * Math.sin(clock * 0.17 + 1) - pointer.ny * 0.12
      const cy = Math.cos(yaw)
      const sy = Math.sin(yaw)
      const cp = Math.cos(pitch)
      const sp = Math.sin(pitch)
      const light = [-0.45, -0.6, 0.66]
      const halfLength = Math.hypot(light[0], light[1], light[2] + 1)
      const half = [light[0] / halfLength, light[1] / halfLength, (light[2] + 1) / halfLength]
      const seen = new Map<Mover, { z: number; lum: number }>()
      if (depth)
        for (const m of movers) {
          if (m.free) continue
          const ripple = still ? 0 : 0.045
          const x = m.lx * (1 + ripple * Math.sin(clock * 0.9 + m.ly * 0.02))
          const y = m.ly * (1 + ripple * Math.sin(clock * 0.7 + m.lx * 0.02 + 2))
          const x1 = x * cy + m.lz * sy
          const z1 = -x * sy + m.lz * cy
          const y2 = y * cp - z1 * sp
          const z2 = y * sp + z1 * cp
          // While it waits for you it breathes: a slow, slight swell (Theo: « plus vivant, discret »).
          const k = (900 / (900 - z2)) * (s.waiting && !still ? 1 + 0.022 * Math.sin((now / 1000) * 1.1) : 1)
          m.tx = w * across + x1 * k
          m.ty = h * rise + y2 * k
          const nx = m.nx * cy + m.nz * sy
          const nz1 = -m.nx * sy + m.nz * cy
          const ny = m.ny * cp - nz1 * sp
          const nz = m.ny * sp + nz1 * cp
          // Shade, then a shine where the surface turns the light toward you: it slides as the body turns.
          const facing = Math.max(0, nx * light[0] + ny * light[1] + nz * light[2])
          const shine = Math.pow(Math.max(0, nx * half[0] + ny * half[1] + nz * half[2]), 24)
          // The shadow side stays readable: a third of the light at least.
          m.lum = (0.32 + 0.7 * Math.pow(facing, 1.4) + 0.45 * shine) * m.tone
          seen.set(m, { z: z2, lum: m.lum })
        }
      const glide = still ? 1 : 1 - Math.exp(-dt * 2.2)
      const fade = still ? 1 : 1 - Math.exp(-dt * 2.5)
      for (const m of movers) {
        m.x += (m.tx - m.x) * glide
        m.y += (m.ty - m.y) * glide
        m.a += (m.ta - m.a) * fade
        // Pushed aside fast when the mouse comes, back slowly once it's gone: it parts, then mends.
        const [px, py] = push(m.x, m.y)
        const ease = Math.min(1, dt * (px || py ? 9 : 2.2))
        m.ox += (px - m.ox) * ease
        m.oy += (py - m.oy) * ease
        // Going home: its light eases to the terrain's; landed, it gives it to its cell and is gone.
        if (depth && m.free && m.home >= 0) {
          m.lum += (1 - m.lum) * fade
          if (Math.hypot(m.tx - m.x, m.ty - m.y) < CELL * 0.6) {
            landed[m.home] = 1
            m.ta = 0
            m.a = 0
          }
        }
        // Arrived, it keeps to its place as the body turns.
        if (depth && !m.free && Math.hypot(m.tx - m.x, m.ty - m.y) < CELL * 0.6) {
          m.x = m.tx
          m.y = m.ty
        }
      }
      movers = movers.filter((m) => m.ta > 0 || m.a > 0.01)
      g.clearRect(0, 0, w, h)
      const ink = getComputedStyle(canvas).color
      g.fillStyle = ink
      // On a Retina screen the same cells, drawn finer, read paler (Theo, from an external screen to
      // his Mac's): half as much light again there.
      const dense = ratio >= 2 ? 1.5 : 1
      // The whole terrain breathes with the wave while it works: brighter as each wave leaves.
      // Discreet (Theo: « trop lumineux », then « encore trop flashy, j'aime beaucoup l'anim »): the
      // movement stays, the light barely rises — a sixth brighter at most.
      const heartbeat = 1 + 0.15 * work * Math.exp(-(((now / 1000) % 2.4) / 2.4) * 5)
      // Fainter still (Theo, 2026-10-17: « encore plus discret »).
      const top = (s.busy ? 0.05 : 0.042) * strength * dense * heartbeat
      // Around the body as it stands this frame, the terrain left behind goes dark: the body reads
      // against the dark, not against its own matter (Theo: « difficilement distinguable »).
      const haloCols = Math.ceil(w / CELL)
      const halo = new Float32Array(haloCols * Math.ceil(h / CELL) + haloCols)
      if (depth && held)
        for (const m of movers) {
          if (m.free || m.a < 0.3) continue
          const ci = Math.floor((m.tx + m.ox) / CELL)
          const cj = Math.floor((m.ty + m.oy) / CELL)
          for (let dj = -3; dj <= 3; dj++)
            for (let di = -3; di <= 3; di++) {
              const ii = ci + di
              const jj = cj + dj
              if (ii < 0 || jj < 0 || ii >= haloCols) continue
              const k = jj * haloCols + ii
              if (k >= halo.length) continue
              halo[k] = Math.max(halo[k], 1 - Math.hypot(di, dj) / 4.2)
            }
        }
      if (motif === 'cells')
        for (let y = depth ? 0 : -((((shadeScroll.y % CELL) + CELL) % CELL)); y < h; y += CELL)
          for (let x = 0; x < w; x += CELL) {
            // Soft-edged: thin at its rim, a little denser at its heart, never more than a shadow.
            const v = field(x, y) * top * (trail.length ? parted(x, y, now) : 1) * (1 - 0.92 * (halo[Math.floor(y / CELL) * haloCols + Math.floor(x / CELL)] ?? 0))
            if (v < 0.006) continue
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
      // The ripples: a ring of cells lit in the tool's colour, leaving the figure and fading as it goes.
      rings.current = rings.current.filter((r) => now - r.t < RING_LIFE)
      if (!still && motif === 'cells')
        for (const r of rings.current) {
          const age = (now - r.t) / RING_LIFE
          const radius = age * Math.hypot(w, h) * 0.75
          const colour = getComputedStyle(document.documentElement).getPropertyValue(`--etat-${r.tone}`).trim() || ink
          g.fillStyle = colour
          const band = CELL * 4
          const x0 = Math.max(0, Math.floor((wave.x - radius - band) / CELL) * CELL)
          const x1 = Math.min(w, wave.x + radius + band)
          const y0 = Math.max(0, Math.floor((wave.y - radius - band) / CELL) * CELL)
          const y1 = Math.min(h, wave.y + radius + band)
          for (let y = y0; y < y1; y += CELL)
            for (let x = x0; x < x1; x += CELL) {
              const off = Math.abs(Math.hypot(x - wave.x, y - wave.y) - radius)
              if (off > band) continue
              const v = (1 - off / band) * (1 - age) * 0.35 * strength * dense
              if (v < 0.02) continue
              g.globalAlpha = Math.min(0.85, v)
              g.fillRect(x + GAP / 2, y + GAP / 2, CELL - GAP, CELL - GAP)
            }
        }
      // The figure's cells, as bright as the terrain's (Theo: brighter, they looked pasted on, « une
      // 2D »): free while they travel, then set on the terrain's grid once arrived, still — the
      // silhouette becomes part of the terrain. Each keeps a little life of its own in its light.
      g.fillStyle = ink
      // A cell of the body, in the motif of the terrain: a square, or two thin bars as tall as the
      // light there (the « bars » motif of the System page, tried on the body: Theo, 2026-10-16).
      const bodyCell = (x: number, y: number, light: number): void => {
        if (motif !== 'bars') return g.fillRect(x + GAP / 2, y + GAP / 2, CELL - GAP, CELL - GAP)
        const tall = Math.max(2, (CELL - 1) * Math.min(1, 0.35 + 0.65 * light))
        g.fillRect(x + 2, y + (CELL - tall) / 2, 1.6, tall)
        g.fillRect(x + 6.5, y + (CELL - tall) / 2, 1.6, tall)
      }
      if (depth) {
        // Each cell of the grid shows the body's nearest point there: the front hides the back.
        const cols = Math.ceil(w / CELL)
        const near = new Map<number, { z: number; lum: number }>()
        for (const m of movers) {
          const v = seen.get(m)
          if (m.a < 0.01) continue
          // A cell now and then lights up and falls back, somewhere else each time; and each key you
          // type sends a faint glow through the body — it listens.
          const flash = (m.seed * 0.137 + clock * 0.05) % 1
          const spark = still ? 0 : flash < 0.012 ? Math.sin((flash / 0.012) * Math.PI) * 0.9 : 0
          const life = still ? 1 : (0.85 + 0.15 * Math.sin(clock * 1.6 + m.seed)) * (1 + spark + listen * 4)
          if (v && Math.hypot(m.tx - m.x, m.ty - m.y) < CELL * 0.6) {
            const k = Math.floor((m.ty + m.oy) / CELL) * cols + Math.floor((m.tx + m.ox) / CELL)
            const had = near.get(k)
            if (!had || v.z > had.z) near.set(k, { z: v.z, lum: v.lum * m.a * life })
            continue
          }
          // On its way: free, at its own place.
          g.globalAlpha = Math.min(1, top * 1.15 * m.a * life * (v?.lum ?? m.lum))
          bodyCell(m.x + m.ox, m.y + m.oy, 1)
        }
        // A cell left empty inside the body, between its points: filled from its neighbours.
        for (const [k] of [...near]) {
          for (const e of [k - 1, k + 1, k - cols, k + cols]) {
            if (near.has(e)) continue
            const around = [e - 1, e + 1, e - cols, e + cols].map((n) => near.get(n)).filter((n) => n !== undefined)
            if (around.length >= 3) near.set(e, { z: around[0].z, lum: around.reduce((t, n) => t + n.lum, 0) / around.length })
          }
        }
        for (const [k, v] of near) {
          // In the half-dark behind the words (Theo: « plus discret »): no brighter than the terrain's best.
          g.globalAlpha = Math.min(1, top * (motif === 'bars' ? 2.2 : 1.1) * v.lum)
          bodyCell((k % cols) * CELL, Math.floor(k / cols) * CELL, v.lum)
        }
      } else
      for (const m of movers) {
        if (m.a < 0.01) continue
        const far = Math.hypot(m.tx - m.x, m.ty - m.y)
        const settled = far < CELL * 0.6
        const x = settled ? m.tx : m.x
        const y = settled ? m.ty : m.y
        const life = still ? 1 : 0.8 + 0.2 * Math.sin(clock * 1.6 + m.seed)
        g.globalAlpha = Math.min(1, top * 1.15 * m.a * life)
        g.fillRect(x + GAP / 2, y + GAP / 2, CELL - GAP, CELL - GAP)
      }
      g.globalAlpha = 1
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
    }
  }, [motif, strength, depth])

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute inset-0 h-full w-full text-foreground"
      // Behind the words it is a quarter of itself: it lives on their two sides.
      style={{
        ...(clearCentre
          ? { maskImage: 'linear-gradient(to right, black 5%, rgb(0 0 0 / 0.25) 30%, rgb(0 0 0 / 0.25) 70%, black 95%)' }
          : // In volume the words sit at the left: behind them, under half of itself, fading in toward the right.
            depth
            ? { maskImage: 'linear-gradient(to right, rgb(0 0 0 / 0.45) 0%, rgb(0 0 0 / 0.45) 40%, black 70%)' }
            : {}),
        // The ink the cells are drawn with (read each frame): warmed by a full context.
        ...(warm > 0 ? { color: `color-mix(in oklab, var(--etat-attention) ${warm}%, var(--foreground))` } : {}),
        // The ink changes slowly: the terrain turns, it doesn't flash.
        transition: 'color 1.2s ease',
      }}
    />
  )
}

// ── The frame's Shade ──────────────────────────────────────────────────────

/**
 * Jarvis behind the whole frame (Theo, 2026-10-18: « on ne peut pas l'afficher aussi sur les
 * drawers ? »): ONE terrain under the screen and the tool area together, so it shows faintly behind
 * the side panels too, through their glass — never one per column. A screen says what it lives on
 * (`useFrameShade`); the frame draws it. A screen opened over another (a ticket, a setup) is a
 * `ShadeLayer`: only the top one is seen and only its signals count.
 */
/** A wave across the terrain: its id (once), its colour (a state's). */
export type Ripple = { id: string; tone: 'actif' | 'succes' | 'attention' | 'neutre' }
const RING_LIFE = 1900

export type ShadeSignals = {
  activity: number
  busy: boolean
  waiting: boolean
  figure?: string
  depth?: boolean
  ripples?: Ripple[]
  /** how present the terrain is: a scene that is Jarvis itself (a ticket) shows it stronger */
  strength?: number
  /** the screen is dark whatever the theme (the setup): the frame goes dark with it */
  dark?: boolean
  /** how full the session's context is, 0 to 1 (Shade's `strain`) */
  strain?: number
}

type Frame = {
  /** the layer a screen is in: 0, the page; then each screen opened over it, in order */
  layer: number
  declare: (owner: string, layer: number, s: ShadeSignals | null) => void
  stack: (layer: number, on: boolean) => void
  /** the layer on top, and whether the frame draws */
  top: number
  on: boolean
  /** what the top layer's screens say, together: any one working or waiting, every pulse */
  signals: ShadeSignals | null
}
const FrameCtx = createContext<Frame | null>(null)
let layers = 0
/**
 * The living terrain behind the screens, off (Theo, 2026-10-23: « retirer les cellules vivantes en fond, repartir
 * sur une base neutre »): the screens keep their plain surfaces while Jarvis's look is redefined. Kept here, not
 * deleted, until the new direction says what of it stays.
 */
export const TERRAIN = false

/** What the frame holds: the screens' signals, the layers. Wraps the screens and the tool area. */
export function ShadeFrameProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [said, setSaid] = useState<Record<string, { layer: number; s: ShadeSignals }>>({})
  const [stacked, setStacked] = useState<number[]>([])
  const top = stacked.length ? Math.max(...stacked) : 0
  const here = Object.values(said).filter((d) => d.layer === top).map((d) => d.s)
  const value: Frame = {
    layer: 0,
    declare: (owner, layer, s) =>
      setSaid((x) => {
        if (!s) {
          if (!(owner in x)) return x
          const rest = { ...x }
          delete rest[owner]
          return rest
        }
        return { ...x, [owner]: { layer, s } }
      }),
    stack: (layer, on) => setStacked((x) => (on ? [...x, layer] : x.filter((l) => l !== layer))),
    top,
    on: TERRAIN && here.length > 0,
    signals: here.length
      ? {
          activity: here.reduce((n, x) => n + x.activity, 0),
          busy: here.some((x) => x.busy),
          waiting: here.some((x) => x.waiting),
          figure: here.find((x) => x.figure)?.figure ?? '',
          depth: here.some((x) => x.depth),
          ripples: here.flatMap((x) => x.ripples ?? []),
          strength: Math.max(1, ...here.map((x) => x.strength ?? 1)),
          dark: here.some((x) => x.dark),
          strain: Math.max(0, ...here.map((x) => x.strain ?? 0)),
        }
      : null,
  }
  return <FrameCtx.Provider value={value}>{children}</FrameCtx.Provider>
}

/** A screen says what the terrain lives on while it's on display; null, nothing. */
export function useFrameShade(s: ShadeSignals | null): void {
  const frame = useContext(FrameCtx)
  useDeclare(frame, frame?.layer ?? 0, s)
}

function useDeclare(frame: Frame | null, layer: number, s: ShadeSignals | null): void {
  const owner = useId()
  const sig = s ? `${s.activity}|${s.busy}|${s.waiting}|${s.figure ?? ''}|${s.depth ? 1 : 0}|${s.dark ? 1 : 0}|${Math.round((s.strain ?? 0) * 50)}` : ''
  useEffect(() => {
    frame?.declare(owner, layer, s)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, layer])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => frame?.declare(owner, layer, null), [layer])
}

/** Whether the frame draws the terrain behind this screen: its surfaces turn to glass then. */
export function useShadeOn(): boolean {
  return useContext(FrameCtx)?.on ?? false
}

/** Whether a layer covers the page: the page steps out of sight under it (its glass would show it). */
export function useShadeCovered(): boolean {
  return (useContext(FrameCtx)?.top ?? 0) > 0
}

/** Whether a screen opened over this one hides it — the page's, or a layer's below the top. */
export function useShadeHidden(): boolean {
  const f = useContext(FrameCtx)
  return !!f && f.layer < f.top
}

/**
 * A screen opened over another: its root element, with what the screen itself lives on. Seen only
 * while on top; below another, it keeps its place out of sight.
 */
export function ShadeLayer({ signals = null, className, children, ...props }: React.ComponentProps<'div'> & { signals?: ShadeSignals | null }): React.JSX.Element {
  const frame = useContext(FrameCtx)
  const [layer] = useState(() => ++layers)
  useDeclare(frame, layer, signals)
  useEffect(() => {
    frame?.stack(layer, true)
    return () => frame?.stack(layer, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const value = frame ? { ...frame, layer } : null
  const seen = !frame || frame.top <= layer
  return (
    <FrameCtx.Provider value={value}>
      <div className={cn(className, seen ? 'visible' : 'invisible')} {...props}>
        {children}
      </div>
    </FrameCtx.Provider>
  )
}

/**
 * The frame itself: the screen and the tool area side by side, and under both, while a screen asks
 * for it, the dark (or the white) and the terrain. `aside`: the tool area's width, the figure stands
 * left of it.
 */
export function ShadeBackdrop({ aside, className, children }: { aside: number; className?: string; children: React.ReactNode }): React.JSX.Element {
  const frame = useContext(FrameCtx)
  const motif = useMotif()
  const s = frame?.signals ?? null
  return (
    <div className={cn('relative', s?.dark && 'dark text-foreground', className)}>
      {s && TERRAIN && (
        <div className="pointer-events-none absolute inset-0 bg-white dark:bg-[var(--surface-scene)]">
          <Shade activity={s.activity} busy={s.busy} waiting={s.waiting} motif={motif} clearCentre={false} figure={s.figure} depth={s.depth} aside={aside} ripples={s.ripples} strength={s.strength} strain={s.strain} />
        </div>
      )}
      {children}
    </div>
  )
}
