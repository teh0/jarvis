// The small pictures of the Design index's deliverables still to do: what each will be, drawn in code in the empty
// states' inks (ui/emptyArt.css). Each tells its story once as its card comes — and again under the pointer —, then
// rests on its telling moment, which is also what shows under reduced motion: every element is drawn where it ends,
// its animation only says where it came from. The registry names the picture of each deliverable (`art`).
import type { CSSProperties } from 'react'
import '@/components/ui/emptyArt.css'
import './designIndex.css'

/** When an element's part of the story starts, in seconds from the card's coming (`--t0`, designIndex.css). */
const at = (t: number, more?: Record<string, string>): CSSProperties => ({ '--t': `calc(var(--t0, 0s) + ${t}s)`, ...more }) as CSSProperties

/** A line of text, written from its left. */
const Line = ({ x, y, w, t, h = 3 }: { x: number; y: number; w: number; t: number; h?: number }): React.JSX.Element => (
  <rect className="ea-line ea-write" x={x} y={y} width={w} height={h} rx={h / 2} style={at(t)} />
)

/** A phone's screen, small: its frame, a picture, two lines, its button. */
function Phone({ x, y, cta = 'ea-cta' }: { x: number; y: number; cta?: string }): React.JSX.Element {
  return (
    <>
      <rect className="ea-paper" x={x} y={y} width="26" height="50" rx="4" />
      <rect className="ea-mark" x={x + 4} y={y + 6} width="18" height="14" rx="1.5" />
      <rect className="ea-line" x={x + 4} y={y + 24} width="14" height="2.5" rx="1.25" />
      <rect className="ea-line" x={x + 4} y={y + 29} width="10" height="2.5" rx="1.25" />
      <rect className={cta} x={x + 4} y={y + 41} width="18" height="4" rx="2" />
    </>
  )
}

/** The benchmark: three products' screens side by side, compared — a mark under the one that does it best. */
function CompareArt(): React.JSX.Element {
  return (
    <>
      {[0, 1, 2].map((k) => (
        <g key={k} className="ea-rise" style={at(0.1 + k * 0.22)}>
          <Phone x={30 + k * 38} y={12} />
        </g>
      ))}
      {[0, 1, 2].map((k) => (
        <Line key={k} x={33 + k * 38} y={70} w={[18, 12, 16][k]} t={0.8 + k * 0.12} />
      ))}
      <rect className="ea-accent ea-pop" x="82" y="80" width="12" height="4" rx="2" style={at(1.3)} />
    </>
  )
}

/** A persona: a portrait appearing, then who they are written beside it, a tag of what they want. */
function PortraitArt(): React.JSX.Element {
  return (
    <>
      <rect className="ea-paper" x="26" y="10" width="108" height="78" rx="4" />
      <g className="ea-pop" style={at(0.15)}>
        <rect className="ea-soft" x="36" y="20" width="34" height="40" rx="3" />
        <circle className="ea-mark" cx="53" cy="35" r="8" />
        <path className="ea-mark" d="M40 60c2-9 7-13 13-13s11 4 13 13z" />
      </g>
      <Line x={78} y={24} w={40} t={0.6} h={4} />
      <Line x={78} y={34} w={30} t={0.8} />
      <Line x={78} y={41} w={36} t={0.95} />
      <Line x={36} y={68} w={70} t={1.1} />
      <rect className="ea-accent ea-pop" x="78" y="50" width="24" height="5" rx="2.5" style={at(1.35)} />
    </>
  )
}

