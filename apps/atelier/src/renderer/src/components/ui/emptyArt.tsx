// The small pictures of the empty states (EmptyState's `art`): what will happen there, drawn in code in the app's inks,
// in the spirit of the add-project scene's pictures (setup/kindArt.tsx). Each tells its story once as it comes — and
// again under the pointer —, then rests on its telling moment, which is also what shows under reduced motion
// (emptyArt.css): every element is drawn where it ends, its animation only says where it came from.
import type { CSSProperties } from 'react'
import './emptyArt.css'

export type ArtKind = 'talk' | 'tickets' | 'board' | 'capture' | 'branch' | 'search' | 'keep' | 'ship' | 'page' | 'write' | 'plan' | 'clean' | 'folder'

/** When an element's part of the story starts, in seconds from the picture's coming. */
const at = (t: number, more?: Record<string, string>): CSSProperties => ({ '--t': `${t}s`, ...more }) as CSSProperties

/** A line of text, written from its left. */
const Line = ({ x, y, w, t, h = 3 }: { x: number; y: number; w: number; t: number; h?: number }): React.JSX.Element => (
  <rect className="ea-line ea-write" x={x} y={y} width={w} height={h} rx={h / 2} style={at(t)} />
)

/** A discussion: your words typed in your bubble, then mine — three dots, then my lines. */
function Talk(): React.JSX.Element {
  return (
    <>
      <g className="ea-rise" style={at(0)}>
        <rect className="ea-you" x="78" y="14" width="66" height="22" rx="4" />
        <Line x={86} y={23.5} w={44} t={0.2} />
      </g>
      <g className="ea-rise" style={at(0.9)}>
        <rect className="ea-body" x="16" y="46" width="88" height="36" rx="4" />
        {[0, 1, 2].map((k) => (
          <circle key={k} className="ea-typing" cx={28 + k * 8} cy="64" r="2.2" style={at(1.1, { '--k': `${k * 0.12}s` })} />
        ))}
        <Line x={25} y={56} w={62} t={2.1} />
        <Line x={25} y={63} w={70} t={2.3} />
        <Line x={25} y={70} w={38} t={2.5} />
      </g>
    </>
  )
}

/** A discussion becoming a mission: the `@` said, then its tickets dropping out of it, one after the other. */
function Tickets(): React.JSX.Element {
  return (
    <>
      <g className="ea-rise" style={at(0)}>
        <rect className="ea-you" x="20" y="10" width="72" height="20" rx="4" />
        <text className="ea-at" x="28" y="24">@</text>
        <Line x={40} y={18.5} w={42} t={0.2} />
      </g>
      {[0, 1, 2].map((k) => (
        <g key={k} className="ea-drop" style={at(0.8 + k * 0.32)}>
          <rect className="ea-paper" x={52} y={38 + k * 18} width="92" height="14" rx="3" />
          <rect className={k === 0 ? 'ea-accent' : 'ea-mark'} x={57} y={42.5 + k * 18} width="5" height="5" rx="1" />
          <rect className="ea-line" x={67} y={43.5 + k * 18} width={[52, 40, 60][k]} height="3" rx="1.5" />
        </g>
      ))}
    </>
  )
}

/** A typeface's sample, as a design board shows it. */
const TYPE_SAMPLE = 'Aa'

/** A design board on its dots, assembling itself: a page, the colours, the type, a phone. */
function Board(): React.JSX.Element {
  return (
    <>
      <rect className="ea-paper" x="10" y="8" width="140" height="80" rx="5" />
      <g className="ea-pop" style={at(0.2)}>
        <rect className="ea-soft" x="20" y="18" width="58" height="44" rx="2" />
        <rect className="ea-line" x="26" y="24" width="30" height="3" rx="1.5" />
        <rect className="ea-mark" x="26" y="32" width="46" height="18" rx="1.5" />
      </g>
      {[0, 1, 2].map((k) => (
        <rect key={k} className={`ea-pop ${k === 1 ? 'ea-accent' : 'ea-swatch'}`} x={20 + k * 14} y="68" width="10" height="10" rx="2" style={at(0.75 + k * 0.12)} />
      ))}
      <g className="ea-pop" style={at(1.3)}>
        <text className="ea-type" x="88" y="34">{TYPE_SAMPLE}</text>
        <rect className="ea-line" x="88" y="42" width="22" height="3" rx="1.5" />
      </g>
      <g className="ea-pop" style={at(1.7)}>
        <rect className="ea-soft" x="118" y="16" width="24" height="46" rx="4" />
        <rect className="ea-mark" x="122" y="24" width="16" height="12" rx="1.5" />
        <rect className="ea-cta" x="122" y="52" width="16" height="4" rx="2" />
      </g>
    </>
  )
}

