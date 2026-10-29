import type { Role } from '@/components/conversation/roles'
import { Arm, Group, Part, Reach } from './agent-figure-rig'
import { JarvisTile } from './jarvis-mark'
import './agent-figure-acts.css'

/**
 * What differs from one agent's figure to another's (ui/agent-figure.tsx): the gear it wears in every state, and its
 * work — the prop it works with and the arms it works with, laid after its body (over it, as the Implementer's laptop
 * hides his mouth) in the figure's box. Their looks and moves are in agent-figure-acts.css, the work's under the
 * figure's `data-act`; each piece that moves is a piece of its own (agent-figure-rig.tsx).
 */

/** The gear a role wears in every state, over its face: the Investigator's deerstalker and smoking pipe, the Release's helmet. */
export const GEAR: Partial<Record<Role, React.ReactNode>> = {
  investigator: (
    <>
      <Part name="hat" at={[0, 0]}>
        <path d="M21 13.5Q22 3 40 2.4Q58 3 59 13.5Z" className="fig-tweed" />
        <path d="M24 9.5Q40 6.6 56 9.5M27 5.6Q40 3.6 53 5.6" className="fig-tweed-line" />
        <path d="M19 13.5Q30 11.6 40 12Q50 11.6 61 13.5Q62 16 58 15.6Q40 14.4 22 15.6Q18 16 19 13.5Z" className="fig-brim" />
        <path d="M38 2.6q2-2.4 4 0" className="fig-bow" />
      </Part>
      <Part name="pipe">
        <path d="M37.6 36.4Q30 40.6 22 41" className="fig-stem" />
        <path d="M14.6 37.4h7.6v5q0 3.8-3.8 3.8q-3.8 0-3.8-3.8z" className="fig-bowl" />
        <path d="M15.2 38.6h6.4" className="fig-ash" />
      </Part>
      {/* The ember glowing brighter now and then: a lighter stroke over the ash, fading in and out. */}
      <Part name="ember">
        <path d="M15.2 38.6h6.4" className="fig-ember-glow" />
      </Part>
      {[
        [18, 33.4, 1.6],
        [16.4, 28.6, 2.1],
        [18.6, 23.6, 2.6],
      ].map(([cx, cy, r], k) => (
        <Part key={k} name="puff" at={[0, 0]} style={{ animationDelay: `${k * 1.2}s` }}>
          <circle className="fig-smoke" cx={cx} cy={cy} r={r} />
        </Part>
      ))}
    </>
  ),
  release: (
    <Part name="aviator">
      <path d="M20.4 18Q20 4.6 40 4Q60 4.6 59.6 18Q56 12.4 40 12Q24 12.4 20.4 18Z" className="fig-leather" />
      <path d="M40 4.2V12" className="fig-seam" />
      <path d="M19.4 15q-2.6 6 0 12l2.2-1q-1.6-5 0-10zM60.6 15q2.6 6 0 12l-2.2-1q1.6-5 0-10z" className="fig-flap" />
      <path d="M22 13.6H58" className="fig-strap" />
      <circle cx="33" cy="13.6" r="4" className="fig-goggle" />
      <circle cx="47" cy="13.6" r="4" className="fig-goggle" />
      <circle cx="33" cy="13.6" r="2.7" className="fig-goggle-glass" />
      <circle cx="47" cy="13.6" r="2.7" className="fig-goggle-glass" />
      <path d="M31.6 12.4l1.2-1M45.6 12.4l1.2-1" className="fig-glint" />
    </Part>
  ),
}

/** A tick on the Demo's checklist, its box's at `y`. */
const check = (y: number): string => `M28.5 ${y}l1.1 1.1l2.3-2.6`

/**
 * Each role at work: `props`, what it holds and its arms, laid after its body standing on the ground; or `scene`, the
 * whole figure built round its face (`head`) when it leaves the ground (the Release riding its rocket).
 */