/** A journey: its steps along the way, the feeling drawn across them, the low point marked. */
function JourneyArt(): React.JSX.Element {
  const steps = [22, 51, 80, 109, 138]
  const feel = [44, 30, 66, 52, 24]
  return (
    <>
      <path className="ea-track" d="M22 84H138" />
      {steps.map((x, k) => (
        <rect key={x} className="ea-mark ea-pop" x={x - 5} y="79" width="10" height="10" rx="2" style={at(0.1 + k * 0.08)} />
      ))}
      <path className="ea-stroke ea-draw" pathLength={1} d="M22 44C36 44 40 30 51 30S68 66 80 66S98 52 109 52S126 24 138 24" style={at(0.5)} />
      {steps.map((x, k) => (
        <circle key={x} className={k === 2 ? 'ea-tip ea-pop' : 'ea-node ea-pop'} cx={x} cy={feel[k]} r={k === 2 ? 4.5 : 3.5} style={at(0.6 + k * 0.16)} />
      ))}
    </>
  )
}

/** The information architecture: the home, then its sections branching under it, then theirs. */
function TreeArt(): React.JSX.Element {
  return (
    <>
      <rect className="ea-body ea-pop" x="64" y="8" width="32" height="14" rx="2" style={at(0.1)} />
      <path className="ea-stroke ea-draw" pathLength={1} d="M80 22V32H34V44M80 32H126V44M80 32V44" style={at(0.35)} />
      {[18, 64, 110].map((x, k) => (
        <rect key={x} className="ea-paper ea-pop" x={x} y="44" width="32" height="13" rx="2" style={at(0.75 + k * 0.12)} />
      ))}
      <path className="ea-stroke ea-draw" pathLength={1} d="M34 57V66H22V74M34 66H46V74" style={at(1.1)} />
      {[10, 34].map((x, k) => (
        <rect key={x} className={k === 1 ? 'ea-accent ea-pop' : 'ea-paper ea-pop'} x={x} y="74" width="24" height="12" rx="2" style={at(1.4 + k * 0.12)} />
      ))}
    </>
  )
}

/** A user flow: a start, a screen, a choice, two outcomes — each arrow drawing itself to the next. */
function FlowArt(): React.JSX.Element {
  return (
    <>
      <rect className="ea-body ea-pop" x="8" y="41" width="24" height="14" rx="7" style={at(0.1)} />
      <path className="ea-stroke ea-draw" pathLength={1} d="M32 48H46" style={at(0.3)} />
      <rect className="ea-paper ea-pop" x="46" y="38" width="28" height="20" rx="2" style={at(0.5)} />
      <path className="ea-stroke ea-draw" pathLength={1} d="M74 48H88" style={at(0.7)} />
      <path className="ea-soft ea-pop" d="M100 36l12 12-12 12-12-12z" style={at(0.9)} />
      <path className="ea-stroke ea-draw" pathLength={1} d="M106 42C114 26 120 22 128 22M106 54C114 70 120 74 128 74" style={at(1.1)} />
      <rect className="ea-accent ea-pop" x="128" y="15" width="24" height="14" rx="2" style={at(1.5)} />
      <rect className="ea-paper ea-pop" x="128" y="67" width="24" height="14" rx="2" style={at(1.6)} />
    </>
  )
}

/** Wireframes: a screen in grey boxes, settling in from the top — its bar, its picture, its lines, its cards, its button. */
function WireframeArt(): React.JSX.Element {
  return (
    <>
      <rect className="ea-paper" x="50" y="6" width="60" height="86" rx="6" />
      <rect className="ea-mark ea-drop" x="56" y="13" width="48" height="6" rx="1.5" style={at(0.1)} />
      <rect className="ea-soft ea-drop" x="56" y="24" width="48" height="24" rx="2" style={at(0.3)} />
      <Line x={56} y={53} w={36} t={0.55} />
      <Line x={56} y={59} w={26} t={0.65} />
      {[0, 1].map((k) => (
        <rect key={k} className="ea-soft ea-drop" x={56 + k * 25} y="66" width="23" height="12" rx="2" style={at(0.8 + k * 0.12)} />
      ))}
      <rect className="ea-cta ea-drop" x="56" y="82" width="48" height="5" rx="2.5" style={at(1.1)} />
    </>
  )
}