/** An app on a phone, its screens captured one by one: a flash, then the screen goes and lines up at its right. */
function Capture(): React.JSX.Element {
  return (
    <>
      <rect className="ea-body" x="14" y="8" width="44" height="80" rx="8" />
      <rect className="ea-paper" x="18" y="14" width="36" height="68" rx="4" />
      <rect className="ea-line" x="22" y="20" width="18" height="3" rx="1.5" />
      <rect className="ea-mark" x="22" y="28" width="28" height="22" rx="2" />
      <rect className="ea-line" x="22" y="56" width="24" height="2.5" rx="1.25" />
      <rect className="ea-cta" x="22" y="72" width="28" height="5" rx="2.5" />
      {[0, 1, 2].map((k) => (
        <g key={k}>
          <rect className="ea-flash" x="18" y="14" width="36" height="68" rx="4" style={at(0.3 + k * 0.7)} />
          <g className="ea-fly" style={at(0.42 + k * 0.7, { '--fx': `${-(56 + k * 30)}px` })}>
            <rect className="ea-paper" x={74 + k * 28} y="26" width="22" height="44" rx="3" />
            <rect className="ea-mark" x={77 + k * 28} y="32" width="16" height="12" rx="1.5" />
            <rect className="ea-line" x={77 + k * 28} y="48" width="12" height="2" rx="1" />
            <rect className={k === 2 ? 'ea-accent' : 'ea-cta'} x={77 + k * 28} y="62" width="16" height="3" rx="1.5" />
          </g>
        </g>
      ))}
    </>
  )
}

/** A branch growing off the main line, its commits coming as it reaches them, its tip lit. */
function Branch(): React.JSX.Element {
  return (
    <>
      <path className="ea-track" d="M14 66H146" />
      {[30, 74, 118].map((x) => (
        <circle key={x} className="ea-node" cx={x} cy="66" r="4" />
      ))}
      <path className="ea-stroke ea-draw" pathLength={1} d="M30 66C50 66 46 34 66 34H132" style={at(0.2)} />
      {[78, 104].map((x, k) => (
        <circle key={x} className="ea-node ea-pop" cx={x} cy="34" r="4" style={at(0.95 + k * 0.35)} />
      ))}
      <circle className="ea-tip ea-pop" cx="132" cy="34" r="5" style={at(1.7)} />
    </>
  )
}

/** A search going over the rows and finding none: the glass passes, then rests. */
function Search(): React.JSX.Element {
  return (
    <>
      {[0, 1, 2].map((k) => (
        <g key={k}>
          <rect className="ea-mark" x="24" y={22 + k * 20} width="10" height="10" rx="2" />
          <rect className="ea-line" x="40" y={25.5 + k * 20} width={[84, 66, 76][k]} height="3" rx="1.5" />
        </g>
      ))}
      <g className="ea-seek" style={at(0.1)}>
        <circle className="ea-glass" cx="96" cy="44" r="14" />
        <path className="ea-handle" d="M106 54l12 12" />
      </g>
    </>
  )
}

/** What one keeps: a chart in a conversation, lifted out of it into the gallery's grid, then a picture. */
function Keep(): React.JSX.Element {
  return (
    <>
      <rect className="ea-body" x="10" y="10" width="62" height="76" rx="4" />
      <Line x={17} y={18} w={42} t={0} />
      <Line x={17} y={25} w={30} t={0} />
      <rect className="ea-paper" x="17" y="34" width="48" height="30" rx="3" />
      {[10, 18, 13, 24].map((h, k) => (
        <rect key={k} className="ea-mark" x={23 + k * 10} y={58 - h} width="6" height={h} rx="1" />
      ))}
      <Line x={17} y={72} w={36} t={0} />
      {[0, 1, 2, 3].map((k) => (
        <rect key={k} className="ea-slot" x={86 + (k % 2) * 34} y={14 + Math.floor(k / 2) * 36} width="28" height="30" rx="3" />
      ))}
      <g className="ea-fly" style={at(0.4, { '--fx': '-66px', '--fy': '20px' })}>
        <rect className="ea-paper" x="86" y="14" width="28" height="30" rx="3" />
        {[6, 10, 8, 13].map((h, k) => (
          <rect key={k} className={k === 3 ? 'ea-accent' : 'ea-mark'} x={90 + k * 6} y={38 - h} width="4" height={h} rx="1" />
        ))}
      </g>
      <g className="ea-fly" style={at(1.2, { '--fx': '-90px', '--fy': '-10px' })}>
        <rect className="ea-paper" x="120" y="14" width="28" height="30" rx="3" />
        <path className="ea-mark" d="M123 40l8-10 6 6 4-4 4 8z" />
        <circle className="ea-mark" cx="140" cy="21" r="2.5" />
      </g>
    </>
  )
}

