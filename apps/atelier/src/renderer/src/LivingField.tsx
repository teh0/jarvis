import { useEffect, useRef } from "react";

/**
 * Jarvis as living tissue (Theo, 2026-10-16: « une DA organique sous forme de cellules qui réagissent,
 * comme si Jarvis était vivant »), an experiment behind the setup screen: square cells in shades from
 * black to white. At rest they breathe, barely lit; each thing Jarvis does seeds a few living cells
 * that play the Game of Life for a few generations, then die out (rings of light looped too much: Theo);
 * waiting on the person, they calm to a slow pulse; at each new phase they gather into one of the
 * Game of Life's shapes, then let it go.
 */

const CELL = 14;
const GAP = 2;

/** The Game of Life's shapes, one per phase, drawn large when a phase begins. */
const SHAPES: [number, number][][] = [
  [
    [0, 0],
    [0, 1],
    [0, 2],
  ], // blinker
  [
    [0, 1],
    [0, 2],
    [0, 3],
    [1, 0],
    [1, 1],
    [1, 2],
  ], // toad
  [
    [0, 1],
    [1, 2],
    [2, 0],
    [2, 1],
    [2, 2],
  ], // glider
  [
    [0, 0],
    [0, 1],
    [1, 0],
    [2, 3],
    [3, 2],
    [3, 3],
  ], // beacon
  [
    [0, 1],
    [0, 2],
    [1, 0],
    [1, 1],
    [2, 1],
  ], // R-pentomino
  [
    [0, 1],
    [0, 4],
    [1, 0],
    [2, 0],
    [2, 4],
    [3, 0],
    [3, 1],
    [3, 2],
    [3, 3],
  ], // lightweight spaceship
  [
    [0, 1],
    [1, 3],
    [2, 0],
    [2, 1],
    [2, 4],
    [2, 5],
    [2, 6],
  ], // acorn
  [
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
  ], // block: at rest
];

/** How many generations a seed lives, and how fast they pass. */
const LIFETIME = 16;
const GENERATION_MS = 140;