/** A moodboard: its tiles settling into a mosaic one after the other, one in the accent. */
function MoodboardArt(): React.JSX.Element {
  const tiles: [number, number, number, number, string][] = [
    [22, 10, 44, 40, 'ea-mark'], [70, 10, 30, 24, 'ea-accent'], [104, 10, 34, 40, 'ea-mark'],
    [70, 38, 30, 48, 'ea-soft'], [22, 54, 44, 32, 'ea-soft'], [104, 54, 34, 32, 'ea-mark'],
  ]
  return (
    <>
      {tiles.map(([x, y, w, h, ink], k) => (
        <rect key={k} className={`${ink} dh-settle`} x={x} y={y} width={w} height={h} rx="2" style={at(0.1 + k * 0.16, { '--r': `${k % 2 ? 5 : -5}deg` })} />
      ))}
    </>
  )
}

/** Creative directions: three boards laid out, then the one recommended lifting out of the row. */
function DirectionsArt(): React.JSX.Element {
  return (
    <>
      {[0, 1, 2].map((k) => (
        <g key={k} className={k === 1 ? 'ea-rise dh-lift' : 'ea-rise'} style={at(0.1 + k * 0.18)}>
          <rect className="ea-paper" x={18 + k * 44} y="20" width="38" height="56" rx="3" />
          <rect className={k === 1 ? 'ea-accent' : 'ea-mark'} x={22 + k * 44} y="25" width="30" height="20" rx="1.5" />
          {[0, 1, 2].map((s) => (
            <rect key={s} className="ea-swatch" x={22 + k * 44 + s * 8} y="50" width="6" height="6" rx="1" />
          ))}
          <rect className="ea-line" x={22 + k * 44} y="62" width="22" height="3" rx="1.5" />
        </g>
      ))}
    </>
  )
}

/** A logo: its shape drawn in one stroke, then filled, a dot set beside it. */
function MarkArt(): React.JSX.Element {
  return (
    <>
      <path className="ea-stroke ea-draw" pathLength={1} d="M80 18L104 30V60L80 74L56 60V30Z" style={at(0.1)} />
      <path className="ea-mark ea-pop" d="M80 18L104 30V60L80 74L56 60V30Z" style={at(0.9)} />
      <path className="ea-stroke ea-draw" pathLength={1} d="M68 52L80 36L92 52" style={at(1)} />
      <circle className="ea-tip ea-pop" cx="114" cy="66" r="4" style={at(1.5)} />
    </>
  )
}

/** A typeface's sample, as a brand guide shows it. */
const TYPE_SAMPLE = 'Aa'

/** A brand guide: its spread opening — the type on the left page, the colours and words on the right. */
function GuideArt(): React.JSX.Element {
  return (
    <>
      <rect className="ea-paper" x="18" y="12" width="62" height="74" rx="3" />
      <rect className="ea-paper" x="80" y="12" width="62" height="74" rx="3" />
      <text className="ea-type ea-pop" x="30" y="50" style={at(0.2)}>
        {TYPE_SAMPLE}
      </text>
      <Line x={30} y={60} w={34} t={0.5} />
      <Line x={30} y={66} w={26} t={0.6} />
      {[0, 1, 2, 3].map((k) => (
        <rect key={k} className={`ea-pop ${k === 0 ? 'ea-accent' : 'ea-swatch'}`} x={90 + k * 12} y="24" width="9" height="9" rx="1.5" style={at(0.8 + k * 0.1)} />
      ))}
      <Line x={90} y={42} w={42} t={1.2} />
      <Line x={90} y={49} w={32} t={1.3} />
      <Line x={90} y={56} w={38} t={1.4} />
    </>
  )
}