/** A shipment on its way: a parcel going from stage to stage, each lit as it passes, the last one where it lands. */
function Ship(): React.JSX.Element {
  return (
    <>
      <path className="ea-track" d="M24 58H136" />
      {[24, 80, 136].map((x, k) => (
        <circle key={x} className={k === 2 ? 'ea-node ea-lit-end' : 'ea-node ea-lit'} cx={x} cy="58" r="5" style={at(0.3 + k * 0.85)} />
      ))}
      <g className="ea-carry" style={at(0.2)}>
        <rect className="ea-paper" x="126" y="28" width="20" height="18" rx="2" />
        <path className="ea-stroke-soft" d="M126 34h20M136 28v6" />
      </g>
    </>
  )
}

/** A page opening: the address typed, the loading bar across, the page's blocks coming top down. */
function Page(): React.JSX.Element {
  return (
    <>
      <rect className="ea-body" x="12" y="8" width="136" height="80" rx="5" />
      <rect className="ea-paper" x="40" y="13" width="80" height="9" rx="4.5" />
      <Line x={46} y={16} w={46} t={0.1} />
      <rect className="ea-load" x="12" y="26" width="136" height="1.5" style={at(0.6)} />
      <rect className="ea-paper" x="16" y="28" width="128" height="56" rx="2" />
      <rect className="ea-mark ea-rise" x="22" y="34" width="116" height="20" rx="2" style={at(1)} />
      {[0, 1, 2].map((k) => (
        <rect key={k} className="ea-soft ea-rise" x={22 + k * 40} y="60" width="36" height="18" rx="2" style={at(1.2 + k * 0.12)} />
      ))}
    </>
  )
}

/** A sheet writing itself, line after line. */
function Write(): React.JSX.Element {
  const lines = [70, 92, 84, 0, 60, 88, 46]
  return (
    <>
      <rect className="ea-paper" x="30" y="6" width="100" height="84" rx="4" />
      {lines.map((w, k) => (w > 0 ? <Line key={k} x={40} y={16 + k * 9.5} w={w * 0.86} t={0.15 + k * 0.22} /> : null))}
    </>
  )
}

/** A plan, or a test scenario: its steps written, then checked one by one. */
function Plan(): React.JSX.Element {
  return (
    <>
      <rect className="ea-paper" x="30" y="6" width="100" height="84" rx="4" />
      {[0, 1, 2, 3].map((k) => (
        <g key={k}>
          <rect className="ea-box" x="40" y={17 + k * 17} width="9" height="9" rx="2" />
          <path className={k === 3 ? 'ea-check ea-check-end ea-draw' : 'ea-check ea-draw'} pathLength={1} d={`M42 ${21.5 + k * 17}l2 2.2 4-4.6`} style={at(0.9 + k * 0.3)} />
          <Line x={55} y={20 + k * 17} w={[54, 42, 60, 36][k]} t={0.1 + k * 0.16} />
        </g>
      ))}
    </>
  )
}

/** A folder, its sheets slipping in; `done`: then all of it committed, a check over it. */
function Folder({ done }: { done: boolean }): React.JSX.Element {
  return (
    <>
      <path className="ea-body" d="M36 26a4 4 0 0 1 4-4h22l6 6h52a4 4 0 0 1 4 4v50a4 4 0 0 1-4 4H40a4 4 0 0 1-4-4z" />
      {[0, 1, 2].map((k) => (
        <g key={k} className="ea-drop" style={at(0.2 + k * 0.22)}>
          <rect className="ea-you" x={50 + k * 20} y={18 - k * 3} width="26" height="32" rx="2" />
          <rect className="ea-line" x={55 + k * 20} y={24 - k * 3} width="14" height="2.5" rx="1.25" />
        </g>
      ))}
      <path className="ea-front" d="M32 42a4 4 0 0 1 4-4h88a4 4 0 0 1 4 4l-3 40a4 4 0 0 1-4 4H40a4 4 0 0 1-4-4z" />
      {done && (
        <g className="ea-pop" style={at(1.1)}>
          <circle className="ea-tip" cx="80" cy="62" r="9" />
          <path className="ea-check-on" d="M75.5 62l3 3.2 6-6.4" />
        </g>
      )}
    </>
  )
}

const ARTS: Record<ArtKind, () => React.JSX.Element> = {
  talk: Talk,
  tickets: Tickets,
  board: Board,
  capture: Capture,
  branch: Branch,
  search: Search,
  keep: Keep,
  ship: Ship,
  page: Page,
  write: Write,
  plan: Plan,
  clean: () => <Folder done />,
  folder: () => <Folder done={false} />,
}

/** Every picture, for the kit's page. */
export const ART_KINDS = Object.keys(ARTS) as ArtKind[]

/** An empty state's picture, on a little ground of dots: its story once as it comes; `small` for a narrow place. */
export function EmptyArt({ kind, small = false }: { kind: ArtKind; small?: boolean }): React.JSX.Element {
  const Art = ARTS[kind]
  return (
    <span className="empty-art" data-small={small || undefined} aria-hidden>
      <svg viewBox="0 0 160 96">
        <Art />
      </svg>
    </span>
  )
}