export default function LivingField({
  activity,
  busy,
  waiting,
  phase,
}: {
  /** grows by one for each thing Jarvis does: each step sends a wave */
  activity: number;
  busy: boolean;
  /** a question waits on the person */
  waiting: boolean;
  /** the phase's index: a change draws its shape */
  phase: number;
}): React.JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);
  const state = useRef({
    busy,
    waiting,
    seeds: 0,
    shape: null as { index: number; at: number } | null,
  });
  state.current.busy = busy;
  state.current.waiting = waiting;

  // Each thing done: a seed of life somewhere in the tissue.
  const lastActivity = useRef(activity);
  useEffect(() => {
    if (activity === lastActivity.current) return;
    lastActivity.current = activity;
    state.current.seeds++;
  }, [activity]);

  // A new phase: its shape gathers, then dissolves.
  const lastPhase = useRef(phase);
  useEffect(() => {
    if (phase === lastPhase.current || phase < 0) return;
    lastPhase.current = phase;
    state.current.shape = {
      index: phase % SHAPES.length,
      at: performance.now(),
    };
  }, [phase]);

  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g) return;
    let frame = 0;
    let cols = 0;
    let rows = 0;
    let level = new Float32Array(0);
    // The living cells: how many generations each has left, 0 for dead.
    let life = new Uint8Array(0);
    let lastGeneration = 0;
    const fit = (): void => {
      const ratio = window.devicePixelRatio || 1;
      canvas.width = canvas.clientWidth * ratio;
      canvas.height = canvas.clientHeight * ratio;
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      cols = Math.ceil(canvas.clientWidth / CELL);
      rows = Math.ceil(canvas.clientHeight / CELL);
      level = new Float32Array(cols * rows);
      life = new Uint8Array(cols * rows);
    };
    // A seed: a random cluster, away from the words at the centre.
    const seed = (): void => {
      let c0 = 0;
      let r0 = 0;
      for (let tries = 0; tries < 8; tries++) {
        c0 = Math.floor(Math.random() * (cols - 6));
        r0 = Math.floor(Math.random() * (rows - 6));
        if (
          Math.hypot(
            (c0 + 3 - cols / 2) / (cols / 2),
            (r0 + 3 - rows / 2) / (rows / 2),
          ) > 0.55
        )
          break;
      }
      for (let r = 0; r < 5; r++)
        for (let c = 0; c < 5; c++)
          if (Math.random() < 0.45) life[(r0 + r) * cols + c0 + c] = LIFETIME;
    };
    // One generation: Conway's rules; a newborn takes its parents' remaining time, minus one.
    const step = (): void => {
      const next = new Uint8Array(cols * rows);
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          let n = 0;
          let oldest = 0;
          for (let dr = -1; dr <= 1; dr++)
            for (let dc = -1; dc <= 1; dc++) {
              if (!dr && !dc) continue;
              const rr = r + dr;
              const cc = c + dc;
              if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) continue;
              const v = life[rr * cols + cc];
              if (v) {
                n++;
                if (v > oldest) oldest = v;
              }
            }
          const i = r * cols + c;
          if (life[i] && (n === 2 || n === 3)) next[i] = life[i] - 1;
          else if (!life[i] && n === 3) next[i] = oldest - 1;
        }
      life = next;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(canvas);

    const draw = (now: number): void => {
      const s = state.current;
      const t = now / 1000;
      // How alive the tissue is: working, waiting, or at rest.
      const energy = s.busy ? 1 : s.waiting ? 0.35 : 0.55;
      // The shape of the phase, centred, each of its cells a block of the tissue.
      let mask: Set<number> | null = null;
      let shapeStrength = 0;
      if (s.shape) {
        const age = (now - s.shape.at) / 1000;
        if (age > 4) s.shape = null;
        else {
          // Gathers in a second, holds, dissolves by four.
          shapeStrength =
            age < 1 ? age : age < 2.6 ? 1 : Math.max(0, 1 - (age - 2.6) / 1.4);
          const shape = SHAPES[s.shape.index];
          const w = Math.max(...shape.map((p) => p[1])) + 1;
          const h = Math.max(...shape.map((p) => p[0])) + 1;
          const block = Math.max(
            2,
            Math.floor(Math.min(cols / (w + 4), rows / (h + 4))),
          );
          const left = Math.floor((cols - w * block) / 2);
          const top = Math.floor((rows - h * block) / 2);
          mask = new Set();
          for (const [r, c] of shape)
            for (let dr = 0; dr < block - 1; dr++)
              for (let dc = 0; dc < block - 1; dc++)
                mask.add((top + r * block + dr) * cols + left + c * block + dc);
        }
      }
      for (; s.seeds > 0; s.seeds--) seed();
      if (now - lastGeneration > GENERATION_MS) {
        lastGeneration = now;
        step();
      }

      g.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          const x = c * CELL;
          const y = r * CELL;
          // Breathing: two slow waves of light crossing, a little noise of its own per cell.
          const breath =
            0.5 +
            0.5 *
              Math.sin(
                t * (s.waiting ? 0.7 : 1.1) +
                  c * 0.18 +
                  Math.sin(r * 0.21 + t * 0.4) * 2,
              );
          let target =
            0.03 +
            0.05 * breath * energy +
            0.03 * Math.sin(i * 12.9898 + t * 2.3) * energy;
          // What Jarvis does, alive: brighter while young, fading as its generations run out.
          if (life[i]) target += 0.15 + 0.35 * (life[i] / LIFETIME);
          // The words live at the centre: the tissue keeps quiet behind them, to be read.
          const dx = (x - canvas.clientWidth / 2) / 380;
          const dy = (y - canvas.clientHeight / 2) / 170;
          target *= Math.min(1, 0.25 + 0.75 * Math.hypot(dx, dy));
          if (mask?.has(i)) target = Math.max(target, 0.9 * shapeStrength);
          // Each cell moves toward its light, never jumps: the tissue's slowness.
          level[i] += (target - level[i]) * 0.12;
          const v = Math.min(1, Math.max(0, level[i]));
          if (v < 0.02) continue;
          const shade = Math.round(255 * v);
          g.fillStyle = `rgb(${shade},${shade},${shade})`;
          g.fillRect(x + GAP / 2, y + GAP / 2, CELL - GAP, CELL - GAP);
        }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