export const WORK: Record<Exclude<Role, 'agent'>, { props: React.ReactNode } | { scene: (head: React.ReactNode) => React.ReactNode }> = {
  // He reads an open book, a magnifier wandering over its lines, a page turning, an idea lighting up.
  researcher: {
    props: (
      <>
        <Part>
          <path d="M40 37Q33 34.6 24.5 36V50Q33 48.6 40 50.5Z" className="fig-page" />
          <path d="M40 37Q47 34.6 55.5 36V50Q47 48.6 40 50.5Z" className="fig-page" />
          <path d="M27.5 39.5h9M27.5 42.5h8M27.5 45.5h9M43.5 39.5h9M43.5 42.5h7M43.5 45.5h9" className="fig-print" />
        </Part>
        <Part name="flip" at={[40, 43]}>
          <path d="M40 37Q47 34.6 55.5 36V50Q47 48.6 40 50.5Z" className="fig-page" />
        </Part>
        <Arm d="M21 37Q19 44 25 47" at={[21, 37]} />
        <Reach name="magnifier-arm" d="M59 36Q60 44 50 43" />
        <Part name="magnifier" at={[0, 0]}>
          <path d="M3 3L7 7" className="fig-handle" />
          <circle r="4.4" className="fig-lens-ring" />
          <circle r="3.4" className="fig-lens-glass" />
        </Part>
        <Part name="idea" at={[66, 10]}>
          <circle cx="66" cy="8" r="3.4" className="fig-bulb" />
          <path d="M64.8 11.6h2.4" className="fig-bulb-base" />
        </Part>
      </>
    ),
  },
  // She draws the plan's steps on an easel, one after the other, steps back to look, then wipes it.
  planner: {
    props: (
      <>
        <Part>
          <path d="M66 42L63 50.5M76 42L79 50.5" className="fig-leg" />
          <rect x="60" y="14" width="22" height="28" rx="1.5" className="fig-slate" />
          <path d="M63 22h6" className="fig-step fig-step-1" />
          <path d="M68 29h6" className="fig-step fig-step-2" />
          <path d="M73 36h6" className="fig-step fig-step-3" />
        </Part>
        <Arm d="M21 36Q15 41 16 47" at={[21, 36]} />
        <Reach name="marker-arm" d="M59 34Q64 30 63 22" />
        <Part name="marker" at={[0, 0]}>
          <path d="M0 0L3-3" className="fig-marker-tip" />
        </Part>
      </>
    ),
  },
  // He winds his hammer up and strikes the wall, sparks fly, the wall squashes and a new brick drops on top.
  builder: {
    props: (
      <>
        <Group name="wall" at={[69, 50.5]}>
          <Part>
            <rect x="62" y="44" width="14" height="6.4" rx="1" className="fig-brick" />
            <rect x="62" y="37.4" width="14" height="6.4" rx="1" className="fig-brick" />
          </Part>
          <Part name="brick-new">
            <rect x="62" y="30.8" width="14" height="6.4" rx="1" className="fig-brick" />
          </Part>
        </Group>
        <Arm d="M21 36Q15 41 16 47" at={[21, 36]} />
        <Part name="hammer" at={[59, 35]}>
          <path className="fig-limb" d="M59 35Q64 31 68 30" />
          <path d="M68 30L74 22" className="fig-handle" />
          <rect x="70.5" y="17.5" width="9" height="5" rx="1" transform="rotate(-36 75 20)" className="fig-hammer-head" />
        </Part>
        <Part name="sparks" at={[70, 30]}>
          <path d="M66 28l-3-3M70 27l0-4M74 28l3-3" className="fig-spark" />
        </Part>
      </>
    ),
  },
  // Behind his laptop, its lid up to two thirds of his face, Jarvis's colours as its logo: he types in bursts, the
  // screen's light flickering on him.
  implementer: {
    props: (
      <>
        <Part name="screen-light">
          <ellipse cx="40" cy="33" rx="13" ry="5" className="fig-screen-glow" />
        </Part>
        <Arm name="type-l" d="M21 36Q19 43 25 46" at={[21, 36]} />
        <Arm name="type-r" d="M59 36Q61 43 55 46" at={[59, 36]} />
        <Part>
          <path d="M23.5 34.5H56.5L55 50H25Z" className="fig-lid" />
          <path d="M20 50H60" className="fig-laptop-base" />
          {/* Jarvis's own colours on the back of the lid, his laptop's logo (Theo, 2026-10-29). */}
          <JarvisTile x={36.6} y={38.6} size={6.8} />
        </Part>
        {(
          [
            [62, 24, '{}', 0],
            [10, 22, ';', 0.9],
            [64, 12, '</>', 2.9],
            [8, 8, '=>', 3.3],
          ] as const
        ).map(([x, y, glyph, delay]) => (
          <Part key={glyph} name="glyph" at={[0, 0]} style={{ animationDelay: `${delay}s` }}>
            <text x={x} y={y} fontSize={7} fontWeight={600} className="fig-glyph-text">
              {glyph}
            </text>
          </Part>
        ))}
      </>
    ),
  },
  // His spyglass's eyepiece on his own right eye, its lens showing that eye magnified: he sweeps, blinks, widens, ticks.
  reviewer: {
    props: (
      <>
        <Group name="spyglass" at={[45.8, 28.3]}>
          <Part>
            <g transform="translate(45.8 28.3) rotate(-24)">
              <rect x="-1" y="-2.6" width="7" height="5.2" rx="1" className="fig-tube fig-tube-1" />
              <rect x="5.5" y="-3.3" width="7.5" height="6.6" rx="1" className="fig-tube" />
              <rect x="12.5" y="-4.1" width="8.5" height="8.2" rx="1" className="fig-tube fig-tube-3" />
              <path d="M5.5-3.3v6.6M12.5-4.1v8.2" className="fig-tube-band" />
              <path d="M21-4.6L25-6.2V6.2L21 4.6Z" className="fig-hood" />
            </g>
            <circle cx="45.8" cy="28.3" r="3.4" className="fig-eyepiece" />
            <circle cx="70.5" cy="17.4" r="8.2" className="fig-lens" />
            <circle cx="70.5" cy="17.4" r="6.6" className="fig-glass" />
          </Part>
          <Part name="eye" at={[70.5, 17.4]}>
            <circle cx="70.5" cy="17.4" r="4" className="fig-eye-glow" />
            <circle cx="70.5" cy="17.4" r="3.1" className="fig-eye-dot" />
          </Part>
          <Part>
            <path d="M66.6 13.8a5.4 5.4 0 0 1 4-2" className="fig-shine" />
          </Part>
        </Group>
        <Arm d="M59 36Q65 33 58 24" at={[59, 36]} />
        <Arm d="M21 36Q14 40 17 46" at={[21, 36]} />
        <Part name="tick" at={[0, 0]}>
          <path className="fig-tick-stroke" d="M8 10l3.5 3.5l7-8" />
        </Part>
      </>
    ),
  },
  // Pipe in mouth, he thinks, tapping his chin; then it clicks: a « ! » and his hat jumps.
  investigator: {
    props: (
      <>
        <Part name="bang" at={[64, 6]}>
          <text x="62" y="10" fontSize={11} fontWeight={800} className="fig-bang-text">
            !
          </text>
        </Part>
        <Arm name="chin" d="M21 36Q16 42 24 44" at={[21, 36]} />
        <Arm name="rest" d="M59 36Q66 40 65 46" at={[59, 36]} />
      </>
    ),
  },
  // It holds its checklist up, reaches with its pencil and ticks a box, then looks up as if re-reading the work done.
  demo: {
    props: (
      <>
        <Part name="board" at={[38, 50]}>
          <rect x="25" y="33" width="26" height="17" rx="2" className="fig-clipboard" />
          {[35.6, 40.4, 45.2].map((y) => (
            <rect key={y} x="28" y={y} width="3.2" height="3.2" rx="0.6" className="fig-box" />
          ))}
          <path d="M33.5 37.2h14M33.5 42h11M33.5 46.8h13" className="fig-line" />
          <path d={check(37.3)} className="fig-check fig-check-1" />
          <path d={check(42.1)} className="fig-check fig-check-2" />
          <path d={check(46.9)} className="fig-check" />
        </Part>
        <Arm d="M21 37Q20 44 26 47" at={[21, 37]} />
        <Reach name="pencil-arm" d="M59 36Q64 42 62 47" />
        <Part name="pencil" at={[0, 0]}>
          <path d="M0 0L5-5" className="fig-pencil-body" />
          <path d="M0 0l1-2.2l1.2 1.2z" className="fig-nib" />
        </Part>
      </>
    ),
  },
  // It lifts a block, carries it over and lays it on the growing pillar, then pats it.
  'foundation-updater': {
    props: (
      <>
        <Part>
          <rect x="63" y="44" width="12" height="6.4" rx="1" className="fig-block" />
          <rect x="63" y="37.4" width="12" height="6.4" rx="1" className="fig-block" />
        </Part>
        <Arm d="M21 36Q15 41 16 47" at={[21, 36]} />
        <Reach name="lift-arm" d="M59 35Q64 28 66 24" />
        <Part name="carry" at={[0, 0]}>
          <rect x="-6" y="-3.2" width="12" height="6.4" rx="1" className="fig-block" />
        </Part>
        <Part name="pat">
          <path d="M66 32l2-2" className="fig-pat-stroke" />
        </Part>
      </>
    ),
  },
  // He rides his rocket like a rodeo: flames roaring, speed lines streaming past, one hand holding on, the other swinging.
  release: {
    scene: (head) => (
      <>
        <Part name="shadow" at={[40, 50.5]}>
          <ellipse className="fig-shadow-disc" cx="40" cy="54" rx="22" ry="1.4" />
        </Part>
        <Part name="speed">
          <path d="M60 8H74M66 20H82M58 40H70M70 30H84M62 48H76" className="fig-speed-lines" />
        </Part>
        {(
          [
            [78, 14, 0.9, 0],
            [70, 44, 0.7, 0.5],
            [82, 36, 0.8, 1],
          ] as const
        ).map(([cx, cy, r, delay]) => (
          <Part key={cx} name="star" style={{ animationDelay: `${delay}s` }}>
            <circle cx={cx} cy={cy} r={r} className="fig-star-dot" />
          </Part>
        ))}
        <Group name="flight" at={[0, 0]}>
          <Part name="flame-out" at={[8, 51]}>
            <path d="M8 48.6Q-2 50.6-6 51Q-2 51.4 8 53.4Z" className="fig-flame-outer" />
          </Part>
          <Part name="flame-in" at={[8, 51]}>
            <path d="M8 49.6Q2 50.8-1 51Q2 51.2 8 52.4Z" className="fig-flame-inner" />
          </Part>
          <Part>
            <path d="M8 46.6H62Q76 47.4 80 51Q76 54.6 62 55.4H8Z" className="fig-rocket" />
            <path d="M8 46.6L2 43V59L8 55.4Z" className="fig-fin" />
            <path d="M60 46.8V55.2" className="fig-rocket-band" />
            <circle cx="68" cy="51" r="1.8" className="fig-porthole" />
            <path className="fig-limb" d="M21 36Q16 44 24 47.4" />
          </Part>
          <Group name="body" at={[40, 47]}>
            {head}
          </Group>
          <Arm name="wave" d="M59 34Q66 26 64 16" at={[59, 34]} />
        </Group>
      </>
    ),
  },
}
