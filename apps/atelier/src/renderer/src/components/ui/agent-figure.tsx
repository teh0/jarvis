import { useEffect, useRef } from 'react'
import { cn } from 'cn'
import { AgentFace } from '@/components/ui/agent-face'
import { FACES } from '@/components/conversation/faces'
import { roleColor, type Role } from '@/components/conversation/roles'
import { Arm, BOX, Group, Part } from './agent-figure-rig'
import { GEAR, WORK } from './agent-figure-acts'
import { watchFigure } from './agent-figure-watch'
import './agent-figure.css'

/**
 * An agent's figure: its face (the kit's `AgentFace`) as its body, two arms out of its sides, standing on a line with
 * its shadow, in one of four states (Theo validated each move in .scratch/agents-animes/agents-anim-v3.html):
 * `idle`, breathing, looking round, a hop now and then; `work`, at its own job with its own prop (agent-figure-acts.tsx);
 * `done`, a jump of joy, confetti and a green tick; `fail`, a hop of surprise, a sag, dust and a red cross shaking its
 * « no ». The Investigator's deerstalker and pipe and the Release's aviator helmet go with it in every state. Built of
 * pieces moved by the compositor (agent-figure-rig.tsx); it moves only while on screen and the window shown, plays its
 * end a few times then rests on its last pose, and stands still under reduced motion (agent-figure.css).
 */
export type FigureState = 'idle' | 'work' | 'done' | 'fail'
export const FIGURE_STATES: readonly FigureState[] = ['idle', 'work', 'done', 'fail']

/** How long a figure plays its end before it rests, in ms, as agent-figure.css plays it: thrice a jump of 1.8 s, twice a fall of 3.4 s. */
export const FIGURE_END: Record<'done' | 'fail', number> = { done: 3 * 1800, fail: 2 * 3400 }

/** The ground's line, and the shadow under the body that shrinks as it leaves the ground. */
function Ground({ line }: { line: boolean }): React.JSX.Element {
  return (
    <>
      {line && (
        <Part>
          <path className="fig-ground" d="M8 50.5H74" />
        </Part>
      )}
      <Part name="shadow" at={[40, 50.5]}>
        <ellipse className="fig-shadow-disc" cx="40" cy="50.5" rx="16" ry="1.6" />
      </Part>
    </>
  )
}

/** Six confetti flying out of the jump: where each lands (dx, dy), how far it turns, when it leaves, its colour. */
const CONFETTI = [
  { dx: -26, dy: -20, turn: 220, delay: 0, tone: 'success' },
  { dx: 24, dy: -24, turn: -200, delay: 0.05, tone: 'screen' },
  { dx: -32, dy: -4, turn: 300, delay: 0.1, tone: 'spark' },
  { dx: 30, dy: -8, turn: -260, delay: 0.08, tone: 'pink' },
  { dx: -14, dy: -28, turn: 180, delay: 0.12, tone: 'lilac' },
  { dx: 14, dy: -30, turn: -160, delay: 0.03, tone: 'success' },
] as const

/**
 * The figure, `size` wide. `ground`: its line under it (a card leaves it out, the card's edge is enough). An agent with
 * no face drawn (an unknown type) has no figure.
 */
export function AgentFigure({
  role,
  state,
  size = BOX.width,
  ground = true,
  className,
}: {
  role: Role
  state: FigureState
  size?: number
  ground?: boolean
  className?: string
}): React.JSX.Element | null {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => (ref.current ? watchFigure(ref.current) : undefined), [])
  const face = FACES[role]
  if (!face || role === 'agent') return null
  // The face, then what it wears over it: a group of their own, so the body moves them as one.
  const head = (
    <>
      <AgentFace face={face} tint={roleColor(role)} size={40} className="fig-face" />
      {GEAR[role]}
    </>
  )
  const work = WORK[role]
  return (
    <span
      ref={ref}
      className={cn('agent-figure', className)}
      data-role={role}
      data-state={state}
      data-act={state === 'work' ? role : undefined}
      style={{ width: size, height: (size * BOX.height) / BOX.width, '--figure-tint': roleColor(role) } as React.CSSProperties}
      aria-hidden
    >
      <span className="fig-stage" style={{ zoom: size / BOX.width }}>
        {state === 'idle' && (
          <>
            <Ground line={ground} />
            <Group name="body" at={[40, 50]}>
              <Arm name="arm-l" d="M21 34Q14 39 13 46" at={[21, 34]} />
              <Arm name="arm-r" d="M59 34Q66 39 67 46" at={[59, 34]} />
              <Group name="tilt" at={[40, 50]}>
                {head}
              </Group>
            </Group>
          </>
        )}
        {state === 'work' &&
          ('scene' in work ? (
            work.scene(head)
          ) : (
            <>
              <Ground line={ground} />
              <Group name="body" at={[40, 50]}>
                {head}
              </Group>
              {work.props}
            </>
          ))}
        {state === 'done' && (
          <>
            <Ground line={ground} />
            <Group name="jump">
              <Group name="body" at={[40, 50]}>
                {head}
                <Arm name="arm-l" d="M21 32Q12 26 11 16" at={[21, 32]} />
                <Arm name="arm-r" d="M59 32Q68 26 69 16" at={[59, 32]} />
              </Group>
            </Group>
            {CONFETTI.map((c, k) => (
              <Part key={k} name="confetti" at={[39.5, 19.5]} style={{ '--dx': `${c.dx}px`, '--dy': `${c.dy}px`, '--turn': `${c.turn}deg`, animationDelay: `${c.delay}s` } as React.CSSProperties}>
                <rect data-tone={c.tone} x="38" y="18" width="3" height="3" rx="0.6" />
              </Part>
            ))}
            <Part name="ok" at={[67, 4]}>
              <path className="fig-ok-stroke" d="M62 6l3.5 3.5l7-8" />
            </Part>
          </>
        )}
        {state === 'fail' && (
          <>
            <Ground line={ground} />
            <Group name="drop">
              <Group name="body" at={[40, 50]}>
                <Arm name="arm-l" d="M21 36Q16 44 17 50" at={[21, 36]} />
                <Arm name="arm-r" d="M59 36Q64 44 63 50" at={[59, 36]} />
                <Group name="slump" at={[40, 50]}>
                  {head}
                </Group>
              </Group>
            </Group>
            <Part name="cross" at={[70, 6]}>
              <circle cx="70" cy="6" r="8" className="fig-cross-disc" />
              <path d="M66.6 2.6L73.4 9.4M73.4 2.6L66.6 9.4" className="fig-cross-mark" />
            </Part>
            <Part name="dust-l" at={[24, 50]}>
              <circle className="fig-dust" cx="24" cy="50" r="2" />
            </Part>
            <Part name="dust-r" at={[56, 50]}>
              <circle className="fig-dust" cx="56" cy="50" r="2" />
            </Part>
          </>
        )}
      </span>
    </span>
  )
}