/** Design tokens: a swatch, its name and its value, row after row. */
function TokensArt(): React.JSX.Element {
  return (
    <>
      <rect className="ea-paper" x="26" y="8" width="108" height="80" rx="4" />
      {[0, 1, 2, 3].map((k) => (
        <g key={k}>
          <rect className={`ea-pop ${k === 0 ? 'ea-accent' : k === 3 ? 'ea-soft' : 'ea-swatch'}`} x="36" y={17 + k * 17} width="10" height="10" rx="2" style={at(0.15 + k * 0.24)} />
          <Line x={52} y={20.5 + k * 17} w={[34, 28, 38, 24][k]} t={0.25 + k * 0.24} />
          <rect className="ea-mark ea-write" x="100" y={20.5 + k * 17} width="24" height="3" rx="1.5" style={at(0.35 + k * 0.24)} />
        </g>
      ))}
    </>
  )
}

/** A design system: its components coming one after the other — a button, a switch turning on, a field, a box ticked. */
function ComponentsArt(): React.JSX.Element {
  return (
    <>
      <rect className="ea-cta ea-pop" x="24" y="18" width="48" height="14" rx="7" style={at(0.1)} />
      <g className="ea-pop" style={at(0.35)}>
        <rect className="ea-soft" x="92" y="18" width="28" height="14" rx="7" />
        <circle className="ea-tip dh-slide" cx="113" cy="25" r="5" style={at(0.6, { '--x': '-14px' })} />
      </g>
      <g className="ea-pop" style={at(0.9)}>
        <rect className="ea-paper" x="24" y="48" width="70" height="16" rx="3" />
        <Line x={30} y={54.5} w={34} t={1.1} />
      </g>
      <g className="ea-pop" style={at(1.3)}>
        <rect className="ea-box" x="110" y="50" width="12" height="12" rx="2" />
        <path className="ea-check ea-draw" pathLength={1} d="M113 56l2.4 2.6 4.4-5" style={at(1.5)} />
      </g>
      <Line x={24} y={76} w={52} t={1.6} />
    </>
  )
}

/** The screens: one screen in its states, each phone stepping out of the one before. */
function ScreensArt(): React.JSX.Element {
  return (
    <>
      {[0, 1, 2].map((k) => (
        <g key={k} className="ea-fly" style={at(0.15 + k * 0.3, { '--fx': `${-k * 22}px` })}>
          <rect className="ea-body" x={42 + k * 26} y={16 - k * 2} width="30" height={66 + k * 4} rx="6" />
          <Phone x={44 + k * 26} y={22 - k * 2} cta={k === 2 ? 'ea-accent' : 'ea-cta'} />
        </g>
      ))}
    </>
  )
}

/** A page writing itself: what a deliverable the code doesn't know yet will be. */
function PageArt(): React.JSX.Element {
  return (
    <>
      <rect className="ea-paper" x="40" y="8" width="80" height="80" rx="4" />
      <rect className="ea-mark ea-rise" x="48" y="16" width="64" height="26" rx="2" style={at(0.1)} />
      {[52, 60, 44, 56].map((w, k) => (
        <Line key={k} x={48} y={50 + k * 8} w={w} t={0.4 + k * 0.16} />
      ))}
    </>
  )
}

const ARTS: Record<string, () => React.JSX.Element> = {
  compare: CompareArt,
  portrait: PortraitArt,
  journey: JourneyArt,
  tree: TreeArt,
  flow: FlowArt,
  wireframe: WireframeArt,
  moodboard: MoodboardArt,
  directions: DirectionsArt,
  mark: MarkArt,
  guide: GuideArt,
  tokens: TokensArt,
  components: ComponentsArt,
  screens: ScreensArt,
}

/** Every picture the registry can name, for the kit's page and its test. */
export const DELIVERABLE_ARTS = Object.keys(ARTS)

/**
 * A deliverable's picture of what it will be (its `art`, a page when unknown): its story once as it comes — after its
 * card, in a scene's entrance —, `again` at once.
 */
export function DeliverableArt({ art, again = false }: { art?: string; again?: boolean }): React.JSX.Element {
  const Art = (art && ARTS[art]) || PageArt
  return (
    <svg viewBox="0 0 160 96" className="dh-art" data-again={again || undefined} aria-hidden>
      <Art />
    </svg>
  )
}
