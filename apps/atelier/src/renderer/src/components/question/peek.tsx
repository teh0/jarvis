// Jarvis in person over the window where he asks you something: he climbs up from behind it and reads it with you.
import { useEffect, useRef } from 'react'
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

/**
 * Jarvis peeking over the question window (Theo validated .scratch/jarvis-question/prototype.html): his arms come out
 * from behind the card's top corners and his hands close on its edges, then he rises from behind it until his eyes
 * are just over its top, and reads — a slow sway, a squeeze of the hands now and then. Laid inside the window's frame
 * (AskWindow `peek`), the frame's surface between his back pieces and his hands; it plays once as the window opens,
 * stands still on its last pose when motion is reduced, and pauses while the app's window is hidden.
 */
export function JarvisPeek(): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => (ref.current ? watchFigure(ref.current) : undefined), [])
  return (
    <div ref={ref} className="jarvis-peek" data-peek aria-hidden>
      <div className="peek-pit">
        <div className="peek-body">
          <JarvisMark size={240} />
        </div>
      </div>
      <Side side="l" />
      <Side side="r" />
    </div>
  )
}
