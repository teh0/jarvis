/**
 * A small living being, made of the Game of Life (Theo, 2026-10-15: « un petit être vivant qui
 * grandit en fonction du temps que je passe sur Jarvis »). Its cells are born and die by Conway's
 * three rules, on a grid whose edges meet (a torus), so nothing falls off. The time spent with Jarvis
 * makes it grow: each stage widens its grid and gives it one more of the game's known shapes. This
 * file holds what can be decided without a screen: the rules, the stages, the seed.
 */

/** Its record, kept by Jarvis: when it was born, and the minutes the window spent in front. */
export type CreatureLife = { born: string; minutes: number }

/** The stage reached: the first after 20 minutes, then ever slower (80, 180, 320…). */
export const stageOf = (minutes: number): number => Math.floor(Math.sqrt(Math.max(0, minutes) / 20))

/** The minutes a stage starts at. */
export const minutesOfStage = (stage: number): number => stage * stage * 20

/** The side of its grid: 12 cells at birth, 4 more each stage, 48 at most. */
export const sizeOf = (stage: number): number => Math.min(48, 12 + stage * 4)

/** The game's shapes, the simplest first: what a stage gives it, in order. Each a list of [row, col]. */
const SHAPES: [number, number][][] = [
  // blinker: blinks on the spot
  [[0, 0], [0, 1], [0, 2]],
  // toad: breathes in and out
  [[0, 1], [0, 2], [0, 3], [1, 0], [1, 1], [1, 2]],
  // glider: walks diagonally
  [[0, 1], [1, 2], [2, 0], [2, 1], [2, 2]],
  // beacon: winks
  [[0, 0], [0, 1], [1, 0], [2, 3], [3, 2], [3, 3]],
  // R-pentomino: five cells that stir for a long while
  [[0, 1], [0, 2], [1, 0], [1, 1], [2, 1]],
  // lightweight spaceship: crosses the grid
  [[0, 1], [0, 4], [1, 0], [2, 0], [2, 4], [3, 0], [3, 1], [3, 2], [3, 3]],
  // acorn: seven cells, a long life
  [[0, 1], [1, 3], [2, 0], [2, 1], [2, 4], [2, 5], [2, 6]],
]

/** A number from a text, then a small generator from it: the same birth draws the same being. */
function random(seed: string): () => number {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    h ^= h >>> 16
    return (h >>> 0) / 4294967296
  }
}

/**
 * Its body at a stage: one shape per stage reached (the first at its centre, the others around it),
 * drawn from its birth and how many times it was reborn — the same inputs, the same body.
 */
export function seedOf(stage: number, born: string, rebirth = 0): Uint8Array {
  const n = sizeOf(stage)
  const grid = new Uint8Array(n * n)
  const draw = random(`${born}:${rebirth}`)
  for (let i = 0; i <= stage; i++) {
    const shape = SHAPES[i % SHAPES.length]
    const at = i === 0 ? [Math.floor(n / 2) - 1, Math.floor(n / 2) - 1] : [Math.floor(draw() * n), Math.floor(draw() * n)]
    for (const [r, c] of shape) grid[((at[0] + r) % n) * n + ((at[1] + c) % n)] = 1
  }
  return grid
}

/** One generation: a living cell with 2 or 3 living neighbours lives; an empty one with 3 is born. */
export function step(grid: Uint8Array, n: number): Uint8Array {
  const next = new Uint8Array(n * n)
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      let around = 0
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) if (dr || dc) around += grid[((r + dr + n) % n) * n + ((c + dc + n) % n)]
      const alive = grid[r * n + c] === 1
      next[r * n + c] = around === 3 || (alive && around === 2) ? 1 : 0
    }
  return next
}

export const population = (grid: Uint8Array): number => grid.reduce((a, b) => a + b, 0)

/** Whether it stopped living: empty, or the same as two generations ago (still, or a mere blink). */
export const settled = (grid: Uint8Array, twoAgo: Uint8Array | null): boolean =>
  population(grid) === 0 || (twoAgo !== null && twoAgo.length === grid.length && grid.every((x, i) => x === twoAgo[i]))
