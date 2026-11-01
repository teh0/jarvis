// Jarvis in person over the window where he asks you something: he climbs up from behind it and reads it with you.
import { useEffect, useId, useRef } from 'react'
import { JarvisMark } from '@/components/ui/jarvis-mark'
import { watchFigure } from '@/components/ui/agent-figure-watch'
import './peek.css'

/** The arm's stroke, in its box of 110 × 180 laid at the card's top left: from behind the card's top corner, out along its side, back onto its edge. */
const LIMB = 'M100 30 Q12 26 14 92 Q16 128 50 134'

/**
 * One side's arm and hand, in two drawings so the card can sit between them: the arm behind the card, the hand in
 * front of it with its fingers over the card's edge. The right side is the left one mirrored inside its drawing (an
 * SVG transform that never moves), so no wrapper takes a transform and the two pieces still layer with the card.
 */
function Side({ side }: { side: 'l' | 'r' }): React.JSX.Element {
  const mirror = side === 'r' ? 'matrix(-1 0 0 1 110 0)' : undefined
  return (
    <>
      <svg viewBox="0 0 110 180" className={`peek-arm peek-${side}`}>
        <g transform={mirror}>
          <path className="peek-limb peek-limb-shade" d={LIMB} transform="translate(1.5 2)" />
          <path className="peek-limb" d={LIMB} />
        </g>
      </svg>
      {/* The squeeze and the grab are two moves on two elements, so neither cancels the other. */}
      <span className={`peek-hold peek-${side}`}>
        <svg viewBox="0 0 110 180" className="peek-hand">
          <g transform={mirror}>
            <rect x="42" y="120" width="30" height="27" rx="11" className="peek-palm" />
            <path d="M56 126 h14 M56 133 h15 M56 140 h13" className="peek-finger" />
          </g>
        </svg>
      </span>
    </>
  )
}

/** How he peeks: reading your question with you, or keeping watch while you hand over a secret. */
export type PeekMood = 'read' | 'secret'

/** The two lenses, flat on top and round below, as a secret agent's. */
const LENS = 'M5.2 9 H11.6 V10.5 Q11.6 13.1 9.1 13.1 H7.7 Q5.2 13.1 5.2 10.5 Z M12.4 9 H18.8 V10.5 Q18.8 13.1 16.3 13.1 H14.9 Q12.4 13.1 12.4 10.5 Z'

/**
 * A secret agent's dark glasses, over his eyes in his face's own box of 24 (ui/jarvis-mark.tsx: eyes at 8.6 and 15.4,
 * 10.9 down): two black lenses under one straight brow, their arms to the screen's edges, a glint that crosses them when the coast is
 * clear. The lenses glance left and right with his head (peek.css).
 */
function Shades(): React.JSX.Element {
  const id = `ps${useId().replace(/[^\w-]/g, '')}`
  return (
    <svg viewBox="0 0 24 24" className="peek-shades" aria-hidden>
      <defs>
        <clipPath id={`${id}lens`}>
          <path d={LENS} />
        </clipPath>
      </defs>
      <g className="peek-glance">
        <path d="M5.3 9.6 L3.6 9.2 M18.7 9.6 L20.4 9.2" className="peek-shades-arm" />
        <path d="M5 9 H19" className="peek-shades-brow" />
        <path d={LENS} className="peek-lens" />
        <g clipPath={`url(#${id}lens)`}>
          <path d="M4.6 13.4 L7.4 8.6" className="peek-glint" />
        </g>
      </g>
    </svg>
  )
}

/**
 * Jarvis peeking over the question window (Theo validated .scratch/jarvis-question/prototype.html): his arms come out
 * from behind the card's top corners and his hands close on its edges, then he rises from behind it until his eyes
 * are just over its top, and reads — a slow sway, a squeeze of the hands now and then. Laid inside the window's frame
 * (AskWindow `peek`), the frame's surface between his back pieces and his hands; it plays once as the window opens,
 * stands still on its last pose when motion is reduced, and pauses while the app's window is hidden. `secret` (Theo,
 * 2026-11-01: the window that asks for a secret): dark glasses on, he glances left, then right, as if checking no one
 * looks while it is handed over.
 */
export function JarvisPeek({ mood = 'read' }: { mood?: PeekMood }): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => (ref.current ? watchFigure(ref.current) : undefined), [])
  return (
    <div ref={ref} className="jarvis-peek" data-peek={mood} aria-hidden>
      <div className="peek-pit">
        <div className="peek-body">
          <JarvisMark size={240} />
          {mood === 'secret' && <Shades />}
        </div>
      </div>
      <Side side="l" />
      <Side side="r" />
    </div>
  )
}
