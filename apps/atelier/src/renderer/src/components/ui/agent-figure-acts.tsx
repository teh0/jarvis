import type { Role } from '@/components/conversation/roles'
import './agent-figure-acts.css'

/**
 * What differs from one agent's figure to another's (ui/agent-figure.tsx): the gear it wears in every state, and its
 * work — the prop it works with and the arms it works with, drawn after its body (over it, as the Implementer's laptop
 * hides his mouth) in the figure's box. Their looks and moves are in agent-figure-acts.css, the work's under the figure's `data-act`.
 */

/** An arm: a stroke out of the body's side at `at`, turning round that point as its state moves it. */
export function Arm({ name, d, at }: { name: string; d: string; at: readonly [number, number] }): React.JSX.Element {
  return (
    <g className={`fig-${name}`} style={{ transformOrigin: `${at[0]}px ${at[1]}px` }}>
      <path className="fig-limb" d={d} />
    </g>
  )
}

/** A stroke of an arm whose path itself moves (agent-figure.css changes its `d`): it reaches, carries, pulls. */
const Reach = ({ name, d }: { name: string; d: string }): React.JSX.Element => <path className={`fig-limb fig-${name}`} d={d} />

/** The gear a role wears in every state, over its face: the Investigator's deerstalker and pipe, the Release's helmet. */
export const GEAR: Partial<Record<Role, React.ReactNode>> = {
  investigator: (
    <>
      <g className="fig-hat">
        <path d="M21 13.5Q22 3 40 2.4Q58 3 59 13.5Z" className="fig-tweed" />
        <path d="M24 9.5Q40 6.6 56 9.5M27 5.6Q40 3.6 53 5.6" className="fig-tweed-line" />
        <path d="M19 13.5Q30 11.6 40 12Q50 11.6 61 13.5Q62 16 58 15.6Q40 14.4 22 15.6Q18 16 19 13.5Z" className="fig-brim" />
        <path d="M38 2.6q2-2.4 4 0" className="fig-bow" />
      </g>
      <g className="fig-pipe">
        <path d="M37.6 36.4Q30 40.6 22 41" className="fig-stem" />
        <path d="M14.6 37.4h7.6v5q0 3.8-3.8 3.8q-3.8 0-3.8-3.8z" className="fig-bowl" />
        <path d="M15.2 38.6h6.4" className="fig-ash" />
        <g className="fig-puff">
          <circle cx="18" cy="33.4" r="1.6" />
          <circle cx="16.4" cy="28.6" r="2.1" />
          <circle cx="18.6" cy="23.6" r="2.6" />
        </g>
      </g>
    </>
  ),
  release: (
    <g className="fig-aviator">
      <path d="M20.4 18Q20 4.6 40 4Q60 4.6 59.6 18Q56 12.4 40 12Q24 12.4 20.4 18Z" className="fig-leather" />
      <path d="M40 4.2V12" className="fig-seam" />
      <path d="M19.4 15q-2.6 6 0 12l2.2-1q-1.6-5 0-10zM60.6 15q2.6 6 0 12l-2.2-1q1.6-5 0-10z" className="fig-flap" />
      <path d="M22 13.6H58" className="fig-strap" />
      <circle cx="33" cy="13.6" r="4" className="fig-goggle" />
      <circle cx="47" cy="13.6" r="4" className="fig-goggle" />
      <circle cx="33" cy="13.6" r="2.7" className="fig-goggle-glass" />
      <circle cx="47" cy="13.6" r="2.7" className="fig-goggle-glass" />
      <path d="M31.6 12.4l1.2-1M45.6 12.4l1.2-1" className="fig-glint" />
    </g>
  ),
}

/** A tick drawn in three strokes on the Demo's checklist, the n-th box's. */
const check = (y: number): string => `M28.5 ${y}l1.1 1.1l2.3-2.6`

/**
 * Each role at work: `props`, what it holds and its arms, drawn after its body standing on the ground; or `scene`, the
 * whole figure built round its face (`head`) when it leaves the ground (the Release riding its rocket).
 */
export const WORK: Record<Exclude<Role, 'agent'>, { props: React.ReactNode } | { scene: (head: React.ReactNode) => React.ReactNode }> = {
  // He reads an open book, a magnifier wandering over its lines, a page turning, an idea lighting up.
  researcher: {
    props: (
      <>
        <g className="fig-book">
          <path d="M40 37Q33 34.6 24.5 36V50Q33 48.6 40 50.5Z" className="fig-page" />
          <path d="M40 37Q47 34.6 55.5 36V50Q47 48.6 40 50.5Z" className="fig-page" />
          <path d="M27.5 39.5h9M27.5 42.5h8M27.5 45.5h9M43.5 39.5h9M43.5 42.5h7M43.5 45.5h9" className="fig-print" />
          <path d="M40 37Q47 34.6 55.5 36V50Q47 48.6 40 50.5Z" className="fig-page fig-flip" />
        </g>
        <path className="fig-limb" d="M21 37Q19 44 25 47" />
        <Reach name="magnifier-arm" d="M59 36Q60 44 50 43" />
        <g className="fig-magnifier">
          <path d="M3 3L7 7" className="fig-handle" />
          <circle r="4.4" className="fig-lens-ring" />
          <circle r="3.4" className="fig-lens-glass" />
        </g>
        <g className="fig-idea">
          <circle cx="66" cy="8" r="3.4" className="fig-bulb" />
          <path d="M64.8 11.6h2.4" className="fig-bulb-base" />
        </g>
      </>
    ),
  },
  // She draws the plan's steps on an easel, one after the other, steps back to look, then wipes it.
  planner: {
    props: (
      <>
        <g className="fig-easel">
          <path d="M66 42L63 50.5M76 42L79 50.5" className="fig-leg" />
          <rect x="60" y="14" width="22" height="28" rx="1.5" className="fig-slate" />
          <path d="M63 22h6" className="fig-step fig-step-1" />
          <path d="M68 29h6" className="fig-step fig-step-2" />
          <path d="M73 36h6" className="fig-step fig-step-3" />
        </g>
        <path className="fig-limb" d="M21 36Q15 41 16 47" />
        <Reach name="marker-arm" d="M59 34Q64 30 63 22" />
        <g className="fig-marker">
          <path d="M0 0L3-3" className="fig-marker-tip" />
        </g>
      </>
    ),
  },
  // He winds his hammer up and strikes the wall, sparks fly, the wall squashes and a new brick drops on top.
  builder: {
    props: (
      <>
        <g className="fig-wall">
          <rect x="62" y="44" width="14" height="6.4" rx="1" className="fig-brick" />
          <rect x="62" y="37.4" width="14" height="6.4" rx="1" className="fig-brick" />
          <rect x="62" y="30.8" width="14" height="6.4" rx="1" className="fig-brick fig-brick-new" />
        </g>
        <path className="fig-limb" d="M21 36Q15 41 16 47" />
        <g className="fig-hammer">
          <path className="fig-limb" d="M59 35Q64 31 68 30" />
          <path d="M68 30L74 22" className="fig-handle" />
          <rect x="70.5" y="17.5" width="9" height="5" rx="1" transform="rotate(-36 75 20)" className="fig-hammer-head" />
        </g>
        <g className="fig-sparks">
          <path d="M66 28l-3-3M70 27l0-4M74 28l3-3" />
        </g>
      </>
    ),
  },
  // Behind his laptop, its lid up to two thirds of his face: he types in bursts, the screen's light flickering on him.
  implementer: {
    props: (
      <>
        <ellipse cx="40" cy="33" rx="13" ry="5" className="fig-screen-light" />
        <Arm name="type-l" d="M21 36Q19 43 25 46" at={[21, 36]} />
        <Arm name="type-r" d="M59 36Q61 43 55 46" at={[59, 36]} />
        <path d="M23.5 34.5H56.5L55 50H25Z" className="fig-lid" />
        <path d="M20 50H60" className="fig-laptop-base" />
        <path d="M37 40l2.2 1.6l-2.2 1.6M40.6 44h3" className="fig-prompt" />
        <g className="fig-glyphs">
          <text x="62" y="24" fontSize={7} fontWeight={600}>{'{}'}</text>
          <text x="10" y="22" fontSize={7} fontWeight={600}>;</text>
          <text x="64" y="12" fontSize={7} fontWeight={600}>{'</>'}</text>
          <text x="8" y="8" fontSize={7} fontWeight={600}>{'=>'}</text>
        </g>
      </>
    ),
  },
  // His spyglass's eyepiece on his own right eye, its lens showing that eye magnified: he sweeps, blinks, widens, ticks.
  reviewer: {
    props: (
      <>
        <g className="fig-spyglass">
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
          <g className="fig-eye">
            <circle cx="70.5" cy="17.4" r="4" className="fig-eye-glow" />
            <circle cx="70.5" cy="17.4" r="3.1" className="fig-eye-dot" />
          </g>
          <path d="M66.6 13.8a5.4 5.4 0 0 1 4-2" className="fig-shine" />
        </g>
        <path className="fig-limb" d="M59 36Q65 33 58 24" />
        <Arm name="hip" d="M21 36Q14 40 17 46" at={[21, 36]} />
        <path className="fig-tick" d="M8 10l3.5 3.5l7-8" />
      </>
    ),
  },
  // Pipe in mouth, he thinks, tapping his chin; then it clicks: a « ! » and his hat jumps.
  investigator: {
    props: (
      <>
        <text x="62" y="10" fontSize={11} fontWeight={800} className="fig-bang">
          !
        </text>
        <Arm name="chin" d="M21 36Q16 42 24 44" at={[21, 36]} />
        <Arm name="rest" d="M59 36Q66 40 65 46" at={[59, 36]} />
      </>
    ),
  },
  // It holds its checklist up, reaches with its pencil and ticks a box, then looks up as if re-reading the work done.
  demo: {
    props: (
      <>
        <g className="fig-board">
          <rect x="25" y="33" width="26" height="17" rx="2" className="fig-clipboard" />
          {[35.6, 40.4, 45.2].map((y) => (
            <rect key={y} x="28" y={y} width="3.2" height="3.2" rx="0.6" className="fig-box" />
          ))}
          <path d="M33.5 37.2h14M33.5 42h11M33.5 46.8h13" className="fig-line" />
          <path d={check(37.3)} className="fig-check fig-check-1" />
          <path d={check(42.1)} className="fig-check fig-check-2" />
          <path d={check(46.9)} className="fig-check fig-check-3" />
        </g>
        <path className="fig-limb" d="M21 37Q20 44 26 47" />
        <Reach name="pencil-arm" d="M59 36Q64 42 62 47" />
        <g className="fig-pencil">
          <path d="M0 0L5-5" className="fig-pencil-body" />
          <path d="M0 0l1-2.2l1.2 1.2z" className="fig-nib" />
        </g>
      </>
    ),
  },
  // It lifts a block, carries it over and lays it on the growing pillar, then pats it.
  'foundation-updater': {
    props: (
      <>
        <g className="fig-pillar">
          <rect x="63" y="44" width="12" height="6.4" rx="1" className="fig-block" />
          <rect x="63" y="37.4" width="12" height="6.4" rx="1" className="fig-block" />
        </g>
        <path className="fig-limb" d="M21 36Q15 41 16 47" />
        <Reach name="lift-arm" d="M59 35Q64 28 66 24" />
        <g className="fig-carry">
          <rect x="-6" y="-3.2" width="12" height="6.4" rx="1" className="fig-block" />
        </g>
        <g className="fig-pat">
          <path d="M66 32l2-2" />
        </g>
      </>
    ),
  },
  // He rides his rocket like a rodeo: flames roaring, speed lines streaming past, one hand holding on, the other swinging.
  release: {
    scene: (head) => (
      <>
        <ellipse className="fig-shadow" cx="40" cy="54" rx="22" ry="1.4" />
        <g className="fig-speed">
          <path d="M60 8H74M66 20H82M58 40H70M70 30H84M62 48H76" />
        </g>
        <g className="fig-stars">
          <circle cx="78" cy="14" r="0.9" />
          <circle cx="70" cy="44" r="0.7" />
          <circle cx="82" cy="36" r="0.8" />
        </g>
        <g className="fig-flight">
          <g>
            <path d="M8 48.6Q-2 50.6-6 51Q-2 51.4 8 53.4Z" className="fig-flame-out" />
            <path d="M8 49.6Q2 50.8-1 51Q2 51.2 8 52.4Z" className="fig-flame-in" />
          </g>
          <path d="M8 46.6H62Q76 47.4 80 51Q76 54.6 62 55.4H8Z" className="fig-rocket" />
          <path d="M8 46.6L2 43V59L8 55.4Z" className="fig-fin" />
          <path d="M60 46.8V55.2" className="fig-rocket-band" />
          <circle cx="68" cy="51" r="1.8" className="fig-porthole" />
          <path className="fig-limb" d="M21 36Q16 44 24 47.4" />
          <g className="fig-body">{head}</g>
          <Arm name="wave" d="M59 34Q66 26 64 16" at={[59, 34]} />
        </g>
      </>
    ),
  },
}
